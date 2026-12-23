/* Blank Radio full page controller + 60-frame beat-locked canvas dance engine for Sei (chill/angelic) & Sai (fiery/energetic). */
(function () {
  "use strict";

  var CHAR_KEY = "blank-character";
  var SHEET_VER = "20261223-1";
  var FRAME_W = 300;
  var FRAME_H = 400;
  var SHEET_COLS = 10;
  var FRAME_COUNT = 60;
  var BASE_URL = "/radio/img/dance/";

  var unsub = null;
  var rafId = 0;
  var mounted = false;
  var themeObserver = null;
  var onCharEvent = null;
  var onStorageEvent = null;

  var assets = {
    sei: { sheet: null, poster: null, loading: false },
    sai: { sheet: null, poster: null, loading: false }
  };

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function loadTwinAssets(charName, onReady) {
    var slot = assets[charName];
    if (!slot) return;
    if (!slot.poster) {
      var p = new Image();
      p.decoding = "async";
      p.onload = function () { if (onReady) onReady(charName); };
      p.src = BASE_URL + charName + "-poster.webp?v=" + SHEET_VER;
      slot.poster = p;
    }
    if (!slot.sheet && !slot.loading) {
      slot.loading = true;
      var s = new Image();
      s.decoding = "async";
      s.onload = function () {
        slot.sheet = s;
        slot.loading = false;
        if (onReady) onReady(charName);
      };
      s.onerror = function () {
        slot.loading = false;
      };
      s.src = BASE_URL + charName + "-sheet.webp?v=" + SHEET_VER;
    }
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

  // Natural dance tempo of each rebuilt 60-frame full-body loop (seconds at 1.0x real time):
  // Sei: 90 source frames @24fps = 3.75s city-pop two-step; Sai: 67 source frames @24fps = 2.79s stepping hip-hop groove.
  var NATURAL_LOOP_SEC = { sei: 3.75, sai: 2.79 };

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

  // Folded beats per loop: pick the whole/half beat count whose loop duration sits closest
  // to the clip's natural duration, keeping playback speed within 0.85x-1.15x real time.
  function beatsPerLoopFor(charName, bpm) {
    var folded = foldBpm(bpm);
    var nat = NATURAL_LOOP_SEC[charName] || NATURAL_LOOP_SEC.sei;
    var ideal = nat * folded / 60;
    var best = null;
    for (var n = 1; n <= 32; n++) {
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

    function drawFrame(charName, frameIdx, force) {
      if (!ctx || !canvas) return;
      var slot = assets[charName];
      if (!slot) return;
      var idx = ((frameIdx % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT;
      var hasSheet = !!(slot.sheet && slot.sheet.complete && slot.sheet.naturalWidth > 0);
      var key = charName + ":" + (hasSheet ? idx : "poster");
      if (!force && key === lastDrawnKey) return;

      if (hasSheet) {
        var col = idx % SHEET_COLS;
        var row = Math.floor(idx / SHEET_COLS);
        ctx.clearRect(0, 0, FRAME_W, FRAME_H);
        ctx.drawImage(
          slot.sheet,
          col * FRAME_W,
          row * FRAME_H,
          FRAME_W,
          FRAME_H,
          0,
          0,
          FRAME_W,
          FRAME_H
        );
        lastDrawnKey = key;
        canvas.dataset.char = charName;
        canvas.dataset.frame = String(idx);
      } else if (slot.poster && slot.poster.complete && slot.poster.naturalWidth > 0) {
        ctx.clearRect(0, 0, FRAME_W, FRAME_H);
        ctx.drawImage(slot.poster, 0, 0, FRAME_W, FRAME_H);
        lastDrawnKey = key;
        canvas.dataset.char = charName;
        canvas.dataset.frame = "0";
      }
    }

    function onAssetReady(charName) {
      if (mounted && charName === activeChar) {
        drawFrame(activeChar, 0, true);
      }
    }

    // Preload active character sprite sheet right away, and the other twin right after
    loadTwinAssets(activeChar, onAssetReady);
    window.setTimeout(function () {
      loadTwinAssets(activeChar === "sei" ? "sai" : "sei", onAssetReady);
    }, 150);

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

    function applyCharacter(charName, persist, broadcast) {
      if (charName !== "sei" && charName !== "sai") return;
      activeChar = charName;
      loadTwinAssets(charName, onAssetReady);
      if (persist) {
        try { localStorage.setItem(CHAR_KEY, charName); } catch (e) {}
      }
      syncCharacterUI(charName);
      drawFrame(activeChar, 0, true);
      if (broadcast) {
        window.dispatchEvent(new CustomEvent("blank:characterchange", { detail: { character: charName } }));
      }
    }

    applyCharacter(activeChar, false, false);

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
        if (lcd.track) lcd.track.textContent = "Saisei: " + snap.tag.name;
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

    var smooth = { x: 0, y: 0, glow: 0.24 };
    var smoothBass = 0;
    var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
      var tx = 0, ty = 0, glow = 0.22;
      var idleSec = nowMs * 0.001;
      var frameIdx = 0;

      if (reducedMotion) {
        frameIdx = 0;
        glow = bs.playing ? (0.34 + smoothBass * 0.42) : 0.2;
      } else if (!bs.playing) {
        // Gentle living idle sway across the opening frames so she never looks frozen
        var idleWave = 0.5 - 0.5 * Math.cos(idleSec * 1.15);
        frameIdx = Math.round(idleWave * 6);
        ty = -idleWave * 1.5;
        glow = 0.18 + 0.08 * idleWave;
      } else if (bs.kind === "tag") {
        frameIdx = Math.floor(idleSec * 12) % FRAME_COUNT;
        var pulse = Math.pow(Math.sin(idleSec * Math.PI * (isSai ? 3.2 : 2.2)), 2);
        ty = -pulse * (isSai ? 3.2 : 1.8);
        glow = 0.5 + pulse * 0.42;
      } else {
        // Continuous beat-locked playback across all 60 real full-body motion frames!
        // Folded-beat clock keeps fast tracks in smooth half-time; loop length tracks the clip's natural tempo.
        var bpmNow = bs.bpm || 120;
        var foldedNow = foldBpm(bpmNow);
        var beatsPerLoop = beatsPerLoopFor(activeChar, bpmNow);
        var foldedBeat = bs.beatFloat * (foldedNow / bpmNow);
        var cycle = ((foldedBeat / beatsPerLoop) % 1 + 1) % 1;
        frameIdx = Math.floor(cycle * FRAME_COUNT) % FRAME_COUNT;

        var bp = bs.beatPhase;
        var beatHit = Math.exp(-bp * 7.0);
        var dyn = 0.6 + Math.min(1, smoothBass * 1.35) * 0.5;

        if (isSai) {
          ty = -(beatHit * 3.0) * dyn;
          glow = 0.36 + beatHit * 0.54 * dyn;
        } else {
          ty = -(Math.sin(bp * Math.PI) * 1.8) * dyn;
          glow = 0.28 + beatHit * 0.42 * dyn;
        }
      }

      drawFrame(activeChar, frameIdx, false);

      var k = bs.playing ? 0.35 : 0.12;
      smooth.x += (tx - smooth.x) * k;
      smooth.y += (ty - smooth.y) * k;
      smooth.glow += (glow - smooth.glow) * 0.24;

      dancer.style.transform =
        "translate3d(" + smooth.x.toFixed(2) + "px," + smooth.y.toFixed(2) + "px,0)";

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
