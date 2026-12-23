/* Blank Radio full page controller + beat-locked frame-by-frame PS1 dance choreography for Sei (chill/angelic) & Sai (fiery/energetic). */
(function () {
  "use strict";

  var CHAR_KEY = "blank-character";
  var FRAME_COUNT = 8;
  var FRAME_BASE = "/radio/img/dance/";

  var unsub = null;
  var rafId = 0;
  var mounted = false;
  var preloaded = { sei: false, sai: false };
  var themeObserver = null;
  var onCharEvent = null;
  var onStorageEvent = null;

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function frameUrl(charName, frameNum) {
    var n = frameNum < 10 ? "0" + frameNum : String(frameNum);
    return FRAME_BASE + charName + "-" + n + ".webp";
  }

  function preloadTwin(charName) {
    if (preloaded[charName]) return;
    preloaded[charName] = true;
    for (var i = 1; i <= FRAME_COUNT; i++) {
      var img = new Image();
      img.decoding = "async";
      img.src = frameUrl(charName, i);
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

  // Distinct personality choreography sequences per twin & song danceStyle!
  // Sai (black/teal): fiery, punchy, upbeat, feisty (01-04 Hype/Bounce, 05-08 Groove/Step)
  // Sei (snow-white): cool, chill, cutsey, dreamy angelic (01-04 Sway/Chill, 05-08 Cutsey/Vibe)
  var CHOREO = {
    sai: {
      idle: 5,
      hype:   { mult: 2.0, seq: [1, 2, 3, 2, 4, 2, 7, 3] },
      bounce: { mult: 1.0, seq: [1, 2, 3, 4, 5, 6, 7, 8] },
      groove: { mult: 1.0, seq: [5, 6, 7, 8, 5, 2, 7, 4] },
      sway:   { mult: 0.5, seq: [5, 6, 5, 8, 7, 6, 5, 8] },
      chill:  { mult: 0.5, seq: [5, 6, 7, 8] },
      tag:    { rate: 3.2, seq: [4, 1, 7, 3] }
    },
    sei: {
      idle: 2,
      hype:   { mult: 1.0, seq: [5, 6, 7, 8, 1, 6, 3, 8] },
      bounce: { mult: 1.0, seq: [5, 6, 7, 6, 3, 2, 8, 4] },
      groove: { mult: 1.0, seq: [1, 2, 3, 4, 5, 6, 7, 8] },
      sway:   { mult: 0.5, seq: [1, 2, 3, 4, 1, 6, 3, 4] },
      chill:  { mult: 0.5, seq: [1, 2, 4, 3, 2, 4] },
      tag:    { rate: 2.2, seq: [2, 3, 5, 8] }
    }
  };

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
    var dancerImg = document.getElementById("sai-dancer-img");
    var danceRing = document.getElementById("sai-dance-ring");
    var danceBadge = document.getElementById("sai-dance-badge");
    var trackCountEl = document.getElementById("radio-track-count");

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
    var currentFrameSrc = "";
    var lastSnap = null;

    // Preload active character frames right away, and the other twin right after
    preloadTwin(activeChar);
    window.setTimeout(function () {
      preloadTwin(activeChar === "sei" ? "sai" : "sei");
    }, 150);

    function setFrame(charName, frameNum) {
      if (!dancerImg) return;
      var src = frameUrl(charName, frameNum);
      if (src !== currentFrameSrc) {
        currentFrameSrc = src;
        dancerImg.src = src;
      }
    }

    function syncCharacterUI(charName) {
      var isSai = charName === "sai";
      document.documentElement.dataset.character = charName;
      if (dancer) dancer.setAttribute("data-character", charName);
      if (dancerImg) {
        dancerImg.alt = isSai
          ? "Sai, black-and-teal low-poly PS1 style, dancing to the beat beside Blank Radio."
          : "Sei, all-white low-poly PS1 style, dancing to the beat beside Blank Radio.";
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
      preloadTwin(charName);
      if (persist) {
        try { localStorage.setItem(CHAR_KEY, charName); } catch (e) {}
      }
      syncCharacterUI(charName);
      // Immediately update pose to new twin so swap feels instant even while paused
      var idleFrame = CHOREO[activeChar].idle;
      setFrame(activeChar, idleFrame);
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

    // If user hasn't manually pinned a character, follow Night/Frost toggle automatically;
    // if they HAVE pinned one, keep their chosen twin regardless of Night/Frost toggle!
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

    if (trackCountEl) {
      trackCountEl.textContent = core.tracks.length + " FULL-LENGTH GAME OST TRACKS · NO-REPEAT SHUFFLE";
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

    // Subtle micro-motion state (real limb/body motion comes from frame-by-frame sprites!)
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

      var choreo = CHOREO[activeChar] || CHOREO.sei;
      var isSai = activeChar === "sai";
      var tx = 0, ty = 0, glow = 0.22;
      var idleSec = nowMs * 0.001;
      var frameNum = choreo.idle;

      if (!bs.playing || reducedMotion) {
        frameNum = choreo.idle;
        var breath = Math.sin(idleSec * 1.55);
        ty = reducedMotion ? 0 : breath * -1.6;
        glow = bs.playing ? (0.34 + smoothBass * 0.42) : (0.18 + 0.06 * (0.5 + 0.5 * breath));
      } else if (bs.kind === "tag") {
        var tagSpec = choreo.tag;
        var tagStep = Math.floor(idleSec * tagSpec.rate);
        frameNum = tagSpec.seq[((tagStep % tagSpec.seq.length) + tagSpec.seq.length) % tagSpec.seq.length];
        var pulse = Math.pow(Math.sin(idleSec * Math.PI * (isSai ? 3.8 : 2.4)), 2);
        ty = -pulse * (isSai ? 4.5 : 2.5);
        glow = 0.52 + pulse * 0.44;
      } else {
        // Exact beat-locked frame-by-frame choreography!
        var style = bs.danceStyle || "groove";
        var spec = choreo[style] || choreo.groove;
        var beatIdx = Math.floor(bs.beatFloat * spec.mult);
        var seqLen = spec.seq.length;
        frameNum = spec.seq[((beatIdx % seqLen) + seqLen) % seqLen];

        var bp = bs.beatPhase;
        var hp = bs.halfPhase;
        var beatHit = Math.exp(-bp * 7.0);
        var dyn = 0.65 + Math.min(1, smoothBass * 1.4) * 0.55;

        if (isSai) {
          // Sai: snappy, punchy vertical beat pop
          var hopAmt = (style === "hype" || style === "bounce") ? 5.2 : 3.4;
          ty = -(beatHit * hopAmt) * dyn;
          tx = Math.sin(hp * Math.PI * 2) * 2.2 * dyn;
          glow = 0.38 + beatHit * 0.52 * dyn;
        } else {
          // Sei: smooth, floaty angelic micro-sway
          var swayAmt = (style === "sway" || style === "chill") ? 2.4 : 3.0;
          ty = -(Math.sin(bp * Math.PI) * swayAmt) * dyn;
          tx = Math.sin(hp * Math.PI * 2) * 3.0 * dyn;
          glow = 0.30 + beatHit * 0.40 * dyn;
        }
      }

      setFrame(activeChar, frameNum);

      var k = bs.playing ? 0.38 : 0.12;
      smooth.x += (tx - smooth.x) * k;
      smooth.y += (ty - smooth.y) * k;
      smooth.glow += (glow - smooth.glow) * 0.25;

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
