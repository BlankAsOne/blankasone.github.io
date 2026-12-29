#!/usr/bin/env python3
"""Desktop and mobile visual checks for the static Blank website."""
import argparse
import http.server
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
from urllib.parse import unquote, urljoin, urlsplit, quote

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("Visual check could not start: Python Playwright is not installed. See tools/visual-check.md.", file=sys.stderr)
    sys.exit(2)

REPO = Path(__file__).resolve().parent.parent
VIEWPORTS = [("desktop", 1440, 900, False), ("mobile", 390, 844, True)]
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/javascript", ".mjs")


def within(base, target):
    try:
        Path(target).resolve().relative_to(Path(base).resolve())
        return True
    except ValueError:
        return False


def slug(value):
    return re.sub(r"[^a-zA-Z0-9_-]+", "-", value).strip("-") or "page"



COLLECT = r"""() => {
  const refs = [];
  const add = (raw, anchor=false, base=document.baseURI) => {
    if (!raw || !raw.trim()) return;
    try { refs.push({url: new URL(raw.trim(), base).href, anchor}); }
    catch { refs.push({url: raw, anchor, invalid:true}); }
  };
  document.querySelectorAll('a[href], area[href]').forEach(e => add(e.getAttribute('href'), true));
  document.querySelectorAll('[src],[poster]').forEach(e => {
    if (e.hasAttribute('src')) add(e.getAttribute('src'));
    if (e.hasAttribute('poster')) add(e.getAttribute('poster'));
  });
  document.querySelectorAll('link[href]').forEach(e => {
    const rel = (e.getAttribute('rel') || '').toLowerCase();
    if (rel !== 'preconnect' && rel !== 'dns-prefetch') add(e.getAttribute('href'));
  });
  document.querySelectorAll('image, use').forEach(e => add(e.getAttribute('href') || e.getAttribute('xlink:href')));
  document.querySelectorAll('[srcset],[imagesrcset]').forEach(e => {
    const s = e.getAttribute('srcset') || e.getAttribute('imagesrcset') || '';
    if (!s.includes('data:')) s.split(',').forEach(x => add(x.trim().split(/\s+/)[0]));
  });
  document.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]').forEach(e => add(e.getAttribute('content')));
  const css = (text, base) => {
    for (const m of text.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) {
      if (m[2] && !m[2].startsWith('data:')) add(m[2], false, base);
    }
  };
  const visited = new Set();
  const visitSheet = sheet => {
    if (visited.has(sheet)) return;
    visited.add(sheet);
    let rules;
    try { rules = sheet.cssRules; } catch { return; }
    const base = sheet.href || document.baseURI;
    const visit = rules => {
      for (const r of rules) {
        if (r.style) css(r.style.cssText, base);
        if (r.type === CSSRule.IMPORT_RULE) {
          add(r.href, false, base);
          if (r.styleSheet) visitSheet(r.styleSheet);
        }
        if (r.cssRules) visit(r.cssRules);
      }
    };
    visit(rules);
  };
  for (const s of document.styleSheets) visitSheet(s);
  document.querySelectorAll('[style]').forEach(e => css(e.getAttribute('style'), document.baseURI));
  return refs;
}"""

SETTLE = r"""async () => {
  for (const img of document.images) if (img.loading === 'lazy') img.loading = 'eager';
  const images = [...document.images].filter(img =>
    (img.getAttribute('src') || img.getAttribute('srcset')) && !img.closest('dialog:not([open])') && !img.complete);
  await Promise.race([
    Promise.all([
      document.fonts.ready,
      ...images.map(img => new Promise(r => {
        img.addEventListener('load', r, {once:true});
        img.addEventListener('error', r, {once:true});
      }))
    ]),
    new Promise(r => setTimeout(r, 10000))
  ]);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}"""

MEASURE = r"""width => {
  const doc = document.documentElement;
  const sw = Math.max(doc.scrollWidth, document.body ? document.body.scrollWidth : 0);
  const offenders = [];
  if (sw > width) {
    for (const e of document.querySelectorAll('body *')) {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      if (!r.width || !r.height || s.display === 'none' || s.visibility === 'hidden') continue;
      if (r.right > width + 1 || r.left < -1) {
        let name = e.tagName.toLowerCase();
        if (e.id) name += '#' + e.id;
        else if (typeof e.className === 'string' && e.className.trim())
          name += '.' + e.className.trim().split(/\s+/).slice(0,2).join('.');
        offenders.push(name + ' (' + Math.round(r.left) + ' to ' + Math.round(r.right) + 'px)');
        if (offenders.length === 8) break;
      }
    }
  }
  const modals = [...document.querySelectorAll('dialog[open], dialog[open] *')]
    .filter(e => ['auto','scroll'].includes(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1)
    .map(e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + e.className) +
      ': content ' + e.scrollWidth + 'px, visible ' + e.clientWidth + 'px');
  return {sw, offenders, modals};
}"""


class Checker:
    def __init__(self, root, out):
        self.root = Path(root).resolve()
        self.out = Path(out).resolve()
        self.results = []
        self.global_errors = []
        self.owns_output = False
        self.locked = False
        self.lock = self.out / "run-lock"

    def discover(self):
        files = None
        if self.root == REPO:
            try:
                data = subprocess.check_output(
                    ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                    cwd=self.root, stderr=subprocess.DEVNULL)
                files = [f for f in data.decode().split("\0") if f]
            except subprocess.CalledProcessError:
                pass
        if files is None:
            files = []
            for directory, dirs, names in os.walk(self.root):
                dirs[:] = [d for d in dirs if d not in (".git", "node_modules")
                           and not within(self.out, Path(directory) / d)]
                for name in names:
                    files.append((Path(directory) / name).relative_to(self.root).as_posix())
        pages = []
        for f in set(files):
            p = Path(f)
            if p.suffix.lower() not in (".html", ".htm"):
                continue
            if any(part in (".git", "node_modules") for part in p.parts) or p.parts[0] == "tools":
                continue
            if within(self.out, self.root / p) or not (self.root / p).is_file():
                continue
            pages.append(f)
        return sorted(pages, key=lambda f: (f != "index.html", f))

    def resolve(self, pathname):
        decoded = unquote(pathname)
        if "\0" in decoded:
            return None
        parts = [p for p in decoded.split("/") if p]
        if any(p in (".git", "node_modules", "..") for p in parts):
            return None
        file = self.root
        try:
            for part in parts:
                # GitHub Pages filenames are case-sensitive.
                if part not in os.listdir(file):
                    return None
                file = file / part
                if within(self.out, file):
                    return None
            if file.is_dir():
                if not decoded.endswith("/"):
                    return "redirect"
                entries = os.listdir(file)
                index = next((n for n in ("index.html", "index.htm") if n in entries), None)
                if not index:
                    return None
                file = file / index
            real = file.resolve()
            if within(self.root, real) and real.is_file():
                return real
        except OSError:
            pass
        return None

    def target(self, pathname):
        t = self.resolve(pathname)
        return self.resolve(pathname + "/") if t == "redirect" else t


    def start_server(self):
        checker = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_HEAD(self):
                self.serve(True)

            def do_GET(self):
                self.serve(False)

            def serve(self, head):
                parsed = urlsplit(self.path)
                file = checker.resolve(parsed.path)
                if file is None:
                    self.send_error(404, "Not found")
                    return
                if file == "redirect":
                    self.send_response(301)
                    self.send_header("Location", parsed.path + "/" + ("?" + parsed.query if parsed.query else ""))
                    self.end_headers()
                    return
                size = file.stat().st_size
                start, end, status = 0, size - 1, 200
                match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
                if match and (match[1] or match[2]):
                    if match[1]:
                        start = int(match[1])
                        if match[2]:
                            end = min(int(match[2]), size - 1)
                    else:
                        start = max(0, size - int(match[2]))
                    if start >= size or start > end:
                        self.send_response(416)
                        self.send_header("Content-Range", "bytes */" + str(size))
                        self.end_headers()
                        return
                    status = 206
                length = max(0, end - start + 1)
                self.send_response(status)
                self.send_header("Content-Type", mimetypes.guess_type(str(file))[0] or "application/octet-stream")
                self.send_header("Content-Length", str(length))
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Cache-Control", "no-store")
                if status == 206:
                    self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.end_headers()
                if not head:
                    try:
                        with file.open("rb") as stream:
                            stream.seek(start)
                            while length:
                                chunk = stream.read(min(65536, length))
                                if not chunk:
                                    break
                                self.wfile.write(chunk)
                                length -= len(chunk)
                    except (BrokenPipeError, ConnectionResetError):
                        pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.origin = "http://127.0.0.1:" + str(self.server.server_address[1])

    def save(self):
        data = {
            "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
            "root": str(self.root),
            "commit": os.environ.get("VISUAL_CHECK_COMMIT"),
            "passed": bool(self.results) and not self.global_errors and all(not r["errors"] for r in self.results),
            "globalErrors": self.global_errors,
            "files": list(dict.fromkeys(f for r in self.results for f in r["screenshots"])),
            "results": self.results,
        }
        (self.out / "report.json").write_text(json.dumps(data, indent=2) + "\n")

    def prepare(self):
        self.out.mkdir(parents=True, exist_ok=True)
        try:
            self.lock.mkdir()
        except FileExistsError:
            try:
                pid = int((self.lock / "pid").read_text())
            except (OSError, ValueError):
                pid = 0
            alive = False
            if pid:
                try:
                    os.kill(pid, 0)
                    alive = True
                except ProcessLookupError:
                    pass
                except PermissionError:
                    alive = True
            if alive or not pid:
                raise RuntimeError(f"Another visual check may be running. Lock: {self.lock}. If none is running, remove this lock directory.")
            shutil.rmtree(self.lock)
            self.lock.mkdir()
        self.locked = True
        (self.lock / "pid").write_text(str(os.getpid()))
        previous = self.out / "report.json"
        if previous.exists():
            for f in json.loads(previous.read_text()).get("files", []):
                p = self.out / f
                if within(self.out, p) and p.suffix == ".png" and p.is_file():
                    p.unlink()
        self.owns_output = True
        self.save()

    def local(self, raw, base=None):
        u = urlsplit(urljoin(base or self.origin + "/", raw))
        if u.scheme not in ("http", "https"):
            return None
        if u.netloc == urlsplit(self.origin).netloc or u.hostname == "blankasone.github.io":
            return urlsplit(self.origin + (u.path or "/") + ("?" + u.query if u.query else "") + ("#" + u.fragment if u.fragment else ""))
        return None

    @staticmethod
    def page_path(file):
        encoded = "/" + quote(file, safe="/")
        if encoded.endswith("/index.html"):
            return encoded[:-len("index.html")]
        return encoded

    def run(self):
        pages = self.discover()
        if "index.html" not in pages:
            raise RuntimeError("No index.html found in " + str(self.root))
        self.prepare()
        self.start_server()
        with sync_playwright() as pw:
            executable = os.environ.get("VISUAL_CHECK_CHROMIUM")
            if not executable and not Path(pw.chromium.executable_path).exists():
                executable = next((shutil.which(n) for n in ("chromium", "chromium-browser", "google-chrome") if shutil.which(n)), None)
                if not executable:
                    raise RuntimeError("Chromium is not installed. Run: python3 -m playwright install chromium")
            browser = pw.chromium.launch(**({"executable_path": executable} if executable else {}))
            try:
                for vp in VIEWPORTS:
                    self.run_viewport(browser, vp, pages)
            finally:
                browser.close()

    def run_viewport(self, browser, vp, pages):
        self.vp, width, height, mobile = vp
        self.width = width
        self.context = browser.new_context(
            viewport={"width": width, "height": height},
            device_scale_factor=1, is_mobile=mobile, has_touch=mobile,
            service_workers="block", color_scheme="dark")
        self.context.set_default_timeout(10000)
        (self.out / self.vp).mkdir(parents=True, exist_ok=True)
        self.names = set()
        self.anchors = {}
        try:
            for file in pages:
                if file == "index.html":
                    self.check_view(file, "home", "home")
                    ids = self.check_view(file, "hall", "hall")
                    for fid in ids:
                        self.check_view(file, "feat", "feat-" + fid, fid)
                    html = (self.root / file).read_text(errors="replace")
                    if re.search(r"""\bid\s*=\s*["']radio["']""", html, re.I):
                        self.check_view(file, "radio", "radio")
                else:
                    label = str(Path(file).with_suffix(""))
                    if label.endswith("/index"):
                        label = label[:-6]
                    ids = self.check_view(file, "page", label)
                    for fid in ids:
                        self.check_view(file, "feat", label + "-feat-" + fid, fid)
        finally:
            self.context.close()

    def anchor_problem(self, u):
        fragment = unquote(u.fragment).split(":~:text=")[0]
        if not fragment or fragment.lower() == "top":
            return None
        target = self.target(u.path)
        if not target or target.suffix.lower() not in (".html", ".htm"):
            return None
        key = str(target)
        if key not in self.anchors:
            page = self.context.new_page()
            try:
                page.goto(self.origin + u.path, wait_until="load", timeout=30000)
                try:
                    page.wait_for_load_state("networkidle", timeout=3000)
                except Exception:
                    pass
                self.anchors[key] = set(page.evaluate(
                    """() => [...document.querySelectorAll('[id]')].map(e => e.id)
                       .concat([...document.querySelectorAll('a[name]')].map(e => e.getAttribute('name')))"""))
            finally:
                page.close()
        return None if fragment in self.anchors[key] else "missing anchor #" + fragment


    def check_view(self, file, kind, label, fid=None):
        name = slug(label)
        unique, n = name, 2
        while unique in self.names:
            unique = f"{name}-{n}"
            n += 1
        self.names.add(unique)
        result = {"view": label, "page": file, "viewport": self.vp, "errors": [], "warnings": [], "screenshots": []}
        self.results.append(result)
        page = self.context.new_page()
        state = {"closing": False}
        links = {}

        def clean(message):
            return str(message).replace(self.origin, "")

        def fail(category, message):
            line = category + ": " + clean(message)
            if line not in result["errors"]:
                result["errors"].append(line)

        def warn(message):
            line = clean(message)
            if line not in result["warnings"]:
                result["warnings"].append(line)

        def console(msg):
            if msg.type == "error":
                source = (msg.location or {}).get("url", "")
                fail("Console error", msg.text + (f" ({source})" if source else ""))

        def response(resp):
            if resp.status >= 400:
                fail("Failed network request", f"HTTP {resp.status} {resp.url}")

        def failed(req):
            if state["closing"]:
                return
            error = req.failure or "unknown error"
            # Media players commonly cancel range requests after retrieving metadata.
            if error == "net::ERR_ABORTED" and req.resource_type == "media":
                warn("Canceled media request: " + req.url)
            else:
                fail("Failed network request", f"{error} {req.resource_type} {req.url}")

        page.on("console", console)
        page.on("pageerror", lambda err: fail("Page error", str(err)))
        page.on("crash", lambda _: fail("Page crash", "Chromium page crashed"))
        page.on("response", response)
        page.on("requestfailed", failed)

        def settle():
            page.evaluate("""() => document.querySelectorAll('img[loading="lazy"]').forEach(i => i.loading='eager')""")
            try:
                page.wait_for_load_state("networkidle", timeout=4000)
            except Exception:
                warn("Page did not reach network idle within 4 seconds")
            page.evaluate(SETTLE)

        def collect():
            for ref in page.evaluate(COLLECT):
                if ref.get("invalid"):
                    fail("Broken internal link", "Invalid URL " + ref["url"])
                    continue
                u = self.local(ref["url"])
                if u:
                    links[(u.geturl(), ref["anchor"])] = (u, ref["anchor"])

        def shot(suffix="", full=False):
            rel = f"{self.vp}/{unique}{suffix}.png"
            page.screenshot(path=str(self.out / rel), full_page=full, animations="disabled", caret="hide", timeout=30000)
            if rel not in result["screenshots"]:
                result["screenshots"].append(rel)

        def measure():
            if self.vp != "mobile":
                return
            m = page.evaluate(MEASURE, self.width)
            result["scrollWidth"] = max(result.get("scrollWidth", 0), m["sw"])
            if m["sw"] > self.width:
                fail("Horizontal overflow", f"document scrollWidth {m['sw']}px > viewport {self.width}px"
                     + (". Elements: " + ", ".join(m["offenders"]) if m["offenders"] else ""))
            for modal in m["modals"]:
                fail("Horizontal overflow", "inside modal " + modal)

        ids = []
        try:
            fragment = "#hall" if kind == "hall" else "#radio" if kind == "radio" else ""
            page.goto(self.origin + self.page_path(file) + fragment, wait_until="load", timeout=30000)
            settle()

            if kind == "feat":
                tile = page.locator('[id=' + json.dumps("feat-" + fid) + ']')
                if not tile.count():
                    raise RuntimeError("Feat tile #feat-" + fid + " is missing")
                tile.click()
                page.locator("#feat-view[open]").wait_for(state="visible")
                page.mouse.move(0, 0)
                detail = page.evaluate("""id => {
                  const f = (window.BLANK_HALL?.feats || []).find(f => String(f.id) === id);
                  const d = document.querySelector('#feat-view');
                  return {game:f?.game ?? null, expected:f ? (f.proofs || []).length : null,
                          actual:d.querySelectorAll('.fv-proof img').length, text:d.innerText};
                }""", fid)
                if detail["game"]:
                    if detail["game"].lower() not in detail["text"].lower():
                        fail("Modal error", "Opened modal does not show " + detail["game"])
                    if detail["actual"] != detail["expected"]:
                        fail("Modal error", f"Expected {detail['expected']} proof images, found {detail['actual']}")

            settle()
            if kind in ("hall", "radio"):
                if not page.evaluate("""id => {
                  const e=document.getElementById(id); if(!e) return false;
                  const r=e.getBoundingClientRect(); return r.bottom>0 && r.top<innerHeight;
                }""", fragment[1:]):
                    fail("Missing view", fragment + " is missing or did not scroll into view")

            measure()
            collect()
            if kind != "home":
                shot("-viewport")
            if kind != "feat":
                # The viewport screenshot above preserves the anchored view.
                # Start the full-page capture at the top so sticky headers don't
                # appear over the middle of the page.
                original_y = page.evaluate("window.scrollY")
                try:
                    if kind in ("hall", "radio"):
                        page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
                    # Warm up offscreen image rendering; Chromium can omit decoded
                    # images from the first mobile full-page capture.
                    page.screenshot(full_page=True, animations="disabled", caret="hide", timeout=30000)
                    settle()
                    shot(full=True)
                finally:
                    if kind in ("hall", "radio"):
                        page.evaluate("y => window.scrollTo({top: y, behavior: 'instant'})", original_y)
            else:
                shot(full=True)

            if kind == "feat":
                # Dialogs scroll internally; capture the rest of their content as well.
                info = page.evaluate("""() => {
                  const d=document.querySelector('#feat-view');
                  const candidates=[d,...d.querySelectorAll('*')].filter(e =>
                    e.scrollHeight>e.clientHeight+2 &&
                    (e===d || ['auto','scroll'].includes(getComputedStyle(e).overflowY)));
                  candidates.sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight));
                  const e=candidates[0];
                  if(!e) return null;
                  e.setAttribute('data-visual-check-scroller','');
                  return {height:e.scrollHeight,client:e.clientHeight};
                }""")
                if info:
                    top, i = 0, 1
                    while top < info["height"] - info["client"]:
                        top = min(info["height"] - info["client"], top + max(100, info["client"] - 100))
                        page.evaluate("""top => document.querySelector('[data-visual-check-scroller]').scrollTo({top,behavior:'instant'})""", top)
                        page.wait_for_timeout(80)
                        shot(f"-modal-scrolled-{i:02d}")
                        measure()
                        i += 1
                        if i > 100:
                            fail("Screenshot error", "Modal has more than 100 scrolling sections")
                            break

            settle()
            measure()
            collect()
            broken = page.evaluate("""() => [...document.images]
              .filter(i => (i.getAttribute('src') || i.getAttribute('srcset')) &&
                !i.closest('dialog:not([open])') && i.complete && i.naturalWidth===0)
              .map(i => i.currentSrc || i.src)""")
            for img in broken:
                fail("Broken image", img)

            if kind in ("hall", "page"):
                data = page.evaluate("""() => ({
                  rendered:[...new Set([...document.querySelectorAll('[id^="feat-"][aria-haspopup="dialog"],button.lib-tile[id^="feat-"]')].map(e=>e.id.slice(5)))],
                  expected:(window.BLANK_HALL?.feats || []).filter(f=>f && (f.verified===true || f.status==='in-progress' || f.inProgress===true)).map(f=>String(f.id))
                })""")
                ids = data["rendered"]
                if kind == "hall":
                    for expected in data["expected"]:
                        if expected not in ids:
                            fail("Missing feat", f"Feat {expected} is marked verified or in progress but is not rendered in the Hall")
        except Exception as e:
            fail("View check failed", (str(e).splitlines() or [type(e).__name__])[0])
            try:
                collect()
            except Exception:
                pass
            try:
                shot("-error")
            except Exception:
                pass

        try:
            for u, anchor in list(links.values()):
                target = self.target(u.path)
                display = u.path + ("?" + u.query if u.query else "") + ("#" + u.fragment if u.fragment else "")
                if not target:
                    fail("Broken internal link" if anchor else "Missing internal resource", display)
                    continue
                if anchor and u.fragment:
                    problem = self.anchor_problem(u)
                    if problem:
                        fail("Broken internal link", display + " (" + problem + ")")
                if target.suffix == ".webmanifest":
                    manifest = json.loads(target.read_text())
                    refs = [i.get("src") for i in manifest.get("icons", []) + manifest.get("screenshots", [])]
                    refs.append(manifest.get("start_url"))
                    for ref in filter(None, refs):
                        m = self.local(ref, u.geturl())
                        if m and not self.target(m.path):
                            fail("Missing internal resource", m.path + " (from " + u.path + ")")
        except Exception as e:
            fail("Link check failed", (str(e).splitlines() or [type(e).__name__])[0])

        try:
            page.wait_for_timeout(50)
        finally:
            state["closing"] = True
            page.close()
        self.save()
        print(f"{'FAIL' if result['errors'] else 'PASS'} [{self.vp} {self.width}] {label}", flush=True)
        for error in result["errors"]:
            print("  " + error, file=sys.stderr, flush=True)
        for warning in result["warnings"]:
            print("  Warning: " + warning, file=sys.stderr, flush=True)
        return ids

    def cleanup(self):
        if hasattr(self, "server"):
            self.server.shutdown()
            self.server.server_close()
        if self.owns_output:
            self.save()
        if self.locked:
            shutil.rmtree(self.lock, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=str(REPO), help="Site directory to serve")
    parser.add_argument("--output", default=str(REPO / "visual-checks"), help="Directory for screenshots and report.json")
    args = parser.parse_args()
    checker = Checker(args.root, args.output)

    def interrupted(signum, frame):
        raise KeyboardInterrupt()

    signal.signal(signal.SIGTERM, interrupted)
    try:
        checker.run()
    except KeyboardInterrupt:
        checker.global_errors.append("Visual check interrupted")
    except Exception as e:
        checker.global_errors.append(str(e))
    finally:
        for error in checker.global_errors:
            print("FAIL: Visual check could not complete: " + error, file=sys.stderr)
        checker.cleanup()
    failed = sum(bool(r["errors"]) for r in checker.results)
    if checker.results:
        print(f"\n{len(checker.results)-failed}/{len(checker.results)} views passed. Screenshots and report.json: {checker.out}")
    return 1 if failed or checker.global_errors or not checker.results else 0


if __name__ == "__main__":
    sys.exit(main())
