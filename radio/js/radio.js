/* Blank Radio full page controller + beat-synced, song-specific dancing Sei (Dark) / Sai (Light). */
(function () {
  "use strict";

  var unsub = null;
  var rafId = 0;
  var mounted = false;

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  var STYLE_LABELS = {
    hype: "HYPE BOUNCE",
    bounce: "ARCADE BOUNCE",
    groove: "CYBER GROOVE",
    sway: "MELODIC SWAY",
    chill: "CHILL VIBE"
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
    var volume = document.getElementById("volume");
    var volumeValue = document.getElementById("volume-value");
    var statusText = document.getElementById("status-text");
    var eq = document.getElementById("eq");
    var eqBars = eq ? Array.prototype.slice.call(eq.children) : [];
    var dancer = document.getElementById("sai-dancer");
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

    if (trackCountEl) {
      trackCountEl.textContent = core.tracks.length + " FULL-LENGTH GAME OST TRACKS · NO-REPEAT SHUFFLE";
    }

    btnTune.addEventListener("click", function () { core.togglePlay(); });
    btnShuffle.addEventListener("click", function () { core.shuffleNext(); });
    volume.addEventListener("input", function () { core.setVolume(Number(volume.value) / 100); });

    function renderSnapshot(snap) {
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
        var isLight = document.documentElement.getAttribute("data-theme") === "light";
        if (lcd.mode) lcd.mode.textContent = "DJ DROP";
        if (lcd.track) lcd.track.textContent = "Saisei: " + snap.tag.name;
        if (lcd.game) lcd.game.textContent = isLight ? "DJ SAI · P2" : "DJ SEI · P2";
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

    // Smooth interpolated dance transform state
    var smooth = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, skew: 0, glow: 0.25 };
    var smoothBass = 0;
    var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function tick(nowMs) {
      if (!mounted) return;
      rafId = window.requestAnimationFrame(tick);

      var bs = core.getBeatState();
      var levels = core.getAudioLevels();

      // Update LCD time & progress
      if (lcd.time) lcd.time.textContent = fmt(bs.currentTime) + " / " + fmt(bs.duration);
      if (lcd.bar) {
        var p = bs.duration > 0 ? Math.min(100, (bs.currentTime / bs.duration) * 100) : 0;
        lcd.bar.style.width = p.toFixed(1) + "%";
      }

      // Smooth bass amplitude (fast attack, medium decay)
      var rawBass = levels.bass || 0;
      smoothBass = rawBass > smoothBass
        ? smoothBass + (rawBass - smoothBass) * 0.48
        : smoothBass + (rawBass - smoothBass) * 0.16;

      // Update EQ bars
      if (eqBars.length) {
        for (var i = 0; i < eqBars.length; i++) {
          var h = 16;
          if (bs.playing) {
            if (levels.bars) {
              var bin = Math.min(levels.bars.length - 1, 1 + i * 3);
              h = Math.max(16, Math.min(100, Math.round((levels.bars[bin] / 255) * 95) + 12));
            } else {
              // Beat-locked fallback if AudioContext hasn't resumed yet
              var wave = 0.5 + 0.5 * Math.sin(bs.beatPhase * Math.PI * 2 + i * 0.65);
              h = Math.round(22 + wave * 68);
            }
          }
          eqBars[i].style.height = h + "%";
        }
      }

      // Beat-synced, song-specific choreography for Sei/Sai
      if (!dancer) return;

      var tx = 0, ty = 0, rot = 0, sx = 1, sy = 1, skew = 0, glow = 0.22;
      var idleSec = nowMs * 0.001;

      if (!bs.playing || reducedMotion) {
        // Chill idle breathing motion
        var breath = Math.sin(idleSec * 1.65);
        ty = reducedMotion ? 0 : breath * -2.2;
        sy = reducedMotion ? 1 : 1 + breath * 0.008;
        sx = reducedMotion ? 1 : 1 - breath * 0.005;
        rot = reducedMotion ? 0 : Math.sin(idleSec * 0.85) * 0.6;
        glow = bs.playing ? (0.35 + smoothBass * 0.45) : (0.18 + 0.06 * (0.5 + 0.5 * breath));
      } else if (bs.kind === "tag") {
        // DJ drop on-mic hype vibe
        var pulse = Math.pow(Math.sin(idleSec * Math.PI * 4.2), 2);
        ty = -pulse * 9;
        rot = Math.sin(idleSec * Math.PI * 2.1) * 3.5;
        sy = 1 + pulse * 0.025;
        sx = 1 - pulse * 0.015;
        glow = 0.55 + pulse * 0.45;
      } else {
        // Exact beat-locked dance!
        // beatPhase: 0.0 = downbeat, 0.5 = upbeat
        // halfPhase: 2-beat cycle (left/right alternating)
        // barPhase:  4-beat phrase
        var bp = bs.beatPhase;
        var hp = bs.halfPhase;
        var brp = bs.barPhase;
        var beatHit = Math.exp(-bp * 6.5); // crisp sharp impact right on beat 0.0
        var beatBounce = Math.abs(Math.sin(bp * Math.PI));
        var lr2 = Math.sin(hp * Math.PI * 2);
        var lr4 = Math.sin(brp * Math.PI * 2);
        // Scale intensity dynamically with live bass so quiet intros stay subtle and drops hit hard!
        var dyn = 0.55 + Math.min(1, smoothBass * 1.5) * 0.65;
        var style = bs.danceStyle || "groove";

        if (style === "hype") {
          // Sharp energetic knee-bounce + crisp alternating shoulder snap on every beat
          ty = -(beatHit * 13 + beatBounce * 5) * dyn;
          tx = lr2 * 7.5 * dyn;
          rot = lr2 * 4.8 * dyn + (beatHit * (lr2 >= 0 ? 1.8 : -1.8) * dyn);
          skew = lr2 * -2.2 * dyn;
          sy = 1 - beatHit * 0.045 * dyn + beatBounce * 0.03 * dyn;
          sx = 1 + beatHit * 0.035 * dyn - beatBounce * 0.018 * dyn;
          glow = 0.4 + beatHit * 0.55 * dyn;
        } else if (style === "bounce") {
          // Buoyant arcade hop + playful side-to-side lean
          var hop = Math.sin(bp * Math.PI);
          ty = -(hop * 14.5) * dyn;
          tx = lr2 * 6.5 * dyn;
          rot = lr2 * 3.6 * dyn;
          skew = lr2 * -1.4 * dyn;
          sy = 1 - beatHit * 0.038 * dyn + hop * 0.028 * dyn;
          sx = 1 + beatHit * 0.028 * dyn - hop * 0.015 * dyn;
          glow = 0.35 + beatHit * 0.48 * dyn;
        } else if (style === "groove") {
          // Smooth figure-8 hip sway + head-nod bob on every beat
          ty = -(beatHit * 7.5 + Math.sin(hp * Math.PI * 4) * 3.2) * dyn;
          tx = lr2 * 9.5 * dyn;
          rot = Math.cos(hp * Math.PI * 2) * 3.4 * dyn;
          skew = lr2 * -2.6 * dyn;
          sy = 1 - beatHit * 0.026 * dyn + 0.012 * Math.sin(hp * Math.PI * 4);
          sx = 1 + beatHit * 0.018 * dyn;
          glow = 0.32 + beatHit * 0.42 * dyn;
        } else if (style === "sway") {
          // Graceful wide 4-beat orchestral pendulum sway + melodic lift
          ty = -(Math.abs(Math.sin(hp * Math.PI)) * 6.5 + beatHit * 3.0) * dyn;
          tx = lr4 * 11.5 * dyn;
          rot = lr4 * 4.2 * dyn;
          skew = lr4 * -1.5 * dyn;
          sy = 1 + Math.sin(hp * Math.PI * 2) * 0.016 * dyn;
          sx = 1 - Math.sin(hp * Math.PI * 2) * 0.01 * dyn;
          glow = 0.28 + beatHit * 0.32 * dyn;
        } else {
          // chill: mellow relaxed head-bob + gentle side vibe
          ty = -(beatHit * 4.5 + Math.sin(hp * Math.PI * 2) * 2.2) * dyn;
          tx = lr4 * 6.5 * dyn;
          rot = lr4 * 2.3 * dyn;
          skew = lr4 * -0.8 * dyn;
          sy = 1 + Math.sin(bp * Math.PI * 2) * 0.012 * dyn;
          sx = 1 - Math.sin(bp * Math.PI * 2) * 0.008 * dyn;
          glow = 0.24 + beatHit * 0.26 * dyn;
        }
      }

      // Smooth interpolation so pausing/switching songs never snaps abruptly
      var k = bs.playing ? 0.34 : 0.10;
      smooth.x += (tx - smooth.x) * k;
      smooth.y += (ty - smooth.y) * k;
      smooth.rot += (rot - smooth.rot) * k;
      smooth.sx += (sx - smooth.sx) * k;
      smooth.sy += (sy - smooth.sy) * k;
      smooth.skew += (skew - smooth.skew) * k;
      smooth.glow += (glow - smooth.glow) * 0.25;

      dancer.style.transform =
        "translate3d(" + smooth.x.toFixed(2) + "px," + smooth.y.toFixed(2) + "px,0) " +
        "rotate(" + smooth.rot.toFixed(2) + "deg) " +
        "skewX(" + smooth.skew.toFixed(2) + "deg) " +
        "scale(" + smooth.sx.toFixed(4) + "," + smooth.sy.toFixed(4) + ")";

      if (danceRing) {
        var rScale = 0.92 + smooth.glow * 0.22;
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
  }

  window.BLANK_RADIO_VIEW = { mount: mount, unmount: unmount };
})();
