/* Blank Hall of Feats: Steam Big Picture-style A-Z cover-art library.
   Reads window.BLANK_HALL (data/feats.js), shows verified games only,
   opens a feat view per game, and opens proofs full-size in the lightbox. */
(function () {
  "use strict";

  var REQUIRED = ["id", "game", "feat", "date", "time", "platform", "stats"];
  var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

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

  /* In progress: a game Blank is still working toward. Listed as a greyed-out cover
     with golden water already filled to its completion level. Never counted as verified. */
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
    var p = Number(feat && feat.progress);
    if (!isFinite(p)) p = 0;
    return Math.round(Math.max(0, Math.min(100, p)) * 100) / 100;
  }

  function progressShort(feat) {
    if (typeof feat.progressDone === "number" && typeof feat.progressTotal === "number") {
      return feat.progressDone + " / " + feat.progressTotal;
    }
    return Math.round(progressOf(feat)) + "%";
  }

  function progressText(feat) {
    var pct = Math.round(progressOf(feat)) + "%";
    return filled(feat.progressLabel) ? feat.progressLabel.trim() + " \u00b7 " + pct : pct;
  }

  /* Golden flowing water, already sitting at the completion level (never rises). */
  function waterNode(feat) {
    var water = el("span", "gold-water");
    water.setAttribute("aria-hidden", "true");
    water.style.setProperty("--fill", progressOf(feat) + "%");
    water.append(el("span", "gold-wave gold-wave--back"));
    water.append(el("span", "gold-wave gold-wave--front"));
    water.append(el("span", "gold-water-body"));
    water.append(el("span", "gold-water-caustic"));
    var pct = el("span", "gold-water-pct", Math.round(progressOf(feat)) + "%");
    if (progressOf(feat) < 30) {
      /* Too little water to hold the number: keep the water at its true level
         and show the percentage centered on the cover instead of clipping it. */
      pct.classList.add("is-low");
      var value = el("span", "gold-water-pct-value", pct.textContent);
      pct.replaceChildren(value);
      var group = document.createDocumentFragment();
      group.append(water, pct);
      return group;
    }
    water.append(pct);
    return water;
  }

  function isVerified(feat) {
    if (!feat || typeof feat !== "object") return false;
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

  function formatDate(date) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || "");
    if (!match) return date || "";
    var utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return new Intl.DateTimeFormat("en-US", {
      month: "long", day: "numeric", year: "numeric", timeZone: "UTC"
    }).format(utc);
  }

  function formatWhen(date, time) {
    var text = formatDate(date);
    if (time) text += ", " + time;
    return text;
  }

  function hasCover(feat) {
    return feat.cover && typeof feat.cover === "object" && safeSrc(feat.cover.src);
  }

  /* ---------- Cover art (or a styled title capsule if no cover is set) ---------- */
  function coverNode(feat, className) {
    if (hasCover(feat)) {
      var img = document.createElement("img");
      img.className = className;
      img.src = feat.cover.src;
      img.alt = filled(feat.cover.alt) ? feat.cover.alt.trim() : feat.game + " cover art.";
      img.width = typeof feat.cover.width === "number" ? feat.cover.width : 600;
      img.height = typeof feat.cover.height === "number" ? feat.cover.height : 900;
      img.decoding = "async";
      img.loading = "lazy";
      return img;
    }
    var fallback = el("div", className + " lib-fallback");
    fallback.setAttribute("role", "img");
    fallback.setAttribute("aria-label", feat.game + " (cover art not added yet)");
    fallback.append(el("span", "lib-fallback-mark", "\u300C\u3000\u300D"));
    fallback.append(el("span", "lib-fallback-title", feat.game));
    return fallback;
  }

  /* ---------- Hover: float forward + mouse-tracking 3D tilt + sheen ---------- */
  var reduceMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var finePointer = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
  var MAX_TILT = 9; /* degrees */

  function addTilt(button, art) {
    var frame = 0;
    function reset() {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      button.classList.remove("is-tilting");
      art.style.removeProperty("--rx");
      art.style.removeProperty("--ry");
      art.style.removeProperty("--mx");
      art.style.removeProperty("--my");
    }
    button.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return;
      if (reduceMotion && reduceMotion.matches) return;
      if (finePointer && !finePointer.matches) return;
      var rect = art.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      var y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(function () {
        frame = 0;
        button.classList.add("is-tilting");
        art.style.setProperty("--ry", ((x - 0.5) * 2 * MAX_TILT).toFixed(2) + "deg");
        art.style.setProperty("--rx", ((0.5 - y) * 2 * MAX_TILT).toFixed(2) + "deg");
        art.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        art.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      });
    });
    button.addEventListener("pointerleave", reset);
    button.addEventListener("blur", reset);
    button.addEventListener("click", reset);
  }

  /* ---------- Library ---------- */
  var state = { feats: [], filter: "ALL", letters: {}, sort: "az", member: "ALL" };

  /* Clan member who cleared (or is clearing) the feat. "member" is the field name;
     "clearedBy" is accepted as an alias. Entries without either belong to Blank (shown as the mark). */
  /* Blank's own player name on the Hall: the corner-bracket mark with an ideographic space. */
  var BLANK_MEMBER = "\u300C\u3000\u300D";

  /* Trim only ASCII whitespace and line breaks, never U+3000, so the mark stays intact. */
  function trimAscii(value) {
    return value.replace(/^[ \t\n\r\f\v]+|[ \t\n\r\f\v]+$/g, "");
  }

  function normalizeMember(value) {
    var name = trimAscii(value);
    /* Legacy "Blank" entries are Blank himself: show the mark. */
    return name.toLowerCase() === "blank" ? BLANK_MEMBER : name;
  }

  function isBlankMember(name) {
    return name === BLANK_MEMBER;
  }

  /* Readable name for screen readers and status text. */
  function memberSpoken(name) {
    return isBlankMember(name) ? "Blank" : name;
  }

  function memberOf(feat) {
    if (feat && filled(feat.member)) return normalizeMember(feat.member);
    if (feat && filled(feat.clearedBy)) return normalizeMember(feat.clearedBy);
    return BLANK_MEMBER;
  }

  function memberList() {
    var seen = Object.create(null);
    var names = [];
    state.feats.forEach(function (feat) {
      var m = memberOf(feat);
      var key = m.toLowerCase();
      if (!seen[key]) { seen[key] = true; names.push(m); }
    });
    names.sort(function (a, b) {
      if (isBlankMember(a) && !isBlankMember(b)) return -1;
      if (isBlankMember(b) && !isBlankMember(a)) return 1;
      return a.localeCompare(b, "en", { sensitivity: "base" });
    });
    return names;
  }

  function inMember(feat) {
    return state.member === "ALL" || memberOf(feat).toLowerCase() === state.member.toLowerCase();
  }

  function memberScope() {
    return state.feats.filter(inMember);
  }

  var SORTS = [
    { key: "az", label: "A\u2013Z", name: "A to Z" },
    { key: "newest", label: "Newest", name: "newest first" },
    { key: "oldest", label: "Oldest", name: "oldest first" }
  ];

  /* Chronological key: entry number (#001, #002, ...) is the order entries were added.
     Non-numeric ids fall back to the entry date, then the id text. */
  function entryNumber(feat) {
    var id = String(feat && feat.id || "").trim();
    return /^\d+$/.test(id) ? parseInt(id, 10) : null;
  }

  function byAdded(a, b) {
    var na = entryNumber(a), nb = entryNumber(b);
    if (na !== null && nb !== null && na !== nb) return na - nb;
    var da = typeof a.date === "string" ? a.date : "";
    var db = typeof b.date === "string" ? b.date : "";
    if (da !== db) return da < db ? -1 : 1;
    return String(a.id).localeCompare(String(b.id), "en", { numeric: true });
  }

  function sortedList(list) {
    var out = list.slice();
    if (state.sort === "newest") out.sort(function (a, b) { return -byAdded(a, b) || byTitle(a, b); });
    else if (state.sort === "oldest") out.sort(function (a, b) { return byAdded(a, b) || byTitle(a, b); });
    else out.sort(byTitle);
    return out;
  }

  function sortName() {
    for (var i = 0; i < SORTS.length; i += 1) if (SORTS[i].key === state.sort) return SORTS[i].name;
    return "A to Z";
  }

  function renderSort(bar) {
    bar.replaceChildren();
    bar.append(el("span", "lib-sort-label", "Sort"));
    var group = el("span", "lib-sort-options");
    SORTS.forEach(function (opt) {
      var button = el("button", "lib-sort-btn", opt.label);
      button.type = "button";
      button.dataset.sort = opt.key;
      var selected = state.sort === opt.key;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
      button.setAttribute("aria-label", "Sort " + opt.name);
      if (selected) button.classList.add("is-selected");
      button.addEventListener("click", function () {
        if (state.sort === opt.key) return;
        state.sort = opt.key;
        renderSort(bar);
        renderGrid();
        var again = bar.querySelector('[data-sort="' + opt.key + '"]');
        if (again) again.focus({ preventScroll: true });
      });
      group.append(button);
    });
    bar.append(group);
  }

  function renderMembers(bar) {
    bar.replaceChildren();
    bar.append(el("span", "lib-sort-label", "Member"));
    var group = el("span", "lib-sort-options lib-member-options");
    var options = [{ key: "ALL", label: "All Members" }].concat(memberList().map(function (name) {
      return { key: name, label: name };
    }));
    options.forEach(function (opt) {
      var button = el("button", "lib-sort-btn", opt.label);
      if (isBlankMember(opt.key)) {
        button.classList.add("is-blank-mark");
        button.lang = "ja";
        button.setAttribute("translate", "no");
      }
      button.type = "button";
      button.dataset.member = opt.key;
      var selected = state.member.toLowerCase() === opt.key.toLowerCase();
      button.setAttribute("aria-pressed", selected ? "true" : "false");
      button.setAttribute("aria-label", opt.key === "ALL" ? "Show all clan members" : "Show feats by " + memberSpoken(opt.label));
      if (selected) button.classList.add("is-selected");
      button.addEventListener("click", function () {
        if (state.member === opt.key) return;
        state.member = opt.key;
        /* If the chosen letter has no games for this member, fall back to All. */
        if (state.filter !== "ALL" && !memberScope().some(function (f) { return letterOf(f.game) === state.filter; })) {
          state.filter = "ALL";
        }
        renderMembers(bar);
        var letters = document.getElementById("hall-letters");
        if (letters) renderFilters(letters);
        renderGrid();
        var again = bar.querySelector('[data-member="' + opt.key.replace(/"/g, "") + '"]');
        if (again) again.focus({ preventScroll: true });
      });
      group.append(button);
    });
    bar.append(group);
  }

  function renderFilters(bar) {
    bar.replaceChildren();
    var counts = {};
    var scope = memberScope();
    scope.forEach(function (feat) {
      var l = letterOf(feat.game);
      counts[l] = (counts[l] || 0) + 1;
    });
    var keys = ["ALL"].concat(counts["#"] ? ["#"] : [], LETTERS);
    keys.forEach(function (key) {
      var active = key === "ALL" ? scope.length > 0 : !!counts[key];
      var button = el("button", "lib-letter", key === "ALL" ? "All" : key);
      button.type = "button";
      button.dataset.letter = key;
      var selected = state.filter === key;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
      if (selected) button.classList.add("is-selected");
      if (!active) {
        button.disabled = true;
        button.setAttribute("aria-label", (key === "ALL" ? "All games" : "Games starting with " + key) + ": none yet");
      } else {
        var n = key === "ALL" ? scope.length : counts[key];
        button.setAttribute("aria-label", (key === "ALL" ? "All games" : "Games starting with " + key) + ": " + n);
        button.addEventListener("click", function () {
          state.filter = key;
          renderFilters(bar);
          renderGrid();
          var again = bar.querySelector('[data-letter="' + key + '"]');
          if (again) again.focus({ preventScroll: true });
        });
      }
      bar.append(button);
    });
  }

  function tile(feat) {
    var button = el("button", "lib-tile");
    button.type = "button";
    button.id = "feat-" + feat.id;
    button.setAttribute("aria-haspopup", "dialog");
    var prog = isInProgress(feat);
    button.setAttribute("aria-label", prog
      ? memberSpoken(memberOf(feat)) + ". " + feat.game + ". In progress, " + progressText(feat) + ". Open details."
      : memberSpoken(memberOf(feat)) + ". " + feat.game + ". " + feat.feat + ". Verified. Open feat.");
    if (prog) button.classList.add("is-in-progress");
    var who = el("span", "lib-member-name", memberOf(feat));
    if (isBlankMember(memberOf(feat))) {
      who.classList.add("is-blank-mark");
      who.lang = "ja";
      who.setAttribute("translate", "no");
    }
    button.append(who);
    var art = el("span", "lib-art");
    art.append(coverNode(feat, "lib-cover"));
    if (prog) {
      art.append(waterNode(feat));
      art.append(el("span", "lib-badge lib-badge-progress", progressShort(feat)));
    } else {
      art.append(el("span", "lib-badge", "Verified"));
    }
    button.append(art);
    var meta = el("span", "lib-meta");
    meta.append(el("span", "lib-title", feat.game));
    var sub = el("span", "lib-feat", prog ? "In progress \u00b7 " + (filled(feat.progressLabel) ? feat.progressLabel.trim() : Math.round(progressOf(feat)) + "%") : feat.feat);
    if (prog && filled(feat.progressLabel)) {
      sub.replaceChildren(el("span", "lib-feat-status", "In progress"), el("span", "lib-feat-sep", " \u00b7 "), el("span", "lib-feat-count", feat.progressLabel.trim()));
    }
    meta.append(sub);
    art.append(el("span", "lib-sheen"));
    button.append(meta);
    button.addEventListener("click", function () { openFeat(feat, button); });
    addTilt(button, art);
    return button;
  }

  function ghost(i) {
    var g = el("div", "lib-tile lib-ghost");
    g.setAttribute("aria-hidden", "true");
    var art = el("span", "lib-art");
    art.append(el("span", "lib-ghost-mark", "\u300C\u3000\u300D"));
    g.append(art);
    g.style.setProperty("--i", String(i));
    return g;
  }

  var grid;

  function renderGrid() {
    grid.replaceChildren();
    if (!state.feats.length) {
      var empty = el("div", "lib-empty");
      var shelf = el("div", "lib-shelf lib-shelf-ghost");
      for (var i = 0; i < 6; i += 1) shelf.append(ghost(i));
      empty.append(shelf);
      empty.append(el("p", "lib-empty-title", "The shelves are waiting."));
      empty.append(el("p", "lib-empty-text", "First verified feats incoming. Proof is required before any title enters the Hall."));
      grid.append(empty);
      return;
    }
    var list = sortedList(memberScope().filter(function (feat) {
      return state.filter === "ALL" || letterOf(feat.game) === state.filter;
    }));
    if (!list.length) {
      grid.append(el("p", "lib-empty-text", "No games for this filter yet."));
      return;
    }
    var shelf2 = el("div", "lib-shelf");
    list.forEach(function (feat) { shelf2.append(tile(feat)); });
    grid.append(shelf2);
    var status = el("p", "vh");
    status.setAttribute("aria-live", "polite");
    status.textContent = list.length + (list.length === 1 ? " game" : " games") +
      (state.filter === "ALL" ? "" : " under " + state.filter) +
      (state.member === "ALL" ? "" : " by " + memberSpoken(state.member)) + ", " + sortName() + ".";
    grid.append(status);
  }

  /* ---------- Feat view ---------- */
  var featDialog, featBody, featOpener;

  function fact(list, label, value, dateAttr) {
    var pair = el("div");
    pair.append(el("dt", null, label));
    var dd = el("dd");
    if (dateAttr) {
      var t = document.createElement("time");
      t.dateTime = dateAttr;
      var split = String(value).match(/^(.*\d{4},) (.+)$/);
      if (split) {
        t.append(el("span", "fv-date-part", split[1]), document.createTextNode(" "), el("span", "fv-date-part", split[2]));
      } else {
        t.textContent = value;
      }
      dd.append(t);
    } else {
      /* Keep numbers attached to their units and trophy types. */
      var text = String(value);
      var pattern = /\d+(?:\s*\/\s*\d+)?%?(?:[  ]+(?:trophies|trophy|achievements|achievement|hours|platinum|gold|silver|bronze)\b)?/gi;
      var last = 0;
      text.replace(pattern, function (match, offset) {
        dd.append(document.createTextNode(text.slice(last, offset)));
        dd.append(el("span", "fv-nowrap", match));
        last = offset + match.length;
        return match;
      });
      dd.append(document.createTextNode(text.slice(last)));
    }
    pair.append(dd);
    list.append(pair);
  }

  var TROPHY_ORDER = ["platinum", "gold", "silver", "bronze"];

  function trophyList(feat) {
    if (!Array.isArray(feat.trophies)) return null;
    var rows = feat.trophies.filter(function (t) {
      return t && filled(t.type) && typeof t.earned === "number" && isFinite(t.earned) &&
        typeof t.total === "number" && isFinite(t.total);
    });
    if (!rows.length) return null;
    var rank = function (t) {
      var i = TROPHY_ORDER.indexOf(t.type.trim().toLowerCase());
      return i < 0 ? TROPHY_ORDER.length : i;
    };
    rows = rows.slice().sort(function (a, b) { return rank(a) - rank(b); });

    var achievements = rows.every(function (t) { return /achievement/i.test(t.type); });
    var section = el("section", "fv-trophies");
    var heading = achievements ? "Achievements" : "Trophies";
    section.setAttribute("aria-label", heading);
    var head = el("div", "fv-trophies-head");
    head.append(el("p", "lbl", heading), el("p", "lbl", "Unlocked"));
    section.append(head);

    var list = el("ul", "fv-trophy-list");
    var earned = 0, total = 0;
    function row(name, count, tier) {
      var li = el("li", "fv-trophy-row fv-trophy--" + tier);
      var left = el("span", "fv-trophy-name");
      if (tier !== "total") {
        var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.setAttribute("class", "fv-trophy-icon");
        icon.setAttribute("aria-hidden", "true");
        var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", tier === "achievement"
          ? "M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"
          : "M7 3h10v3h4v3c0 3.3-2.2 5.6-5.4 6.2A5.5 5.5 0 0 1 13 17.8V20h4v2H7v-2h4v-2.2a5.5 5.5 0 0 1-2.6-2.6C5.2 14.6 3 12.3 3 9V6h4V3zm0 5H5v1c0 1.8.9 3.2 2.3 3.9A9 9 0 0 1 7 11V8zm10 0v3c0 .7-.1 1.3-.3 1.9C18.1 12.2 19 10.8 19 9V8h-2z");
        icon.append(path);
        left.append(icon);
      }
      left.append(el("span", null, name));
      var leader = el("span", "fv-trophy-leader");
      leader.setAttribute("aria-hidden", "true");
      var value = el("span", "fv-trophy-count", count);
      li.append(left, leader, value);
      return li;
    }
    rows.forEach(function (t) {
      var key = t.type.trim().toLowerCase();
      var tier = TROPHY_ORDER.indexOf(key) >= 0 ? key : "achievement";
      earned += t.earned;
      total += t.total;
      list.append(row(t.type.trim(), t.earned + " / " + t.total, tier));
    });
    if (rows.length > 1) list.append(row("Total", earned + " / " + total, "total"));
    section.append(list);
    return section;
  }

  function openFeat(feat, opener) {
    featOpener = opener || null;
    featBody.replaceChildren();
    var memberHead = document.getElementById("feat-view-member");
    if (memberHead) {
      memberHead.textContent = memberOf(feat);
      memberHead.classList.toggle("is-blank-mark", isBlankMember(memberOf(feat)));
      if (isBlankMember(memberOf(feat))) {
        memberHead.lang = "ja";
        memberHead.setAttribute("translate", "no");
        memberHead.setAttribute("aria-label", "Blank");
      } else {
        memberHead.removeAttribute("lang");
        memberHead.removeAttribute("translate");
        memberHead.removeAttribute("aria-label");
      }
    }

    var prog = isInProgress(feat);
    var layout = el("div", "fv-layout");
    var side = el("div", "fv-side");
    if (prog) {
      var holder = el("div", "fv-cover-wrap is-in-progress");
      holder.append(coverNode(feat, "fv-cover"));
      holder.append(waterNode(feat));
      holder.append(el("span", "lib-badge lib-badge-progress", progressShort(feat)));
      side.append(holder);
    } else {
      side.append(coverNode(feat, "fv-cover"));
    }
    layout.append(side);

    var main = el("div", "fv-main");
    var chips = el("div", "fv-chips");
    if (prog) chips.append(el("span", "fv-chip fv-chip-progress", "In Progress"));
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

    main.append(el("p", "lbl", prog ? "Goal" : "Feat"));
    main.append(el("p", "fv-feat", feat.feat));
    if (filled(feat.details)) main.append(el("p", "fv-details", feat.details.trim()));

    var trophies = trophyList(feat);
    if (trophies) main.append(trophies);
    var showStats = !(trophies && feat.statsInTrophyList === true);
    var facts = el("dl", "facts fv-facts");
    if (prog) {
      fact(facts, "Progress", progressText(feat));
      fact(facts, "Platform", feat.platform);
      if (showStats) fact(facts, "Stats", feat.stats);
    } else {
      fact(facts, "Date", formatWhen(feat.date, feat.time), feat.date);
      fact(facts, "Platform", feat.platform);
      if (showStats) fact(facts, "Stats", feat.stats);
    }
    if (filled(feat.verifiedOn) && /^\d{4}-\d{2}-\d{2}$/.test(feat.verifiedOn)) {
      fact(facts, "Verified on", formatDate(feat.verifiedOn), feat.verifiedOn);
    }
    if (filled(feat.proofType)) fact(facts, "Proof type", feat.proofType.trim());
    fact(facts, "Entry", "#" + feat.id);
    main.append(facts);

    /* Proofs: every proof image stacked full-width, one after another, so the
       whole set is read by scrolling straight down. Clicking one still opens it full size. */
    var proofList = Array.isArray(feat.proofs) ? feat.proofs : [];
    if (proofList.length) {
      var proofs = el("div", "fv-proofs");
      proofs.append(el("p", "lbl", "Proof (" + proofList.length + ")"));
      var strip = el("div", "fv-proof-stack");
      proofList.forEach(function (proof, index) {
        var fig = el("figure", "fv-proof-item");
        var b = el("button", "proof fv-proof");
        b.type = "button";
        b.setAttribute("aria-haspopup", "dialog");
        b.setAttribute("aria-label", "Open proof " + (index + 1) + " of " + proofList.length + " full size");
        var img = document.createElement("img");
        img.src = proof.src;
        img.alt = proof.alt.trim();
        img.loading = index === 0 ? "eager" : "lazy";
        img.decoding = "async";
        if (typeof proof.width === "number") img.width = proof.width;
        if (typeof proof.height === "number") img.height = proof.height;
        b.append(img);
        fig.append(b);
        fig.append(el("figcaption", "fv-proof-caption", "Proof " + (index + 1) + " of " + proofList.length));
        b.addEventListener("click", function () { openLightbox(feat, index); });
        strip.append(fig);
      });
      proofs.append(strip);
      main.append(proofs);
    }

    layout.append(main);
    featBody.append(layout);

    if (typeof featDialog.showModal === "function") featDialog.showModal();
    else featDialog.setAttribute("open", "");
    featDialog.scrollTop = 0;
    if (history.replaceState) history.replaceState(null, "", "#feat-" + feat.id);
  }

  function closeFeat() {
    if (typeof featDialog.close === "function") featDialog.close();
    else featDialog.removeAttribute("open");
  }

  function setupFeatDialog() {
    featDialog = document.getElementById("feat-view");
    featBody = document.getElementById("feat-view-body");
    document.getElementById("feat-view-close").addEventListener("click", closeFeat);
    featDialog.addEventListener("click", function (event) {
      if (event.target === featDialog) closeFeat();
    });
    featDialog.addEventListener("close", function () {
      if (history.replaceState && /^#feat-/.test(location.hash)) {
        history.replaceState(null, "", location.pathname + location.search + "#hall");
      }
      if (featOpener && document.contains(featOpener)) featOpener.focus({ preventScroll: true });
    });
  }

  /* ---------- Proof lightbox (unchanged behavior) ---------- */
  var dialog, img, scrollBox, zoomButton, prevButton, nextButton;
  var titleNode, subNode, captionNode, countNode;
  var current = { proofs: [], index: 0, game: "", feat: "" };
  var fitted = true;

  function setFitted(next) {
    fitted = next;
    img.classList.toggle("is-actual", !fitted);
    zoomButton.textContent = fitted ? "Actual size" : "Fit screen";
    zoomButton.setAttribute("aria-pressed", fitted ? "false" : "true");
    scrollBox.scrollTop = 0;
    scrollBox.scrollLeft = 0;
  }

  function showSlide() {
    var proof = current.proofs[current.index];
    var total = current.proofs.length;
    var position = current.index + 1;
    img.src = proof.src;
    img.alt = proof.alt.trim();
    titleNode.textContent = current.game;
    subNode.textContent = current.feat;
    countNode.textContent = position + " of " + total;
    captionNode.textContent = current.game + ". " + current.feat + ". Proof " + position + " of " + total + ".";
    var single = total < 2;
    prevButton.hidden = single;
    nextButton.hidden = single;
    setFitted(true);
  }

  function step(delta) {
    var total = current.proofs.length;
    if (total < 2) return;
    current.index = (current.index + delta + total) % total;
    showSlide();
  }

  function openLightbox(feat, index) {
    current.proofs = feat.proofs;
    current.index = index;
    current.game = feat.game;
    current.feat = feat.feat;
    showSlide();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else window.open(feat.proofs[index].src, "_blank", "noopener");
  }

  function setupLightbox() {
    dialog = document.getElementById("lightbox");
    img = document.getElementById("lightbox-img");
    scrollBox = document.getElementById("lightbox-scroll");
    zoomButton = document.getElementById("lightbox-zoom");
    prevButton = document.getElementById("lightbox-prev");
    nextButton = document.getElementById("lightbox-next");
    titleNode = document.getElementById("lightbox-title");
    subNode = document.getElementById("lightbox-sub");
    captionNode = document.getElementById("lightbox-caption");
    countNode = document.getElementById("lightbox-count");

    prevButton.addEventListener("click", function () { step(-1); });
    nextButton.addEventListener("click", function () { step(1); });
    zoomButton.addEventListener("click", function () { setFitted(!fitted); });
    document.getElementById("lightbox-close").addEventListener("click", function () { dialog.close(); });
    img.addEventListener("click", function () { setFitted(!fitted); });
    img.addEventListener("load", function () {
      if (img.naturalWidth) img.style.setProperty("--actual", img.naturalWidth + "px");
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
    });
  }

  /* ---------- Init ---------- */
  function init() {
    var mount = document.getElementById("hall-list");
    var count = document.getElementById("feat-count");
    var bar = document.getElementById("hall-letters");
    setupLightbox();
    setupFeatDialog();
    if (!mount || !bar) return;
    grid = mount;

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

    if (count) {
      var games = state.feats.filter(function (f) { return !isInProgress(f); }).length;
      var doing = state.feats.length - games;
      count.textContent = games === 0
        ? "0 verified feats."
        : games + (games === 1 ? " verified game." : " verified games.");
      if (doing) count.textContent += " " + doing + " in progress.";
    }

    var sortBar = document.getElementById("hall-sort");
    if (sortBar) renderSort(sortBar);
    var memberBar = document.getElementById("hall-member");
    if (memberBar) renderMembers(memberBar);
    renderFilters(bar);
    renderGrid();

    var match = /^#feat-([A-Za-z0-9_-]+)$/.exec(location.hash);
    if (match) {
      var target = state.feats.filter(function (f) { return f.id === match[1]; })[0];
      if (target) openFeat(target, document.getElementById("feat-" + target.id));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
