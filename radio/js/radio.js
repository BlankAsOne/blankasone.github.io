/* Blank Radio full page controller + multi-move beat-locked canvas dance engine for Sei (chill/angelic) & Sai (fiery/energetic).
   v5: Sai groove + widegroove (arms moving with hips and steps) replace shuffle + step-touch.
   v4: each twin has 3 distinct full-body dance moves + a calm paused idle. The track's stored danceStyle picks the
   lead move; on 8-folded-beat phrase boundaries the dancer rotates to the next move with a short crossfade. */
(function () {
  "use strict";

  var CHAR_KEY = "blank-character";
  var SHEET_VER = "20261223-5";
  var FRAME_W = 300;
  var FRAME_H = 400;
  var SHEET_COLS = 10;
  var BASE_URL = "/radio/img/dance/";
  var PHRASE_BEATS = 8;
  var BLEND_MS = 340;

  var unsub = null;
  var rafId = 0;
  var mounted = false;
  var themeObserver = null;
  var onCharEvent = null;
  var onStorageEvent = null;

  // Move sheets: frames packed at native 24fps (idle at 12fps); dur = natural loop length in seconds.
  var MOVES = {
    sei: {
      step:   { frames: 69,  dur: 69 / 24 },
      sway:   { frames: 84,  dur: 84 / 24 },
      bounce: { frames: 79,  dur: 79 / 24 },
      idle:   { frames: 74,  dur: 148 / 24 }
    },
    sai: {
      groove:     { frames: 45,  dur: 45 / 24 },
      widegroove: { frames: 59,  dur: 59 / 24 },
      bounce:    { frames: 106, dur: 106 / 24 },
      idle:      { frames: 41,  dur: 81 / 24 }
    }
  };

  // danceStyle -> rotation order (first entry = lead move for that style)
  var STYLE_ORDER = {
    sei: {
      groove: ["step", "bounce", "sway"],
      bounce: ["bounce", "step", "sway"],
      hype:   ["bounce", "step", "sway"],
      sway:   ["sway", "step", "bounce"],
      chill:  ["sway", "step", "bounce"]
    },
    sai: {
      groove: ["groove", "widegroove", "bounce"],
      bounce: ["bounce", "groove", "widegroove"],
      hype:   ["groove", "bounce", "widegroove"],
      sway:   ["widegroove", "groove", "bounce"],
      chill:  ["widegroove", "bounce", "groove"]
    }
  };

  var assets = { sei: { poster: null, moves: {} }, sai: { poster: null, moves: {} } };

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function moveSlot(charName, move) {
    var slot = assets[charName];
    if (!slot.moves[move]) slot.moves[move] = { img: null, loading: false, failed: false };
    return slot.moves[move];
  }

  function loadPoster(charName, onReady) {
    var slot = assets[charName];
    if (slot.poster) return;
    var p = new Image();
    p.decoding = "async";
    p.onload = function () { if (onReady) onReady(charName); };
    p.src = BASE_URL + charName + "-poster.webp?v=" + SHEET_VER;
    slot.poster = p;
  }

  function loadMove(charName, move, onReady) {
    var ms = moveSlot(charName, move);
    if (ms.img || ms.loading) return;
    ms.loading = true;
    var s = new Image();
    s.decoding = "async";
    s.onload = function () {
      ms.loading = false;
      var done = function () { ms.img = s; if (onReady) onReady(charName, move); };
      if (s.decode) { s.decode().then(done, done); } else { done(); }
    };
    s.onerror = function () { ms.loading = false; ms.failed = true; };
    s.src = BASE_URL + charName + "-" + move + "-sheet.webp?v=" + SHEET_VER;
  }

  function moveReady(charName, move) {
    var ms = assets[charName].moves[move];
    return !!(ms && ms.img && ms.img.naturalWidth > 0);
  }

  // Load the paused idle + the style's lead move first, then lazy-load the remaining moves.
  function loadTwinAssets(charName, style, onReady) {
    loadPoster(charName, onReady);
    loadMove(charName, "idle", onReady);
    var order = orderFor(charName, style);
    loadMove(charName, order[0], onReady);
    window.setTimeout(function () {
      for (var i = 1; i < order.length; i++) loadMove(charName, order[i], onReady);
    }, 900);
  }

  function orderFor(charName, style) {
    var m = STYLE_ORDER[charName] || STYLE_ORDER.sei;
    return m[style] || m.groove;
  }

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function savedCharacter() {
    try {
      var v = localStorage.getItem(CHAR_KEY);
      if (v === "sei" || v === "sai") return v;
    } catch (e) {}
    return null;
  }

  function resolveCharacter() {
    var ds = document.documentElement.dataset.character;
    if (ds === "sei" || ds === "sai") return ds;
    var sv = savedCharacter();
    if (sv) return sv;
    return currentTheme() === "light" ? "sai" : "sei";
  }

  var STYLE_LABELS = {
    hype: "HYPE BOUNCE",
    bounce: "ARCADE BOUNCE",
    groove: "CYBER GROOVE",
    sway: "MELODIC SWAY",
    chill: "CHILL VIBE"
  };

  // Fold the track BPM into the natural human groove range (85-130 BPM):
  // fast OSTs play in half-time (e.g. 152.7 -> 76.35, 170 -> 85) instead of making her tweak.
  function foldBpm(bpm) {
    var b = (typeof bpm === "number" && isFinite(bpm) && bpm > 0) ? bpm : 120;
    var guard = 0;
    while (b > 135 && guard++ < 8) b = b / 2;
    // only double tempos that were slow to begin with (a halved 136-139 BPM track must not bounce back)
    if (guard === 0) { while (b < 70 && guard++ < 8) b = b * 2; }
    return b;
  }

  // Folded beats per loop for a move: pick the whole/half beat count whose loop duration sits closest
  // to the clip's natural duration, keeping playback speed within 0.85x-1.15x real time.
  function beatsPerLoopFor(nat, bpm) {
    var folded = foldBpm(bpm);
    var ideal = nat * folded / 60;
    var best = null;
    for (var n = 1; n <= 64; n++) {
      var cand = n / 2;
      var speed = ideal / cand;
      if (speed < 0.85 || speed > 1.15) continue;
      if (best === null || Math.abs(Math.log(speed)) < Math.abs(Math.log(ideal / best))) best = cand;
    }
    return best === null ? ideal : best;
  }

  function mount() {
    unmount();
    var core = window.BLANK_RADIO_CORE;
    var deck = document.getElementById("deck");
    if (!core || !deck) return;
    mounted = true;

    var btnTune = document.getElementById("btn-tune");
    var btnTuneLabel = document.getElementById("btn-tune-label");
    var btnShuffle = document.getElementById("btn-shuffle");
    var btnCharSwap = document.getElementById("btn-char-swap");
    var charSwapLabel = document.getElementById("char-swap-label");
    var volume = document.getElementById("volume");
    var volumeValue = document.getElementById("volume-value");
    var statusText = document.getElementById("status-text");
    var eq = document.getElementById("eq");
    var eqBars = eq ? Array.prototype.slice.call(eq.children) : [];
    var dancer = document.getElementById("sai-dancer");
    var canvas = document.getElementById("sai-dancer-canvas");
    var ctx = canvas ? canvas.getContext("2d") : null;
    var danceRing = document.getElementById("sai-dance-ring");
    var danceBadge = document.getElementById("sai-dance-badge");
    var trackCountEl = document.getElementById("radio-track-count");
    var libraryCountEl = document.getElementById("radio-library-count");
    var libraryUnitEl = document.getElementById("radio-library-unit");

    var lcd = {
      stream: document.getElementById("lcd-station"),
      mode: document.getElementById("lcd-mode"),
      game: document.getElementById("lcd-game-name"),
      album: document.getElementById("lcd-album-name"),
      track: document.getElementById("lcd-track"),
      license: document.getElementById("lcd-license"),
      time: document.getElementById("lcd-time"),
      bar: document.getElementById("lcd-progress-bar")
    };

    var activeChar = resolveCharacter();
    var lastDrawnKey = "";
    var lastSnap = null;
    var currentStyle = "groove";

    // Choreography state: which move is showing, and the crossfade in progress (if any).
    var choreo = {
      key: "",          // char|style|track identity the rotation belongs to
      move: "idle",
      phrase: null,
      from: null,       // { char, move } fading out
      blendStart: 0
    };

    function drawOne(charName, move, frameIdx, alpha) {
      var mv = MOVES[charName][move];
      var ms = assets[charName].moves[move];
      var idx = ((Math.floor(frameIdx) % mv.frames) + mv.frames) % mv.frames;
      var col = idx % SHEET_COLS;
      var row = Math.floor(idx / SHEET_COLS);
      ctx.globalAlpha = alpha;
      ctx.drawImage(ms.img, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
      ctx.globalAlpha = 1;
      return idx;
    }

    // layers: [{move, frame}], blend: 0..1 progress of crossfade from choreo.from to layers[0]
    function drawScene(charName, layers, blend, force) {
      if (!ctx || !canvas) return;
      var fading = choreo.from && blend < 1;
      var top = layers[0];
      var topReady = moveReady(charName, top.move);
      var key = charName + ":" + (topReady ? top.move + ":" + Math.floor(top.frame) : "poster") +
        (fading ? "|from:" + choreo.from.char + ":" + choreo.from.move + ":" + Math.floor(choreo.from.frame) + ":" + blend.toFixed(2) : "");
      if (!force && key === lastDrawnKey) return;

      ctx.clearRect(0, 0, FRAME_W, FRAME_H);
      if (!topReady) {
        // fall back to any loaded move of this twin, else the poster
        var alt = null;
        var names = Object.keys(MOVES[charName]);
        for (var i = 0; i < names.length; i++) if (moveReady(charName, names[i])) { alt = names[i]; break; }
        var poster = assets[charName].poster;
        if (alt) {
          drawOne(charName, alt, 0, 1);
        } else if (poster && poster.complete && poster.naturalWidth > 0) {
          ctx.drawImage(poster, 0, 0, FRAME_W, FRAME_H);
        }
        lastDrawnKey = "";
        canvas.dataset.char = charName;
        canvas.dataset.move = alt || "poster";
        return;
      }

      var shown = 0;
      if (fading && moveReady(choreo.from.char, choreo.from.move)) {
        var e = blend * blend * (3 - 2 * blend); // smoothstep
        drawOne(choreo.from.char, choreo.from.move, choreo.from.frame, 1 - e);
        shown = drawOne(charName, top.move, top.frame, e);
      } else {
        shown = drawOne(charName, top.move, top.frame, 1);
      }
      lastDrawnKey = key;
      canvas.dataset.char = charName;
      canvas.dataset.move = top.move;
      canvas.dataset.frame = String(shown);
    }

    function onAssetReady() {
      if (mounted) lastDrawnKey = "";
    }

    function startBlend(fromChar, fromMove, fromFrame, nowMs) {
      choreo.from = { char: fromChar, move: fromMove, frame: fromFrame };
      choreo.blendStart = nowMs;
    }

    function syncCharacterUI(charName) {
      var isSai = charName === "sai";
      document.documentElement.dataset.character = charName;
      if (dancer) dancer.setAttribute("data-character", charName);
      if (canvas) {
        canvas.setAttribute(
          "aria-label",
          isSai
            ? "Sai, black-and-teal low-poly PS1 style, dancing to the beat beside Blank Radio."
            : "Sei, all-white low-poly PS1 style, dancing to the beat beside Blank Radio."
        );
      }

      var kanjiEls = document.querySelectorAll("[data-radio-char-kanji]");
      for (var i = 0; i < kanjiEls.length; i++) kanjiEls[i].textContent = isSai ? "再" : "生";

      var nameEls = document.querySelectorAll("[data-radio-char-name]");
      for (var j = 0; j < nameEls.length; j++) nameEls[j].textContent = isSai ? "Sai" : "Sei";

      var djEls = document.querySelectorAll("[data-radio-char-dj]");
      for (var k = 0; k < djEls.length; k++) djEls[k].textContent = isSai ? "DJ SAI · P2" : "DJ SEI · P2";

      if (charSwapLabel) {
        charSwapLabel.textContent = isSai ? "SWAP TO SEI" : "SWAP TO SAI";
      }
      if (btnCharSwap) {
        btnCharSwap.setAttribute("aria-label", isSai ? "Swap dancer to Sei" : "Swap dancer to Sai");
      }
      if (lastSnap && lastSnap.kind === "tag" && lcd.game) {
        lcd.game.textContent = isSai ? "DJ SAI · P2" : "DJ SEI · P2";
      }
    }

    var lastShown = { char: activeChar, move: "idle", frame: 0 };

    function applyCharacter(charName, persist, broadcast) {
      if (charName !== "sei" && charName !== "sai") return;
      var changed = charName !== activeChar;
      activeChar = charName;
      loadTwinAssets(charName, currentStyle, onAssetReady);
      if (persist) {
        try { localStorage.setItem(CHAR_KEY, charName); } catch (e) {}
      }
      syncCharacterUI(charName);
      if (changed && lastShown.char !== charName) {
        startBlend(lastShown.char, lastShown.move, lastShown.frame, performance.now());
        choreo.key = "";
      }
      lastDrawnKey = "";
      if (broadcast) {
        window.dispatchEvent(new CustomEvent("blank:characterchange", { detail: { character: charName } }));
      }
    }

    applyCharacter(activeChar, false, false);
    window.setTimeout(function () {
      loadTwinAssets(activeChar === "sei" ? "sai" : "sei", currentStyle, onAssetReady);
    }, 1800);

    if (btnCharSwap) {
      if (window.BLANK_THEME && window.BLANK_THEME.rebind) {
        window.BLANK_THEME.rebind();
      }
      if (!btnCharSwap.__blankCharBound) {
        btnCharSwap.__blankCharBound = true;
        btnCharSwap.addEventListener("click", function () {
          if (window.BlankCharacter && window.BlankCharacter.toggle) {
            window.BlankCharacter.toggle();
          } else {
            applyCharacter(activeChar === "sei" ? "sai" : "sei", true, true);
          }
        });
      }
    }

    onCharEvent = function (e) {
      var next = e && e.detail && e.detail.character;
      if ((next === "sei" || next === "sai") && next !== activeChar) {
        applyCharacter(next, false, false);
      }
    };
    window.addEventListener("blank:characterchange", onCharEvent);

    onStorageEvent = function (e) {
      if (e.key === CHAR_KEY && (e.newValue === "sei" || e.newValue === "sai") && e.newValue !== activeChar) {
        applyCharacter(e.newValue, false, false);
      }
    };
    window.addEventListener("storage", onStorageEvent);

    if (typeof MutationObserver !== "undefined") {
      themeObserver = new MutationObserver(function () {
        var pinned = savedCharacter();
        if (!pinned) {
          var fallback = currentTheme() === "light" ? "sai" : "sei";
          if (fallback !== activeChar) applyCharacter(fallback, false, false);
        } else {
          syncCharacterUI(activeChar);
        }
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    // Dynamic total songs counter (formatted with toLocaleString for 21 -> 1,000+ -> 10,000+)
    var totalTracks = core.tracks ? core.tracks.length : 0;
    var formattedTotal = totalTracks.toLocaleString();
    if (libraryCountEl) libraryCountEl.textContent = formattedTotal;
    if (libraryUnitEl) libraryUnitEl.textContent = totalTracks === 1 ? "SONG" : "SONGS";
    if (trackCountEl) {
      trackCountEl.textContent = formattedTotal + " FULL-LENGTH GAME OST TRACKS · NO-REPEAT SHUFFLE";
    }

    btnTune.addEventListener("click", function () { core.togglePlay(); });
    btnShuffle.addEventListener("click", function () { core.shuffleNext(); });
    volume.addEventListener("input", function () { core.setVolume(Number(volume.value) / 100); });

    function renderSnapshot(snap) {
      lastSnap = snap;
      var on = snap.playing;
      deck.setAttribute("data-state", on ? "on" : "off");
      deck.setAttribute("data-kind", snap.kind === "tag" ? "tag" : "track");
      btnTune.setAttribute("aria-pressed", on ? "true" : "false");
      btnTuneLabel.textContent = on ? "PAUSE" : (snap.awaitingGesture ? "START RADIO" : "TUNE IN");
      btnShuffle.disabled = false;

      if (statusText) {
        statusText.textContent = on ? (snap.kind === "tag" ? "DJ DROP" : "ON AIR") : (snap.awaitingGesture ? "TAP TO START" : "PAUSED");
      }

      var pct = Math.round((snap.muted ? 0 : snap.volume) * 100);
      if (document.activeElement !== volume) volume.value = String(pct);
      if (volumeValue) volumeValue.textContent = String(pct);

      if (lcd.stream) lcd.stream.textContent = "BLANK RADIO · UNIFIED STREAM";
      if (snap.kind === "tag" && snap.tag) {
        if (lcd.mode) lcd.mode.textContent = "DJ DROP";
        if (lcd.track) lcd.track.textContent = "Virelai: " + snap.tag.name;
        if (lcd.game) lcd.game.textContent = activeChar === "sai" ? "DJ SAI · P2" : "DJ SEI · P2";
        if (lcd.album) lcd.album.textContent = "BLANK RADIO";
        if (lcd.license) lcd.license.textContent = "ORIGINAL TAG";
        if (danceBadge) danceBadge.textContent = "ON MIC · DJ DROP";
      } else if (snap.track) {
        var t = snap.track;
        if (lcd.mode) lcd.mode.textContent = on ? (Math.round(t.bpm || 120) + " BPM") : (snap.awaitingGesture ? "READY · 20%" : "PAUSED");
        if (lcd.track) lcd.track.textContent = t.title;
        if (lcd.game) lcd.game.textContent = t.game;
        if (lcd.album) lcd.album.textContent = t.album || t.game;
        if (lcd.license) lcd.license.textContent = t.artist + " · " + t.license;
        if (danceBadge) {
          var sLabel = STYLE_LABELS[t.danceStyle] || "GROOVE";
          danceBadge.textContent = on ? (Math.round(t.bpm || 120) + " BPM · " + sLabel) : "IDLE · CHILL";
        }
      }
    }

    unsub = core.subscribe(renderSnapshot);

    var smooth = { glow: 0.24 };
    var smoothBass = 0;
    var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var wasPlaying = false;

    function idleFrame(charName, sec) {
      var mv = MOVES[charName].idle;
      return ((sec / mv.dur) % 1) * mv.frames;
    }

    function danceFrame(charName, move, foldedBeat, bpm) {
      var mv = MOVES[charName][move];
      var bpl = beatsPerLoopFor(mv.dur, bpm);
      var cycle = ((foldedBeat / bpl) % 1 + 1) % 1;
      return cycle * mv.frames;
    }

    function tick(nowMs) {
      if (!mounted) return;
      rafId = window.requestAnimationFrame(tick);

      var bs = core.getBeatState();
      var levels = core.getAudioLevels();

      if (lcd.time) lcd.time.textContent = fmt(bs.currentTime) + " / " + fmt(bs.duration);
      if (lcd.bar) {
        var p = bs.duration > 0 ? Math.min(100, (bs.currentTime / bs.duration) * 100) : 0;
        lcd.bar.style.width = p.toFixed(1) + "%";
      }

      var rawBass = levels.bass || 0;
      smoothBass = rawBass > smoothBass
        ? smoothBass + (rawBass - smoothBass) * 0.48
        : smoothBass + (rawBass - smoothBass) * 0.16;

      if (eqBars.length) {
        for (var i = 0; i < eqBars.length; i++) {
          var h = 16;
          if (bs.playing) {
            if (levels.bars) {
              var bin = Math.min(levels.bars.length - 1, 1 + i * 3);
              h = Math.max(16, Math.min(100, Math.round((levels.bars[bin] / 255) * 95) + 12));
            } else {
              var wave = 0.5 + 0.5 * Math.sin(bs.beatPhase * Math.PI * 2 + i * 0.65);
              h = Math.round(22 + wave * 68);
            }
          }
          eqBars[i].style.height = h + "%";
        }
      }

      if (!dancer) return;

      var isSai = activeChar === "sai";
      var glow = 0.22;
      var idleSec = nowMs * 0.001;
      var style = (bs.danceStyle && STYLE_ORDER.sei[bs.danceStyle]) ? bs.danceStyle : "groove";
      if (bs.kind === "tag") style = "groove";
      if (style !== currentStyle) {
        currentStyle = style;
        var ord = orderFor(activeChar, style);
        for (var q = 0; q < ord.length; q++) loadMove(activeChar, ord[q], onAssetReady);
      }
      var order = orderFor(activeChar, style);
      var trackId = bs.track ? (bs.track.id || bs.track.title) : (bs.kind || "");
      var move = "idle";
      var frame = 0;
      var bpmNow = bs.bpm || 120;
      var foldedNow = foldBpm(bpmNow);
      var foldedBeat = bs.beatFloat * (foldedNow / bpmNow);

      if (reducedMotion) {
        move = moveReady(activeChar, "idle") ? "idle" : order[0];
        frame = 0;
        glow = bs.playing ? (0.34 + smoothBass * 0.42) : 0.2;
      } else if (!bs.playing) {
        move = "idle";
        frame = idleFrame(activeChar, idleSec);
        glow = 0.2;
      } else if (bs.kind === "tag") {
        move = order[0];
        frame = ((idleSec / MOVES[activeChar][move].dur) % 1) * MOVES[activeChar][move].frames;
        var pulse = Math.pow(Math.sin(idleSec * Math.PI * (isSai ? 3.2 : 2.2)), 2);
        glow = 0.5 + pulse * 0.42;
      } else {
        var key = activeChar + "|" + style + "|" + trackId;
        var phrase = Math.floor(foldedBeat / PHRASE_BEATS);
        if (choreo.key !== key) {
          // new track / style / twin: start on the style's lead move
          if (choreo.move !== "idle" && choreo.key && lastShown.move !== "idle" && !(choreo.from && nowMs - choreo.blendStart < BLEND_MS)) {
            startBlend(lastShown.char, lastShown.move, lastShown.frame, nowMs);
          }
          choreo.key = key;
          choreo.phrase = phrase;
          choreo.rot = 0;
          choreo.move = order[0];
        } else if (phrase !== choreo.phrase) {
          choreo.phrase = phrase;
          // advance to the next move in this style's rotation that is already loaded
          for (var step = 1; step <= order.length; step++) {
            var cand = order[(choreo.rot + step) % order.length];
            if (cand !== choreo.move && moveReady(activeChar, cand)) {
              startBlend(activeChar, choreo.move, danceFrame(activeChar, choreo.move, foldedBeat, bpmNow), nowMs);
              choreo.rot = (choreo.rot + step) % order.length;
              choreo.move = cand;
              break;
            }
            if (cand === choreo.move) break;
          }
        }
        if (!moveReady(activeChar, choreo.move)) {
          // lead not loaded yet: use any loaded dance move, else idle
          var fb = "idle";
          for (var s2 = 0; s2 < order.length; s2++) if (moveReady(activeChar, order[s2])) { fb = order[s2]; break; }
          move = fb;
        } else {
          move = choreo.move;
        }
        frame = move === "idle" ? idleFrame(activeChar, idleSec) : danceFrame(activeChar, move, foldedBeat, bpmNow);

        var bp = bs.beatPhase;
        var beatHit = Math.exp(-bp * 7.0);
        var dyn = 0.6 + Math.min(1, smoothBass * 1.35) * 0.5;
        glow = (isSai ? 0.36 : 0.28) + beatHit * (isSai ? 0.54 : 0.42) * dyn;
      }

      // paused <-> playing transitions also crossfade
      if (!reducedMotion && wasPlaying !== !!bs.playing && lastShown.move !== move) {
        startBlend(lastShown.char, lastShown.move, lastShown.frame, nowMs);
      }
      wasPlaying = !!bs.playing;
      if (!bs.playing || reducedMotion || bs.kind === "tag") {
        if (choreo.move !== "idle" && !bs.playing) { choreo.key = ""; }
      }

      var blend = choreo.from ? (nowMs - choreo.blendStart) / BLEND_MS : 1;
      if (choreo.from && blend >= 1) choreo.from = null;
      // advance the fading-out layer in time too
      if (choreo.from) {
        var fc = choreo.from;
        if (fc.move === "idle") fc.frame = idleFrame(fc.char, idleSec);
        else if (bs.playing && bs.kind !== "tag") fc.frame = danceFrame(fc.char, fc.move, foldedBeat, bpmNow);
        else fc.frame = ((idleSec / MOVES[fc.char][fc.move].dur) % 1) * MOVES[fc.char][fc.move].frames;
      }

      drawScene(activeChar, [{ move: move, frame: frame }], blend, false);
      lastShown = { char: activeChar, move: move, frame: frame };

      smooth.glow += (glow - smooth.glow) * 0.24;

      if (danceRing) {
        var rScale = 0.92 + smooth.glow * 0.2;
        danceRing.style.opacity = Math.min(1, smooth.glow).toFixed(3);
        danceRing.style.transform = "scale(" + rScale.toFixed(3) + ")";
      }
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function unmount() {
    mounted = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (unsub) {
      unsub();
      unsub = null;
    }
    if (themeObserver) {
      themeObserver.disconnect();
      themeObserver = null;
    }
    if (onCharEvent) {
      window.removeEventListener("blank:characterchange", onCharEvent);
      onCharEvent = null;
    }
    if (onStorageEvent) {
      window.removeEventListener("storage", onStorageEvent);
      onStorageEvent = null;
    }
  }

  window.BLANK_RADIO_VIEW = { mount: mount, unmount: unmount };
})();
