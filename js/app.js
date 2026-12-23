/* Blank Hall of Feats: Blank Disc select library.
   Reads window.BLANK_HALL (data/feats.js), shows verified games only,
   draws each game as a disc made from its cover art, and opens a feat view
   per game. The proof photos are stacked full width inside the feat view. */
(function () {
  "use strict";

  var REQUIRED = ["id", "game", "feat", "date", "time", "platform", "stats"];
  var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  /* Search box appears once the library holds at least this many verified games. */
  var SEARCH_THRESHOLD = 24;
  /* Page size for very large libraries; smaller libraries show every disc at once. */
  var PAGE_SIZE = 60;
  var PAGE_WHEN_OVER = 120;
  /* Empty silver slots fill the grid up to at least this many slots while the library is small. */
  var MIN_SLOTS = 18;

  /* Pose list. Loaded from assets/poses/poses.json; this is the fallback if it cannot load. */
  var POSE_FALLBACK = { base: "assets/poses/", poses: ["../sai-lowpoly.webp"] };

  var reduceMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var finePointer = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;

  function reduced() {
    return !!(reduceMotion && reduceMotion.matches);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function filled(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function safeSrc(src) {
    return typeof src === "string" &&
      /^assets\/[A-Za-z0-9._/-]+$/.test(src) &&
      src.indexOf("..") === -1;
  }

  /* In progress: a game Blank is still working toward. Shown as a greyed-out disc,
     never counted as a verified feat and never gold. */
  function isInProgress(feat) {
    return !!feat && typeof feat === "object" && (feat.status === "in-progress" || feat.inProgress === true);
  }

  function isListedProgress(feat) {
    if (!isInProgress(feat)) return false;
    var need = ["id", "game", "feat", "date", "platform", "stats"];
    for (var i = 0; i < need.length; i += 1) {
      if (!filled(feat[need[i]])) return false;
    }
    if (!/^[A-Za-z0-9_-]+$/.test(feat.id)) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(feat.date)) return false;
    return typeof feat.progress === "number" && isFinite(feat.progress);
  }

  function progressOf(feat) {
    var p = Math.round(Number(feat && feat.progress));
    if (!isFinite(p)) p = 0;
    return Math.max(0, Math.min(100, p));
  }

  function progressText(feat) {
    var pct = progressOf(feat) + "%";
    return filled(feat.progressLabel) ? feat.progressLabel.trim() + " \u00b7 " + pct : pct;
  }

  function isVerified(feat) {
    if (!feat || typeof feat !== "object") return false;
    if (isInProgress(feat)) return false;
    if (feat.verified !== true) return false;
    var i;
    for (i = 0; i < REQUIRED.length; i += 1) {
      if (!filled(feat[REQUIRED[i]])) return false;
    }
    if (!/^[A-Za-z0-9_-]+$/.test(feat.id)) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(feat.date)) return false;
    if (!Array.isArray(feat.proofs) || feat.proofs.length === 0) return false;
    for (i = 0; i < feat.proofs.length; i += 1) {
      var proof = feat.proofs[i];
      if (!proof || !safeSrc(proof.src) || !filled(proof.alt)) return false;
    }
    return true;
  }

  function sortTitle(game) {
    return game.trim().replace(/^(the|a|an)\s+/i, "");
  }

  function letterOf(game) {
    var first = sortTitle(game).charAt(0).toUpperCase();
    return /^[A-Z]$/.test(first) ? first : "#";
  }

  function byTitle(a, b) {
    return sortTitle(a.game).localeCompare(sortTitle(b.game), "en", { sensitivity: "base", numeric: true }) ||
      a.id.localeCompare(b.id);
  }

  function norm(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function formatDate(date) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || "");
    if (!match) return date || "";
    var utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return new Intl.DateTimeFormat("en-US", {
      month: "long", day: "numeric", year: "numeric", timeZone: "UTC"
    }).format(utc);
  }

  function dotDate(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? date.replace(/-/g, ".") : (date || "");
  }

  function formatWhen(date, time) {
    var text = formatDate(date);
    /* keep the time and its zone ("6:28 PM ET") together so "ET" never wraps alone */
    if (time) text += ", " + String(time).replace(/ /g, "\u00a0");
    return text;
  }

  function hasCover(feat) {
    return feat.cover && typeof feat.cover === "object" && safeSrc(feat.cover.src);
  }

  /* Gold rule: gold only on a verified 100% or #1 result. */
  function featKind(feat) {
    if (isInProgress(feat)) return "progress";
    var text = feat.feat + " " + (Array.isArray(feat.tags) ? feat.tags.join(" ") : "");
    if (/100\s*%/.test(text)) return "full";
    if (/#\s*1\b|\brank\s*1\b|\b1st\b|\bfirst place\b/i.test(text)) return "rank";
    return "plain";
  }

  function resultLabel(feat) {
    var kind = featKind(feat);
    if (kind === "full") return "100%";
    if (kind === "rank") return "#1";
    if (kind === "progress") return progressOf(feat) + "%";
    return "Verified";
  }

  function featRest(feat) {
    if (isInProgress(feat)) return "In Progress" + (filled(feat.progressLabel) ? " \u00b7 " + feat.progressLabel.trim() : "");
    if (featKind(feat) !== "full") return feat.feat;
    var rest = feat.feat.replace(/^\s*100\s*%\s*/i, "").trim();
    return rest || feat.feat;
  }

  /* ---------- Disc: cover art in a circle, ring and clear hub ---------- */
  function discNode(feat, eager) {
    var kind = feat ? featKind(feat) : "empty";
    var disc = el("span", "disc disc--" + kind);
    var prog = !!(feat && isInProgress(feat));
    if (prog) disc.classList.add("is-in-progress");
    var art = el("span", "disc-art");
    if (feat && hasCover(feat)) {
      var img = document.createElement("img");
      /* Per-feat art setting: cover.disc is a square label already fitted for the disc. */
      var fitted = typeof feat.cover.disc === "string" && safeSrc(feat.cover.disc);
      img.src = fitted ? feat.cover.disc : feat.cover.src;
      if (fitted) art.classList.add("is-fitted");
      img.alt = "";
      /* Sync decode: with "async", a full-page capture taken before any scroll
         could paint the bare silver disc instead of its cover art. */
      img.decoding = "sync";
      img.loading = eager ? "eager" : "lazy";
      art.append(img);
    } else if (feat) {
      art.classList.add("is-fallback");
      art.append(el("span", "disc-fallback-title", feat.game));
    }
    if (prog) {
      /* Water fill: sits at 0% at rest, rises to --fill on hover / keyboard focus. */
      var water = el("span", "disc-water");
      water.setAttribute("aria-hidden", "true");
      water.style.setProperty("--fill", progressOf(feat) + "%");
      water.append(el("span", "disc-wave disc-wave--back"));
      water.append(el("span", "disc-wave disc-wave--front"));
      water.append(el("span", "disc-water-body"));
      water.append(el("span", "disc-water-pct", progressOf(feat) + "%"));
      art.append(water);
    }
    disc.append(art);
    disc.append(el("span", "disc-ring"));
    disc.append(el("span", "disc-hub"));
    disc.append(el("span", "disc-sheen"));
    return disc;
  }

  /* ---------- Jewel-case front: full square game cover art (like a real disc case) ---------- */
  function caseArtSrc(feat) {
    if (!feat || !feat.cover || typeof feat.cover !== "object") return "";
    if (typeof feat.cover.case === "string" && safeSrc(feat.cover.case)) return feat.cover.case;
    if (safeSrc(feat.cover.src)) return feat.cover.src;
    return "";
  }

  function caseFrontNode(feat, eager) {
    var kind = featKind(feat);
    var front = el("span", "slot-case-front case-front--" + kind);
    front.setAttribute("aria-hidden", "true");
    var src = caseArtSrc(feat);
    if (src) {
      var img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.decoding = "sync";
      img.loading = eager ? "eager" : "lazy";
      front.append(img);
    } else {
      front.classList.add("is-fallback");
      front.append(el("span", "disc-fallback-title", feat.game));
    }
    if (isInProgress(feat)) {
      var water = el("span", "disc-water");
      water.style.setProperty("--fill", progressOf(feat) + "%");
      water.append(el("span", "disc-wave disc-wave--back"));
      water.append(el("span", "disc-wave disc-wave--front"));
      water.append(el("span", "disc-water-body"));
      water.append(el("span", "disc-water-pct", progressOf(feat) + "%"));
      front.append(water);
    }
    front.append(el("span", "slot-case-front-gloss"));
    return front;
  }

  /* ---------- Hover: float forward + cursor-tracked 3D tilt + parallax + sheen ---------- */
  var MAX_TILT = 9; /* degrees */

  function addTilt(slot, maxTilt) {
    var frame = 0;
    function reset() {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      slot.classList.remove("is-tilting");
      slot.style.removeProperty("--rx");
      slot.style.removeProperty("--ry");
      slot.style.removeProperty("--mx");
      slot.style.removeProperty("--my");
      slot.style.removeProperty("--px");
      slot.style.removeProperty("--py");
    }
    slot.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return;
      if (reduced()) return;
      if (finePointer && !finePointer.matches) return;
      var rect = slot.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      var y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(function () {
        frame = 0;
        slot.classList.add("is-tilting");
        slot.style.setProperty("--ry", ((x - 0.5) * 2 * maxTilt).toFixed(2) + "deg");
        slot.style.setProperty("--rx", ((0.5 - y) * 2 * maxTilt).toFixed(2) + "deg");
        slot.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        slot.style.setProperty("--my", (y * 100).toFixed(1) + "%");
        slot.style.setProperty("--px", ((x - 0.5) * 2).toFixed(3));
        slot.style.setProperty("--py", ((y - 0.5) * 2).toFixed(3));
      });
    });
    slot.addEventListener("pointerleave", reset);
    slot.addEventListener("blur", reset);
    slot._resetTilt = reset;
  }

  /* Active twin: respects data-character ('sei' | 'sai'), falling back to theme. */
  var SEI_VER = "?v=20261222-6";
  function nightSai() {
    var ch = document.documentElement.dataset && document.documentElement.dataset.character;
    if (ch === "sei") return true;
    if (ch === "sai") return false;
    return document.documentElement.getAttribute("data-theme") !== "light";
  }

  function themedSai(url) {
    if (!url || !nightSai()) return url;
    var clean = url.split("?")[0];
    if (clean.indexOf("assets/poses-white/") === 0) return clean + SEI_VER;
    if (clean.indexOf("assets/poses/") === 0) return "assets/poses-white/" + clean.slice("assets/poses/".length) + SEI_VER;
    if (clean === "assets/sai-lowpoly.webp" || clean === "assets/sai-lowpoly-white.webp") return "assets/sai-lowpoly-white.webp" + SEI_VER;
    return url;
  }

  /* ---------- Poses ---------- */
  var poses = { list: [], ready: false, current: -1, layers: [], token: 0 };
  var poseStack;

  function poseUrl(entry, base) {
    var src = typeof entry === "string" ? entry : (entry && (entry.file || entry.src)) || "";
    if (!src) return "";
    if (/^(https?:)?\/\//.test(src) || src.charAt(0) === "/") return "";
    if (src.indexOf("..") !== -1 && src.indexOf("../sai-lowpoly.webp") !== 0) return "";
    return base + src;
  }

  function setPoseList(data) {
    var base = "assets/poses/";
    var arr = Array.isArray(data) ? data : (data && Array.isArray(data.poses) ? data.poses : []);
    if (data && typeof data.base === "string") base = data.base;
    var list = [];
    arr.forEach(function (entry) {
      var url = poseUrl(entry, base);
      if (url) list.push(url);
    });
    if (!list.length) {
      list = POSE_FALLBACK.poses.map(function (p) { return POSE_FALLBACK.base + p; });
    }
    poses.list = list;
  }

  function buildPoseLayers() {
    poseStack = document.getElementById("sai-stack");
    if (!poseStack) return;
    poseStack.replaceChildren();
    poseStack.classList.remove("is-idle");
    poses.layers = [];
    idle.canvas = null;
    idle.ctx = null;
    for (var i = 0; i < 2; i += 1) {
      var img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      poseStack.append(img);
      poses.layers.push(img);
    }
  }

  function showPose(index) {
    if (!poseStack || !poses.list.length) return;
    index = ((index % poses.list.length) + poses.list.length) % poses.list.length;
    if (index === poses.current) return;
    var url = themedSai(poses.list[index]);
    var token = ++poses.token;
    var next = poses.layers[(poses.layers.indexOf(poses.layers.filter(function (l) { return l.classList.contains("is-on"); })[0]) + 1) % 2];
    var swap = function () {
      if (token !== poses.token) return;
      next.src = url;
      var done = function () {
        if (token !== poses.token) return;
        poses.layers.forEach(function (l) { l.classList.toggle("is-on", l === next); });
        poses.current = index;
        onPoseShown(index);
      };
      if (next.decode) next.decode().then(done, done);
      else done();
    };
    swap();
  }

  function preloadPoses() {
    var run = function () {
      poses.list.forEach(function (raw) {
        var url = themedSai(raw);
        var im = new Image();
        im.decoding = "async";
        im.src = url;
        if (im.decode) im.decode().catch(function () {});
      });
    };
    if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 2500 });
    else window.setTimeout(run, 800);
  }

  function loadPoses(done) {
    var finish = function (data) {
      setPoseList(data || POSE_FALLBACK);
      buildPoseLayers();
      loadIdleManifest(function () {
        setupIdleWatchers();
        if (poses.current >= 0) onPoseShown(poses.current);
      });
      done();
      preloadPoses();
    };
    if (!window.fetch || location.protocol === "file:") { finish(null); return; }
    fetch("assets/poses/poses.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(finish, function () { finish(null); });
  }

  /* ---------- Idle loops ----------
     Optional sprite sheets in assets/poses/idle/, described by assets/poses/idle/idle.json.
     The still shows at once when the pose changes; its loop starts from frame 1 only after
     the sheet has loaded and decoded, drawn on a canvas laid exactly over the still.
     Missing sheet, missing JSON, reduced motion: the still simply stays. */
  var idle = {
    specs: {},        /* still file name -> spec */
    sheets: {},       /* url -> { state: "loading"|"ready"|"missing", img, waiters: [] } */
    canvas: null,
    ctx: null,
    active: -1,       /* pose index whose loop is showing */
    frame: 0,
    timer: 0,
    onScreen: true,
    loadedManifest: false,
    observer: null,
    watchersBound: false
  };

  function idleNum(obj, keys, fallback) {
    if (!obj || typeof obj !== "object") return fallback;
    for (var i = 0; i < keys.length; i += 1) {
      var v = obj[keys[i]];
      if (typeof v === "string" && v.trim() !== "" && isFinite(Number(v))) v = Number(v);
      if (typeof v === "number" && isFinite(v) && v > 0) return v;
    }
    return fallback;
  }

  function idlePair(v) {
    if (Array.isArray(v) && v.length >= 2) return [Number(v[0]), Number(v[1])];
    if (v && typeof v === "object") return [Number(v.width != null ? v.width : v.w), Number(v.height != null ? v.height : v.h)];
    if (typeof v === "string") {
      var m = /(\d+)\s*[x,]\s*(\d+)/i.exec(v);
      if (m) return [Number(m[1]), Number(m[2])];
    }
    return [0, 0];
  }

  function idleBase(name) {
    return String(name || "").split("/").pop().replace(/\.[a-z0-9]+$/i, "").toLowerCase();
  }

  function idleFileOk(src) {
    return typeof src === "string" && /^[A-Za-z0-9._\/-]+$/.test(src) && src.indexOf("..") === -1 && !/^\/\//.test(src);
  }

  function parseIdleManifest(data) {
    var specs = {};
    if (!data || typeof data !== "object") return specs;
    var shared = data.defaults && typeof data.defaults === "object" ? data.defaults : data;
    var entries = [];
    var list = Array.isArray(data) ? data : (data.loops || data.idles || data.poses || data.sheets || data.files);
    if (Array.isArray(list)) {
      list.forEach(function (e, i) {
        if (typeof e === "string") entries.push({ key: e, entry: { file: e } });
        else if (e && typeof e === "object") entries.push({ key: e.pose || e.still || e.name || e.id || e.file || e.src || "", entry: e });
      });
    } else if (list && typeof list === "object") {
      Object.keys(list).forEach(function (k) {
        var e = list[k];
        if (typeof e === "string") entries.push({ key: k, entry: { file: e } });
        else if (e && typeof e === "object") entries.push({ key: k, entry: e });
      });
    } else {
      Object.keys(data).forEach(function (k) {
        if (/^pose[-_]?\d+/i.test(k) && data[k] && typeof data[k] === "object") entries.push({ key: k, entry: data[k] });
      });
    }
    var baseDir = typeof data.base === "string" && idleFileOk(data.base) ? data.base : "assets/poses/idle/";
    if (baseDir.charAt(baseDir.length - 1) !== "/") baseDir += "/";

    entries.forEach(function (item) {
      var e = item.entry;
      var file = typeof e.file === "string" ? e.file : (typeof e.src === "string" ? e.src : (typeof e.sheet === "string" ? e.sheet : ""));
      var keySrc = item.key || file;
      var kb = idleBase(keySrc);
      var m = /pose[-_]?(\d+)/.exec(kb) || /pose[-_]?(\d+)/.exec(idleBase(file));
      if (!m) return;
      var stillName = "pose-" + ("0" + m[1]).slice(-2) + ".webp";
      if (!file) file = "pose-" + ("0" + m[1]).slice(-2) + ".webp";
      if (!idleFileOk(file)) return;
      var url = file.indexOf("assets/") === 0 ? file : baseDir + file;

      var fw = idleNum(e, ["frame_width", "frameWidth", "frame_w"], 0) || idleNum(shared, ["frame_width", "frameWidth", "frame_w"], 0);
      var fh = idleNum(e, ["frame_height", "frameHeight", "frame_h"], 0) || idleNum(shared, ["frame_height", "frameHeight", "frame_h"], 0);
      if (!fw || !fh) {
        var p = idlePair(e.frame_size || e.frameSize || shared.frame_size || shared.frameSize);
        if (!fw && p[0] > 0) fw = p[0];
        if (!fh && p[1] > 0) fh = p[1];
      }
      if (!fw) fw = idleNum(e, ["width", "w"], 0) || idleNum(shared, ["width", "w"], 0) || 502;
      if (!fh) fh = idleNum(e, ["height", "h"], 0) || idleNum(shared, ["height", "h"], 0) || 900;
      var count = idleNum(e, ["count", "frames", "frame_count", "frameCount", "n_frames", "num_frames"], 0) ||
        idleNum(shared, ["count", "frames", "frame_count", "frameCount", "n_frames", "num_frames"], 0);
      var cols = idleNum(e, ["columns", "cols", "cols_count"], 0) || idleNum(shared, ["columns", "cols"], 0);
      var rows = idleNum(e, ["rows"], 0) || idleNum(shared, ["rows"], 0);
      var fps = idleNum(e, ["fps", "frame_rate", "frameRate", "framerate"], 0) || idleNum(shared, ["fps", "frame_rate", "frameRate", "framerate"], 0);
      if (!fps) {
        var dur = idleNum(e, ["frame_duration_ms", "frameDurationMs", "duration_ms"], 0) || idleNum(shared, ["frame_duration_ms", "frameDurationMs", "duration_ms"], 0);
        fps = dur ? 1000 / dur : 8;
      }
      fps = Math.min(30, Math.max(1, fps));
      specs[stillName] = { url: url, fw: fw, fh: fh, count: count, cols: cols, rows: rows, fps: fps };
    });
    return specs;
  }

  /* idle/index.js (written by sync_poses.sh) lists the idle files that exist, e.g.
     window.BLANK_IDLE = { "files": ["idle.json", "pose-01.webp"] };
     It loads as a script, so a missing file never logs a network error. Without it,
     idle.json is fetched directly. */
  function idleIndex() {
    var idx = window.BLANK_IDLE;
    if (!idx || !Array.isArray(idx.files)) return null;
    return idx.files.map(function (f) { return String(f).split("/").pop(); });
  }

  function loadIdleIndex(done) {
    var sc = document.createElement("script");
    sc.src = "assets/poses/idle/index.js";
    sc.onload = function () { done(); };
    sc.onerror = function () { done(); };
    document.head.appendChild(sc);
  }

  function loadIdleManifest(done) {
    loadIdleIndex(function () {
      var files = idleIndex();
      var use = function (d) {
        var specs = parseIdleManifest(d);
        if (files) {
          Object.keys(specs).forEach(function (k) {
            if (files.indexOf(specs[k].url.split("/").pop()) === -1) delete specs[k];
          });
        }
        idle.specs = specs;
        idle.loadedManifest = true;
        done();
      };
      if (window.BLANK_IDLE && window.BLANK_IDLE.manifest) { use(window.BLANK_IDLE.manifest); return; }
      if (files && files.indexOf("idle.json") === -1) { done(); return; }
      if (location.protocol === "file:") { done(); return; }
      fetch("assets/poses/idle/idle.json", { cache: "no-cache" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(use, function () { done(); });
    });
  }

  function specForPose(index) {
    var url = poses.list[index];
    if (!url) return null;
    return idle.specs[idleBase(url).replace(/^(pose-\d+)$/, "$1") + ".webp"] || idle.specs[url.split("/").pop()] || null;
  }

  function getSheet(spec, cb) {
    var key = themedSai(spec.url);
    var s = idle.sheets[key];
    if (s) {
      if (s.state === "loading") s.waiters.push(cb);
      else cb(s.state === "ready" ? s : null);
      return;
    }
    s = idle.sheets[key] = { state: "loading", img: null, waiters: [cb] };
    var img = new Image();
    img.decoding = "async";
    var finish = function (ok) {
      s.state = ok ? "ready" : "missing";
      s.img = ok ? img : null;
      var w = s.waiters; s.waiters = [];
      w.forEach(function (f) { f(ok ? s : null); });
    };
    img.onload = function () {
      if (img.decode) img.decode().then(function () { finish(true); }, function () { finish(img.naturalWidth > 0); });
      else finish(true);
    };
    img.onerror = function () { finish(false); };
    img.src = key;
  }

  function setupIdleCanvas() {
    if (!poseStack || !document.contains(poseStack)) return;
    if (idle.canvas && idle.canvas.parentNode === poseStack && idle.ctx) return;
    var c = document.createElement("canvas");
    c.className = "sai-idle";
    c.width = 502;
    c.height = 900;
    poseStack.append(c);
    idle.canvas = c;
    idle.ctx = c.getContext("2d");
  }

  function idleCanRun() {
    return !reduced() && idle.onScreen && !document.hidden;
  }

  function drawIdleFrame(spec, sheet, frame) {
    var img = sheet.img;
    var cols = spec.cols || (spec.rows ? Math.ceil((spec.count || 1) / spec.rows) : 0);
    if (!cols) cols = Math.max(1, Math.round(img.naturalWidth / spec.fw));
    var count = spec.count || (cols * Math.max(1, Math.round(img.naturalHeight / spec.fh)));
    frame = frame % count;
    var sx = (frame % cols) * spec.fw;
    var sy = Math.floor(frame / cols) * spec.fh;
    var c = idle.canvas;
    if (c.width !== spec.fw || c.height !== spec.fh) { c.width = spec.fw; c.height = spec.fh; }
    idle.ctx.clearRect(0, 0, c.width, c.height);
    idle.ctx.drawImage(img, sx, sy, spec.fw, spec.fh, 0, 0, spec.fw, spec.fh);
    return count;
  }

  function stopIdle() {
    if (idle.timer) { window.clearTimeout(idle.timer); idle.timer = 0; }
    idle.active = -1;
    if (poseStack) poseStack.classList.remove("is-idle");
  }

  function scheduleIdle(spec, sheet, count) {
    if (idle.timer) window.clearTimeout(idle.timer);
    idle.timer = window.setTimeout(function () {
      idle.timer = 0;
      if (idle.active !== poses.current || !idleCanRun()) return;
      idle.frame = (idle.frame + 1) % count;
      drawIdleFrame(spec, sheet, idle.frame);
      scheduleIdle(spec, sheet, count);
    }, 1000 / spec.fps);
  }

  function startIdleFor(index) {
    if (index !== poses.current || !idleCanRun()) return;
    var spec = specForPose(index);
    if (!spec) return;
    setupIdleCanvas();
    if (!idle.canvas || !idle.ctx) return;
    getSheet(spec, function (sheet) {
      if (!sheet || index !== poses.current || !idleCanRun()) return;
      if (!poseStack || !document.contains(poseStack)) return;
      setupIdleCanvas();
      if (!idle.canvas || idle.canvas.parentNode !== poseStack || !idle.ctx) return;
      if (idle.active === index) return;
      var count = drawIdleFrame(spec, sheet, 0);
      idle.frame = 0;
      idle.active = index;
      /* Frame 1 equals the still, so swapping layers in the same paint shows no change. */
      poseStack.classList.add("is-idle");
      if (count > 1) scheduleIdle(spec, sheet, count);
    });
  }

  function preloadIdleNear(index) {
    if (reduced() || !poses.list.length) return;
    var n = poses.list.length;
    [index, index + 1, index - 1].forEach(function (i) {
      var spec = specForPose(((i % n) + n) % n);
      if (spec) getSheet(spec, function () {});
    });
  }

  function onPoseShown(index) {
    stopIdle();
    if (reduced()) return;
    startIdleFor(index);
    preloadIdleNear(index);
  }

  function refreshIdle() {
    if (!idleCanRun()) {
      if (idle.timer) { window.clearTimeout(idle.timer); idle.timer = 0; }
      return;
    }
    if (poses.current < 0) return;
    if (idle.active === poses.current) {
      var spec = specForPose(idle.active);
      var sheet = spec && idle.sheets[themedSai(spec.url)];
      if (spec && sheet && sheet.state === "ready") {
        var count = spec.count || 1;
        if (count > 1 && !idle.timer) scheduleIdle(spec, sheet, count);
      }
      return;
    }
    startIdleFor(poses.current);
  }

  function setupIdleWatchers() {
    if (idle.observer) {
      idle.observer.disconnect();
      idle.observer = null;
    }
    idle.onScreen = true;
    var hall = document.getElementById("hall");
    if (hall && "IntersectionObserver" in window) {
      idle.observer = new IntersectionObserver(function (entries) {
        idle.onScreen = entries[0].isIntersecting;
        refreshIdle();
      });
      idle.observer.observe(hall);
    }
    if (!idle.watchersBound) {
      idle.watchersBound = true;
      document.addEventListener("visibilitychange", refreshIdle);
      if (reduceMotion) {
        var onChange = function () {
          if (reduced()) stopIdle();
          else refreshIdle();
        };
        if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onChange);
        else if (reduceMotion.addListener) reduceMotion.addListener(onChange);
      }
    }
  }

  /* Stable pose per disc; neighbours (right and below) never share a pose when 2+ poses exist. */
  function assignPoses(slots, cols) {
    var n = poses.list.length || 1;
    var chosen = [];
    slots.forEach(function (slot, i) {
      var key = slot.dataset.poseKey || String(i);
      var h = 2166136261;
      for (var c = 0; c < key.length; c += 1) {
        h ^= key.charCodeAt(c);
        h = Math.imul(h, 16777619) >>> 0;
      }
      var p = h % n;
      if (n > 1) {
        var left = i % cols !== 0 ? chosen[i - 1] : -1;
        var up = i - cols >= 0 ? chosen[i - cols] : -1;
        var guard = 0;
        while ((p === left || p === up) && guard < n) { p = (p + 1) % n; guard += 1; }
      }
      chosen.push(p);
      slot._pose = p;
    });
  }

  /* ---------- Library state ---------- */
  var state = {
    feats: [],
    filter: "ALL",
    query: "",
    sort: "az",
    page: 0,
    selected: null,
    visible: []
  };
  var bar, gridMount, detail, countNode, searchWrap, searchInput, statusNode;

  function featStamp(feat) {
    return String(feat.date || "") + " " + String(feat.time || "");
  }

  function byNewest(a, b) {
    return String(b.date || "").localeCompare(String(a.date || "")) ||
      a.id.localeCompare(b.id);
  }

  function byOldest(a, b) {
    return String(a.date || "").localeCompare(String(b.date || "")) ||
      a.id.localeCompare(b.id);
  }

  function filteredList() {
    var q = norm(state.query.trim());
    var list = state.feats.filter(function (feat) {
      if (state.filter !== "ALL" && letterOf(feat.game) !== state.filter) return false;
      if (q && norm(feat.game).indexOf(q) === -1 && norm(sortTitle(feat.game)).indexOf(q) === -1) return false;
      return true;
    });
    if (state.sort === "newest") list.sort(byNewest);
    else if (state.sort === "oldest") list.sort(byOldest);
    else list.sort(byTitle);
    return list;
  }

  function paged() {
    return state.feats.length > PAGE_WHEN_OVER;
  }

  function columns() {
    var grid = gridMount.querySelector(".disc-grid");
    if (!grid) return 1;
    var cols = parseInt(getComputedStyle(grid).getPropertyValue("--cols"), 10);
    return cols > 0 ? cols : 1;
  }

  /* ---------- A-Z bar ---------- */
  function renderFilters() {
    bar.replaceChildren();
    var counts = {};
    state.feats.forEach(function (feat) {
      var l = letterOf(feat.game);
      counts[l] = (counts[l] || 0) + 1;
    });
    var keys = ["ALL", "#"].concat(LETTERS); /* All, 0-9, A-Z: always 28 buttons */
    keys.forEach(function (key) {
      var active = key === "ALL" ? state.feats.length > 0 : !!counts[key];
      var button = el("button", "lib-letter", key === "ALL" ? "All" : key === "#" ? "0-9" : key);
      button.type = "button";
      button.dataset.letter = key;
      var selected = state.filter === key;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
      if (selected) button.classList.add("is-selected");
      if (!active) {
        button.disabled = true;
        button.setAttribute("aria-label", (key === "ALL" ? "All games" : key === "#" ? "Games starting with 0-9" : "Games starting with " + key) + ": none yet");
      } else {
        var n = key === "ALL" ? state.feats.length : counts[key];
        button.setAttribute("aria-label", (key === "ALL" ? "All games" : key === "#" ? "Games starting with 0-9" : "Games starting with " + key) + ": " + n);
        button.addEventListener("click", function () {
          state.filter = key;
          state.page = 0;
          renderFilters();
          renderGrid();
          var again = bar.querySelector('[data-letter="' + key + '"]');
          if (again) again.focus({ preventScroll: true });
        });
      }
      bar.append(button);
    });
  }

  /* ---------- Slots ---------- */
  function filledSlot(feat, index) {
    var button = el("button", "slot is-filled");
    button.type = "button";
    button.id = "feat-" + feat.id;
    button.dataset.id = feat.id;
    button.dataset.poseKey = "feat:" + feat.id;
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", isInProgress(feat)
      ? feat.game + ". In progress, " + progressText(feat) + ". Select disc."
      : feat.game + ". " + feat.feat + ". Verified. Select disc.");
    if (isInProgress(feat)) button.classList.add("is-in-progress");
    button.tabIndex = -1;
    var jewel = el("span", "slot-case");
    jewel.append(el("span", "slot-case-spine"));
    var inner = el("span", "slot-inner");
    inner.append(discNode(feat, index < 12));
    jewel.append(inner);
    jewel.append(caseFrontNode(feat, index < 12));
    jewel.append(el("span", "slot-case-sheen"));
    button.append(jewel);
    button.append(el("span", "slot-brackets"));
    button._feat = feat;

    button.addEventListener("pointerenter", function (event) {
      if (event.pointerType === "touch") return;
      select(feat, button, false);
    });
    button.addEventListener("focus", function () {
      select(feat, button, false);
      setRoving(button);
    });
    button.addEventListener("click", function (event) {
      if (busy) return;
      var already = state.selected === feat;
      select(feat, button, false);
      /* Mouse click on the disc opens it. A tap selects first; tapping again opens.
         Keyboard activation (detail 0) opens straight away. */
      if (event.detail === 0 || already || event.pointerType === "mouse" || lastPointer === "mouse") {
        openWithCase(feat, button);
      }
    });
    button.addEventListener("keydown", function (event) {
      gridKeys(event, button);
    });
    addTilt(button, MAX_TILT);
    return button;
  }

  var lastPointer = "";
  document.addEventListener("pointerdown", function (event) {
    lastPointer = event.pointerType || "";
  }, true);

  function emptySlot(i) {
    var slot = el("div", "slot is-empty");
    slot.setAttribute("aria-hidden", "true");
    slot.dataset.poseKey = "empty:" + state.filter + ":" + state.page + ":" + i;
    var jewel = el("span", "slot-case");
    jewel.append(el("span", "slot-case-spine"));
    var inner = el("span", "slot-inner");
    inner.append(discNode(null, false));
    jewel.append(inner);
    jewel.append(el("span", "slot-case-sheen"));
    slot.append(jewel);
    slot.addEventListener("pointerenter", function () {
      showPose(slot._pose || 0);
    });
    slot.addEventListener("pointerdown", function () {
      showPose(slot._pose || 0);
      if (reduced()) return;
      slot.classList.remove("is-pop");
      void slot.offsetWidth;
      slot.classList.add("is-pop");
    });
    slot.addEventListener("animationend", function () {
      slot.classList.remove("is-pop");
    });
    addTilt(slot, MAX_TILT * 0.6);
    return slot;
  }

  function setRoving(button) {
    var all = gridMount.querySelectorAll(".slot.is-filled");
    for (var i = 0; i < all.length; i += 1) all[i].tabIndex = all[i] === button ? 0 : -1;
  }

  function gridKeys(event, button) {
    var keys = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 };
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      var list = gridMount.querySelectorAll(".slot.is-filled");
      var t = event.key === "Home" ? list[0] : list[list.length - 1];
      if (t) t.focus();
      return;
    }
    if (!(event.key in keys)) return;
    event.preventDefault();
    var items = Array.prototype.slice.call(gridMount.querySelectorAll(".slot.is-filled"));
    var idx = items.indexOf(button);
    var cols = columns();
    var step = (event.key === "ArrowDown" || event.key === "ArrowUp") ? cols * keys[event.key] : keys[event.key];
    var next = idx + step;
    if (next < 0 || next >= items.length) return;
    items[next].focus();
  }

  /* ---------- Render ---------- */
  function renderGrid() {
    var list = filteredList();
    var pages = paged() ? Math.max(1, Math.ceil(list.length / PAGE_SIZE)) : 1;
    if (state.page >= pages) state.page = pages - 1;
    if (state.page < 0) state.page = 0;
    var shown = paged() ? list.slice(state.page * PAGE_SIZE, (state.page + 1) * PAGE_SIZE) : list;
    state.visible = shown;

    gridMount.replaceChildren();
    if (!state.feats.length) {
      var grid0 = el("div", "disc-grid");
      for (var g = 0; g < MIN_SLOTS; g += 1) grid0.append(emptySlot(g));
      gridMount.append(grid0);
      var emptyBox = el("div", "detail");
      var msg = el("p", "detail-empty");
      msg.append(el("strong", null, "The shelves are waiting."));
      msg.append(document.createTextNode("First verified feats incoming. Proof is required before any title enters the Hall."));
      emptyBox.append(msg);
      gridMount.append(emptyBox);
      assignPoses(Array.prototype.slice.call(grid0.children), columns());
      showPose(0);
      return;
    }

    var grid = el("div", "disc-grid");
    shown.forEach(function (feat, i) { grid.append(filledSlot(feat, i)); });
    gridMount.append(grid);

    var cols = columns();
    var total = shown.length;
    var target = Math.max(total, MIN_SLOTS);
    target = Math.ceil(target / cols) * cols;
    if (!shown.length) target = Math.max(cols * 2, 0);
    for (var e = total; e < target; e += 1) grid.append(emptySlot(e));

    assignPoses(Array.prototype.slice.call(grid.children), cols);

    if (paged() && pages > 1) {
      var pager = el("div", "pager");
      var prev = el("button", null, "Previous");
      prev.type = "button";
      prev.disabled = state.page === 0;
      var label = el("span", "pager-label", (state.page + 1) + " / " + pages);
      var next = el("button", null, "Next");
      next.type = "button";
      next.disabled = state.page >= pages - 1;
      prev.addEventListener("click", function () { state.page -= 1; renderGrid(); focusFirst(); });
      next.addEventListener("click", function () { state.page += 1; renderGrid(); focusFirst(); });
      pager.append(prev, label, next);
      gridMount.append(pager);
    }

    statusNode = el("p", "lib-status");
    statusNode.setAttribute("aria-live", "polite");
    var parts = list.length + (list.length === 1 ? " game" : " games");
    if (state.filter !== "ALL") parts += " under " + state.filter;
    if (state.query.trim()) parts += " matching \u201C" + state.query.trim() + "\u201D";
    statusNode.textContent = list.length ? parts + ", A to Z." : "No games match. " + state.feats.length + " verified in the Hall.";
    gridMount.append(statusNode);

    var first = grid.querySelector(".slot.is-filled");
    var keep = state.selected && shown.indexOf(state.selected) !== -1 ? state.selected : (shown[0] || null);
    if (keep) {
      var node = document.getElementById("feat-" + keep.id);
      select(keep, node, true);
      if (node) setRoving(node);
    } else {
      state.selected = null;
      renderDetail(null);
      showPose(0);
    }
    if (first && !grid.querySelector('.slot.is-filled[tabindex="0"]')) first.tabIndex = 0;
  }

  function focusFirst() {
    var f = gridMount.querySelector(".slot.is-filled");
    if (f) f.focus({ preventScroll: true });
  }

  /* ---------- Selection + ink detail bar ---------- */
  function select(feat, node, silent) {
    var changed = state.selected !== feat;
    state.selected = feat;
    var all = gridMount.querySelectorAll(".slot.is-selected");
    for (var i = 0; i < all.length; i += 1) all[i].classList.remove("is-selected");
    if (node) node.classList.add("is-selected");
    if (changed || silent) renderDetail(feat);
    if (node && typeof node._pose === "number") showPose(node._pose);
  }

  function renderDetail(feat) {
    var hintEl = document.getElementById("select-hint");
    detail.replaceChildren();
    if (!feat) {
      if (hintEl) hintEl.hidden = false;
      detail.classList.add("is-empty");
      var p = el("p", "detail-empty", state.feats.length ? "Hover or focus a disc to preview it. Pick a letter or clear the search to see discs." : "No verified feats yet.");
      detail.append(p);
      var miniEmpty = document.getElementById("hall-detail-mini");
      if (miniEmpty) miniEmpty.replaceChildren();
      updateMini();
      return;
    }
    if (hintEl) hintEl.hidden = true;
    detail.classList.remove("is-empty");
    var kind = featKind(feat);
    var result = el("p", "detail-result" + (kind === "full" || kind === "rank" ? " is-gold" : "") + (kind === "progress" ? " is-progress" : ""), resultLabel(feat));
    detail.append(result);
    var main = el("div", "detail-main");
    main.append(el("p", "detail-game", feat.game));
    var sub = el("p", "detail-sub");
    sub.append(el("span", null, featRest(feat)));
    sub.append(el("span", null, dotDate(feat.date)));
    sub.append(el("span", null, feat.platform));
    main.append(sub);
    detail.append(main);
    var open = el("button", "detail-open");
    open.type = "button";
    open.setAttribute("aria-haspopup", "dialog");
    open.append(el("span", "tri"));
    open.append(document.createTextNode("Open feat"));
    open.addEventListener("click", function () {
      var node = document.getElementById("feat-" + feat.id);
      openWithCase(feat, node || open, open);
    });
    detail.append(open);
    var mini = document.getElementById("hall-detail-mini");
    if (mini) {
      mini.replaceChildren();
      mini.append(el("span", "mini-result" + (kind === "full" || kind === "rank" ? " is-gold" : "") + (kind === "progress" ? " is-progress" : ""), resultLabel(feat)));
      mini.append(el("span", "mini-game", feat.game));
      mini.append(el("span", "mini-sub", featRest(feat) + "   " + dotDate(feat.date)));
      /* phones hide the bottom detail bar, so the mini bar carries its Open button */
      var miniOpen = el("button", "mini-open");
      miniOpen.type = "button";
      miniOpen.setAttribute("aria-haspopup", "dialog");
      miniOpen.setAttribute("aria-label", "Open feat: " + feat.game);
      miniOpen.append(el("span", "tri"));
      miniOpen.append(document.createTextNode("Open"));
      miniOpen.addEventListener("click", function (event) {
        event.stopPropagation();
        var node = document.getElementById("feat-" + feat.id);
        openWithCase(feat, node || miniOpen, miniOpen);
      });
      mini.append(miniOpen);
      updateMini();
    }
  }

  /* ---------- Click sequence: compress, spring back, case opens, feat view ---------- */
  var busy = false;
  var caseFx = null;
  var lastSlot = null;

  function placeCase(slot) {
    var r = slot.getBoundingClientRect();
    var old = caseFx.querySelector(".case-disc");
    if (old) old.remove();
    var inner = slot.querySelector(".slot-inner");
    if (inner) {
      var copy = inner.cloneNode(true);
      copy.classList.add("case-disc");
      copy.style.transform = "none";
      copy.style.filter = "none";
      caseFx.insertBefore(copy, caseFx.querySelector(".case-lid"));
    }
    var oldFront = caseFx.querySelector(".case-lid-front");
    if (oldFront) oldFront.remove();
    var front = slot.querySelector(".slot-case-front");
    var lid = caseFx.querySelector(".case-lid");
    if (front && lid) {
      var fcopy = front.cloneNode(true);
      fcopy.classList.add("case-lid-front");
      lid.append(fcopy);
      caseFx.classList.add("has-front");
    } else {
      caseFx.classList.remove("has-front");
    }
    caseFx.classList.toggle("is-progress", !!(slot._feat && isInProgress(slot._feat)));
    caseFx.style.left = r.left + "px";
    caseFx.style.top = r.top + "px";
    caseFx.style.width = r.width + "px";
    caseFx.style.height = r.height + "px";
  }

  function wait(ms) {
    return new Promise(function (resolve) { window.setTimeout(resolve, ms); });
  }

  function openWithCase(feat, slot, opener) {
    if (busy) return;
    if (reduced() || !slot || !slot.classList.contains("slot")) {
      openFeat(feat, opener || slot, true);
      return;
    }
    busy = true;
    lastSlot = slot;
    if (slot._resetTilt) slot._resetTilt();
    slot.classList.remove("is-press");
    void slot.offsetWidth;
    slot.classList.add("is-press");
    wait(300).then(function () {
      slot.classList.remove("is-press");
      placeCase(slot);
      caseFx.classList.remove("is-close");
      caseFx.classList.add("is-on");
      slot.classList.add("is-opening");
      return wait(20);
    }).then(function () {
      caseFx.classList.add("is-open");
      return wait(380);
    }).then(function () {
      openFeat(feat, opener || slot, false);
      caseFx.classList.remove("is-on", "is-open");
      busy = false;
    });
  }

  function closeCaseBack() {
    var slot = lastSlot;
    if (!slot || !document.contains(slot)) return Promise.resolve();
    slot.classList.remove("is-opening");
    if (reduced()) return Promise.resolve();
    placeCase(slot);
    caseFx.classList.remove("is-open");
    caseFx.classList.add("is-on", "is-close");
    return wait(260).then(function () {
      caseFx.classList.remove("is-on", "is-close");
    });
  }

  /* On phones the bottom .detail bar is hidden, so the mini bar is the one feat banner
     and stays shown whenever a feat is selected. Tapping the bar opens that feat. */
  var phoneQuery = window.matchMedia("(max-width: 859px)");
  var updateMini = function () {};
  var miniObservers = [];
  var phoneQueryBound = false;

  function disconnectMiniObservers() {
    miniObservers.forEach(function (obs) { obs.disconnect(); });
    miniObservers = [];
  }

  function setupMiniDetail() {
    disconnectMiniObservers();
    var mini = document.getElementById("hall-detail-mini");
    if (mini) {
      mini.addEventListener("click", function () {
        if (!phoneQuery.matches || busy || !state.selected) return;
        var feat = state.selected;
        var node = document.getElementById("feat-" + feat.id);
        openWithCase(feat, node || mini, mini.querySelector(".mini-open") || mini);
      });
      if (!phoneQueryBound && phoneQuery.addEventListener) {
        phoneQueryBound = true;
        phoneQuery.addEventListener("change", function () { updateMini(); });
      }
    }
    if (!mini || !("IntersectionObserver" in window)) return;
    var detailVisible = true, gridVisible = false;
    updateMini = function () {
      mini.hidden = phoneQuery.matches ? !state.selected : (detailVisible || !gridVisible || !state.selected);
    };
    updateMini();
    var obsDetail = new IntersectionObserver(function (entries) {
      detailVisible = entries[0].isIntersecting;
      updateMini();
    });
    obsDetail.observe(detail);
    var obsGrid = new IntersectionObserver(function (entries) {
      gridVisible = entries[0].isIntersecting;
      updateMini();
    }, { rootMargin: "-120px 0px 0px 0px" });
    obsGrid.observe(gridMount);
    miniObservers.push(obsDetail, obsGrid);
  }

  /* ---------- Feat view ---------- */
  var featDialog, featBody, featOpener, closing = false;

  function fact(list, label, value, dateAttr) {
    var pair = el("div");
    pair.append(el("dt", null, label));
    var dd = el("dd");
    if (dateAttr) {
      var t = document.createElement("time");
      t.dateTime = dateAttr;
      t.textContent = value;
      dd.append(t);
    } else {
      dd.textContent = value;
    }
    pair.append(dd);
    list.append(pair);
  }

  function openFeat(feat, opener, instant) {
    featOpener = opener || null;
    if (opener && opener.classList && opener.classList.contains("slot")) lastSlot = opener;
    featBody.replaceChildren();

    var layout = el("div", "fv-layout");
    var side = el("div", "fv-side");
    var holder = el("div", "fv-disc");
    holder.append(discNode(feat, true));
    if (isInProgress(feat)) {
      holder.classList.add("is-in-progress");
      /* rise the water to its level right after the modal is on screen */
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          window.setTimeout(function () { holder.classList.add("is-filled"); }, 60);
        });
      });
    }
    side.append(holder);
    side.append(el("p", "fv-case-label", "Entry #" + feat.id));
    layout.append(side);

    var main = el("div", "fv-main");
    var chips = el("div", "fv-chips");
    if (isInProgress(feat)) chips.append(el("span", "fv-chip fv-chip-progress", "In Progress"));
    else chips.append(el("span", "fv-chip fv-chip-verified", "Verified"));
    chips.append(el("span", "fv-chip", feat.platform));
    if (Array.isArray(feat.tags)) {
      feat.tags.forEach(function (tag) {
        if (filled(tag)) chips.append(el("span", "fv-chip fv-chip-tag", tag.trim()));
      });
    }
    main.append(chips);

    var title = el("h3", "fv-title", feat.game);
    title.id = "feat-view-title";
    main.append(title);

    var result = el("div", "fv-result");
    var prog = isInProgress(feat);
    result.append(el("p", "lbl", prog ? "Status" : "Feat"));
    if (prog) {
      result.classList.add("is-progress");
      result.append(el("p", "fv-feat fv-feat-progress", "In Progress \u00b7 " + progressText(feat)));
      var meter = el("div", "fv-meter");
      meter.setAttribute("role", "progressbar");
      meter.setAttribute("aria-valuemin", "0");
      meter.setAttribute("aria-valuemax", "100");
      meter.setAttribute("aria-valuenow", String(progressOf(feat)));
      meter.setAttribute("aria-label", feat.game + " progress");
      var fill = el("span", "fv-meter-fill");
      fill.style.width = progressOf(feat) + "%";
      meter.append(fill);
      result.append(meter);
      result.append(el("p", "fv-goal", feat.feat));
    } else {
      result.append(el("p", "fv-feat" + (featKind(feat) === "full" || featKind(feat) === "rank" ? " is-gold" : ""), feat.feat));
    }
    main.append(result);
    if (filled(feat.details)) main.append(el("p", "fv-details", feat.details.trim()));

    var facts = el("dl", "facts fv-facts");
    fact(facts, prog ? "Logged" : "Date", formatWhen(feat.date, feat.time), feat.date);
    fact(facts, "Platform", feat.platform);
    fact(facts, "Stats", feat.stats);
    if (filled(feat.verifiedOn) && /^\d{4}-\d{2}-\d{2}$/.test(feat.verifiedOn)) {
      fact(facts, "Verified on", formatDate(feat.verifiedOn), feat.verifiedOn);
    }
    if (filled(feat.proofType)) fact(facts, "Proof type", feat.proofType.trim());
    fact(facts, "Entry", "#" + feat.id);
    main.append(facts);

    var proofs = el("section", "fv-proofs");
    var hasProofs = Array.isArray(feat.proofs) && feat.proofs.length > 0;
    if (hasProofs) {

    proofs.setAttribute("aria-label", "Proof");
    proofs.append(el("p", "lbl", "Proof (" + feat.proofs.length + ")"));
    var stack = el("ol", "fv-proof-stack");
    feat.proofs.forEach(function (proof) {
      var li = el("li", "fv-proof-item");
      var img = document.createElement("img");
      img.src = proof.src;
      img.alt = proof.alt.trim();
      img.loading = "lazy";
      img.decoding = "async";
      if (typeof proof.width === "number") img.width = proof.width;
      if (typeof proof.height === "number") img.height = proof.height;
      li.append(img);
      stack.append(li);
    });
    proofs.append(stack);

    }
    layout.append(main);
    featBody.append(layout);
    if (hasProofs) featBody.append(proofs);

    featDialog.classList.toggle("is-arriving", !instant && !reduced());
    if (typeof featDialog.showModal === "function") featDialog.showModal();
    else featDialog.setAttribute("open", "");
    featDialog.scrollTop = 0;
    var body = featBody;
    if (body) body.scrollTop = 0;
    if (history.replaceState) history.replaceState(null, "", "#feat-" + feat.id);
  }

  function closeFeat() {
    if (closing) return;
    if (typeof featDialog.close === "function") featDialog.close();
    else featDialog.removeAttribute("open");
  }

  function setupFeatDialog() {
    featDialog = document.getElementById("feat-view");
    featBody = document.getElementById("feat-view-body");
    document.getElementById("feat-view-close").addEventListener("click", closeFeat);
    /* Escape: play the short reverse, then close. */
    featDialog.addEventListener("cancel", function (event) {
      if (reduced() || closing) return;
      event.preventDefault();
      animateClose();
    });
    /* Keyboard scrolling of the feat window (the body scrolls, not the dialog). */
    featDialog.addEventListener("keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      var t = event.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      var page = Math.max(40, featBody.clientHeight - 48);
      var delta = 0;
      if (event.key === "ArrowDown") delta = 60;
      else if (event.key === "ArrowUp") delta = -60;
      else if (event.key === "PageDown") delta = page;
      else if (event.key === "PageUp") delta = -page;
      else if (event.key === " " || event.key === "Spacebar") {
        if (t && (t.tagName === "BUTTON" || t.tagName === "A")) return;
        delta = event.shiftKey ? -page : page;
      } else if (event.key === "Home") { event.preventDefault(); featBody.scrollTop = 0; return; }
      else if (event.key === "End") { event.preventDefault(); featBody.scrollTop = featBody.scrollHeight; return; }
      else return;
      event.preventDefault();
      featBody.scrollTop += delta;
    });
    featDialog.addEventListener("close", function () {
      if (history.replaceState && /^#feat-/.test(location.hash)) {
        history.replaceState(null, "", location.pathname + location.search + "#hall");
      }
      var slot = lastSlot;
      if (slot && document.contains(slot)) slot.classList.remove("is-opening");
      var target = featOpener && document.contains(featOpener) ? featOpener : slot;
      if (target && document.contains(target)) target.focus({ preventScroll: true });
      closeCaseBack();
      closing = false;
    });
  }

  function animateClose() {
    if (closing) return;
    closing = true;
    featDialog.classList.add("is-leaving");
    wait(140).then(function () {
      featDialog.classList.remove("is-leaving", "is-arriving");
      if (typeof featDialog.close === "function") featDialog.close();
      else featDialog.removeAttribute("open");
    });
  }

  /* The close button also gets the reverse animation. */
  function hookCloseButton() {
    var btn = document.getElementById("feat-view-close");
    var clone = btn.cloneNode(true);
    btn.parentNode.replaceChild(clone, btn);
    clone.addEventListener("click", function () {
      if (reduced()) closeFeat();
      else animateClose();
    });
    featDialog.addEventListener("click", function (event) {
      if (event.target === featDialog && !reduced()) animateClose();
    });
  }

  /* ---------- Search ---------- */
  function setupSort() {
    var sel = document.getElementById("hall-sort");
    if (!sel) return;
    sel.value = state.sort;
    sel.addEventListener("change", function () {
      state.sort = sel.value === "newest" || sel.value === "oldest" ? sel.value : "az";
      state.page = 0;
      renderGrid();
    });
  }

  function setupSearch() {
    searchWrap = document.getElementById("hall-search");
    searchInput = document.getElementById("hall-search-input");
    if (!searchWrap || !searchInput) return;
    if (state.feats.length < SEARCH_THRESHOLD) {
      searchWrap.hidden = true;
      return;
    }
    searchWrap.hidden = false;
    var timer = 0;
    searchInput.addEventListener("input", function () {
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        state.query = searchInput.value;
        state.page = 0;
        renderGrid();
      }, 80);
    });
    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && searchInput.value) {
        event.preventDefault();
        searchInput.value = "";
        state.query = "";
        renderGrid();
      } else if (event.key === "ArrowDown" || event.key === "Enter") {
        event.preventDefault();
        focusFirst();
      }
    });
  }

  /* ---------- Init ---------- */
  function init() {
    var mount = document.getElementById("hall-grid");
    countNode = document.getElementById("feat-count");
    bar = document.getElementById("hall-letters");
    detail = document.getElementById("hall-detail");
    caseFx = document.getElementById("case-fx");
    setupFeatDialog();
    hookCloseButton();
    if (!mount || !bar || !detail) return;
    gridMount = mount;

    var data = window.BLANK_HALL;
    if (!data || !Array.isArray(data.feats)) {
      mount.replaceChildren(el("p", "empty", "The Hall of Feats could not be loaded."));
      return;
    }

    var seen = Object.create(null);
    data.feats.forEach(function (feat) {
      if (!(isVerified(feat) || isListedProgress(feat)) || seen[feat.id]) {
        if (window.console && console.warn) {
          console.warn("Skipping unverified or incomplete Hall of Feats entry", feat && feat.id ? feat.id : "");
        }
        return;
      }
      seen[feat.id] = true;
      state.feats.push(feat);
    });
    state.feats.sort(byTitle);

    if (countNode) {
      var doing = state.feats.filter(isInProgress).length;
      var games = state.feats.length - doing;
      countNode.textContent = (games === 0
        ? "0 verified feats"
        : games + (games === 1 ? " verified game" : " verified games")) +
        (doing ? " \u00b7 " + doing + " in progress" : "") + ".";
    }

    loadPoses(function () {
      renderFilters();
      setupSearch();
      setupSort();
      setupMiniDetail();
      renderGrid();

      var match = /^#feat-([A-Za-z0-9_-]+)$/.exec(location.hash);
      if (match) {
        var target = state.feats.filter(function (f) { return f.id === match[1]; })[0];
        if (target) {
          var node = document.getElementById("feat-" + target.id);
          if (node) select(target, node, true);
          openFeat(target, node, true);
        }
      }
    });

    if (!window.__blankHallWindowListeners) {
      window.__blankHallWindowListeners = true;
      var resizeTimer = 0;
      var lastCols = 0;
      window.addEventListener("resize", function () {
        if (!document.getElementById("hall-grid")) return;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(function () {
          var c = columns();
          if (c !== lastCols) {
            lastCols = c;
            var sel = state.selected;
            renderGrid();
            if (sel) state.selected = sel;
          }
        }, 120);
      });

      window.addEventListener("hashchange", function () {
        if (!document.getElementById("hall-grid") || !featDialog) return;
        var m = /^#feat-([A-Za-z0-9_-]+)$/.exec(location.hash);
        if (!m || featDialog.open) return;
        var t = state.feats.filter(function (f) { return f.id === m[1]; })[0];
        if (t) openFeat(t, document.getElementById("feat-" + t.id), true);
      });
    }
  }

  var mountedGrid = null;

  function mountHall() {
    var mount = document.getElementById("hall-grid");
    if (!mount || mountedGrid === mount) return;
    mountedGrid = mount;
    stopIdle();
    disconnectMiniObservers();
    if (idle.observer) {
      idle.observer.disconnect();
      idle.observer = null;
    }
    idle.canvas = null;
    idle.ctx = null;
    idle.onScreen = true;
    poseStack = null;
    state.feats = [];
    state.selected = null;
    state.query = "";
    state.filter = "ALL";
    state.page = 0;
    busy = false;
    closing = false;
    poses.token += 1;
    poses.current = -1;
    poses.layers = [];
    init();
  }

  function unmountHall() {
    mountedGrid = null;
    stopIdle();
    disconnectMiniObservers();
    if (idle.observer) {
      idle.observer.disconnect();
      idle.observer = null;
    }
    idle.canvas = null;
    idle.ctx = null;
    poseStack = null;
    poses.token += 1;
    poses.current = -1;
    poses.layers = [];
    busy = false;
    closing = false;
  }

  function scrollToHallCentered(smooth) {
    var hall = document.getElementById("hall");
    if (!hall) return;
    var tools = hall.querySelector(".tools");
    var selectEl = hall.querySelector(".select");
    var header = document.querySelector(".site-header");
    var mini = document.getElementById("blank-miniplayer");
    var topBar = header ? header.getBoundingClientRect().height : 56;
    var botBar = mini ? (mini.getBoundingClientRect().height + 16) : 84;
    var availH = Math.max(320, window.innerHeight - topBar - botBar);
    var targetTop;
    if (tools && selectEl && window.innerWidth >= 860) {
      var tr = tools.getBoundingClientRect();
      var sr = selectEl.getBoundingClientRect();
      var blockTop = tr.top + window.scrollY;
      var blockBot = sr.bottom + window.scrollY;
      var blockH = blockBot - blockTop;
      if (blockH <= availH) {
        targetTop = blockTop - topBar - Math.round((availH - blockH) / 2);
      } else {
        targetTop = blockTop - topBar - 12;
      }
    } else {
      targetTop = hall.getBoundingClientRect().top + window.scrollY - topBar - 8;
    }
    window.scrollTo({
      top: Math.max(0, Math.round(targetTop)),
      behavior: smooth && !reduced() ? "smooth" : "auto"
    });
  }

  document.addEventListener("click", function (event) {
    var a = event.target && event.target.closest ? event.target.closest('a[href="#hall"]') : null;
    if (!a || !document.getElementById("hall")) return;
    event.preventDefault();
    if (history.replaceState) history.replaceState(null, "", "#hall");
    scrollToHallCentered(true);
  });

  window.BLANK_HALL_APP = { mount: mountHall, unmount: unmountHall, scrollToHall: scrollToHallCentered };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if (!window.BLANK_RADIO_CORE) mountHall();
    });
  } else if (!window.BLANK_RADIO_CORE) {
    mountHall();
  }
  /* Theme or character switch: reload the current pose and its idle loop in the matching Sei/Sai look. */
  (function () {
    var last = nightSai();
    function refreshCharacterPose() {
      var now = nightSai();
      if (now === last) return;
      last = now;
      if (!document.getElementById("hall-grid") || !poseStack || poses.current < 0) return;
      var cur = poses.current;
      var on = poses.layers.filter(function (l) { return l.classList.contains("is-on"); })[0];
      var url = themedSai(poses.list[cur]);
      stopIdle();
      if (!on) return;
      var token = ++poses.token;
      var im = new Image();
      var done = function () {
        if (token !== poses.token) return;
        on.src = url;
        onPoseShown(cur);
      };
      im.onload = function () { if (im.decode) im.decode().then(done, done); else done(); };
      im.onerror = done;
      im.src = url;
      preloadPoses();
    }
    new MutationObserver(refreshCharacterPose).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-character"]
    });
    window.addEventListener("blank:characterchange", refreshCharacterPose);
  })();
}());
