// Blank Radio: live disc radio. Random tracks per station, Saisei DJ bumpers, random skip.
(function () {
  "use strict";

  var data = window.BLANK_RADIO || { stations: [], tracks: [], tags: [] };
  var stations = data.stations;
  var audio = document.getElementById("radio-audio");
  var deck = document.getElementById("deck");
  var btnTune = document.getElementById("btn-tune");
  var btnTuneLabel = document.getElementById("btn-tune-label");
  var btnSkip = document.getElementById("btn-skip");
  var volume = document.getElementById("volume");
  var volumeValue = document.getElementById("volume-value");
  var statusText = document.getElementById("status-text");
  var stationList = document.getElementById("station-list");
  var eq = document.getElementById("eq");
  var eqBars = Array.prototype.slice.call(eq.children);
  var lcd = {
    station: document.getElementById("lcd-station"),
    mode: document.getElementById("lcd-mode"),
    game: document.getElementById("lcd-game-name"),
    album: document.getElementById("lcd-album-name"),
    track: document.getElementById("lcd-track"),
    license: document.getElementById("lcd-license"),
    time: document.getElementById("lcd-time"),
    bar: document.getElementById("lcd-progress-bar")
  };

  var state = {
    on: false,
    station: stations.length ? stations[0].id : "feats",
    current: null,      // current track object
    kind: null,         // "tag" | "track"
    pendingTrack: null, // track to play after a bumper
    sinceBumper: 0,     // automatic transitions since last bumper
    nextBumperAt: 2,    // 2 or 3
    lastTag: null,
    token: 0            // invalidates stale async callbacks
  };

  function stationById(id) {
    for (var i = 0; i < stations.length; i++) if (stations[i].id === id) return stations[i];
    return stations[0];
  }
  function tracksFor(id) {
    return data.tracks.filter(function (t) { return t.station === id; });
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function randomTrack(stationId, excludeId) {
    var list = tracksFor(stationId);
    if (list.length > 1 && excludeId) list = list.filter(function (t) { return t.id !== excludeId; });
    return list.length ? pick(list) : null;
  }
  function randomTag() {
    var list = data.tags;
    if (list.length > 1 && state.lastTag) list = list.filter(function (t) { return t.id !== state.lastTag; });
    var t = pick(list);
    state.lastTag = t ? t.id : null;
    return t;
  }
  function rollBumperGap() { return 2 + Math.floor(Math.random() * 2); }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function stationLabel(id) {
    var s = stationById(id);
    return "DISC " + s.disc + " · " + s.name;
  }

  // ---------- UI ----------
  function renderStations() {
    stationList.innerHTML = "";
    stations.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "station";
      b.setAttribute("role", "radio");
      b.dataset.station = s.id;
      b.setAttribute("aria-checked", s.id === state.station ? "true" : "false");
      var n = tracksFor(s.id).length;
      b.innerHTML =
        '<span class="station-disc" aria-hidden="true"></span>' +
        '<span class="station-text">' +
        '<span class="station-no">DISC ' + s.disc + '</span>' +
        '<span class="station-name"></span>' +
        '<span class="station-vibe"></span>' +
        "</span>" +
        '<span class="station-count">' + n + " TRACKS</span>";
      b.querySelector(".station-name").textContent = s.name;
      b.querySelector(".station-vibe").textContent = s.vibe;
      b.addEventListener("click", function () { selectStation(s.id); });
      stationList.appendChild(b);
    });
  }

  function updateStationUI() {
    var s = stationById(state.station);
    Array.prototype.forEach.call(stationList.children, function (b) {
      b.setAttribute("aria-checked", b.dataset.station === state.station ? "true" : "false");
    });
    document.getElementById("disc-no").textContent = "DISC " + s.disc;
    document.getElementById("disc-name").textContent = s.name;
    lcd.station.textContent = stationLabel(state.station);
  }

  function updateTransportUI() {
    deck.dataset.state = state.on ? "on" : "off";
    statusText.textContent = state.on ? "ON AIR" : "OFF AIR";
    btnTune.setAttribute("aria-pressed", state.on ? "true" : "false");
    btnTuneLabel.textContent = state.on ? "TUNE OFF" : "TUNE IN";
    btnSkip.disabled = !state.on;
  }

  function showStandby() {
    deck.dataset.kind = "idle";
    lcd.mode.textContent = "STANDBY";
    lcd.track.textContent = "Press TUNE IN";
    lcd.game.textContent = "BLANK RADIO";
    lcd.album.textContent = "OPEN-LICENSED GAME OST";
    lcd.license.textContent = "OPEN-LICENSED GAME OST";
    lcd.time.textContent = "00:00 / 00:00";
    lcd.bar.style.width = "0%";
  }

  function showTag(tag) {
    deck.dataset.kind = "tag";
    lcd.mode.textContent = "DJ DROP";
    lcd.track.textContent = "Saisei: " + tag.name;
    lcd.game.textContent = "DJ SAISEI";
    lcd.album.textContent = "BLANK RADIO STATION ID";
    lcd.license.textContent = "BLANK RADIO";
    setMediaMetadata({ title: "Saisei: " + tag.name, artist: "DJ Saisei", album: "Blank Radio", artwork: ARTWORK });
  }

  function showTrack(track) {
    deck.dataset.kind = "track";
    lcd.mode.textContent = "ON AIR";
    lcd.track.textContent = track.title;
    lcd.game.textContent = track.game;
    lcd.album.textContent = track.album || (track.game + " Official Soundtrack");
    lcd.license.textContent = track.license;
    setMediaMetadata({ title: track.title, artist: track.game, album: track.album || (track.game + " Official Soundtrack"), artwork: ARTWORK });
  }

  function updateTime() {
    if (!state.on) return;
    var d = audio.duration;
    var cur = audio.currentTime || 0;
    lcd.time.textContent = fmt(cur) + " / " + (isFinite(d) && d > 0 ? fmt(d) : "--:--");
    lcd.bar.style.width = isFinite(d) && d > 0 ? Math.min(100, (cur / d) * 100) + "%" : "0%";
  }


  // ---------- Lock screen / system media controls ----------
  var ARTWORK = [
    { src: "../assets/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "../assets/icon-512.png", sizes: "512x512", type: "image/png" }
  ];
  function setMediaMetadata(meta) {
    if (!("mediaSession" in navigator) || typeof window.MediaMetadata !== "function") return;
    try { navigator.mediaSession.metadata = meta ? new MediaMetadata(meta) : null; } catch (e) {}
  }
  function setPlaybackState(s) {
    if (!("mediaSession" in navigator)) return;
    try { navigator.mediaSession.playbackState = s; } catch (e) {}
  }
  function setupMediaSessionHandlers() {
    if (!("mediaSession" in navigator) || !navigator.mediaSession.setActionHandler) return;
    var handlers = {
      play: function () { if (!state.on) { setupAnalyser(); tuneIn(); if (!eqRaf) drawEq(); } },
      pause: function () { if (state.on) tuneOff(); },
      stop: function () { if (state.on) tuneOff(); },
      nexttrack: function () { skip(); }
    };
    Object.keys(handlers).forEach(function (k) {
      try { navigator.mediaSession.setActionHandler(k, handlers[k]); } catch (e) {}
    });
  }

  // ---------- Playback ----------
  // Start playback synchronously inside the user gesture (required by iOS Safari).
  function playSrc(src) {
    var token = ++state.token;
    try { audio.pause(); } catch (e) {}
    audio.src = src;
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function (err) {
        if (token !== state.token || !state.on) return;
        if (err && err.name === "NotAllowedError") {
          lcd.mode.textContent = "TAP TUNE IN";
        }
      });
    }
  }

  function playTagThen(track) {
    var tag = randomTag();
    if (!tag) { playTrack(track); return; }
    state.kind = "tag";
    state.pendingTrack = track;
    showTag(tag);
    playSrc(tag.file);
  }

  function playTrack(track) {
    if (!track) { tuneOff(); return; }
    state.kind = "track";
    state.pendingTrack = null;
    state.current = track;
    showTrack(track);
    playSrc(track.file);
    preloadNext();
  }

  function preloadNext() {
    // Warm the cache with another track from this station so transitions are quick.
    var t = randomTrack(state.station, state.current && state.current.id);
    if (!t) return;
    try { fetch(t.file, { cache: "force-cache" }).catch(function () {}); } catch (e) {}
  }

  function tuneIn() {
    state.on = true;
    state.sinceBumper = 0;
    state.nextBumperAt = rollBumperGap();
    updateTransportUI();
    var track = randomTrack(state.station, null);
    playTagThen(track);
  }

  function tuneOff() {
    state.on = false;
    state.token++;
    state.kind = null;
    state.pendingTrack = null;
    try { audio.pause(); } catch (e) {}
    audio.removeAttribute("src");
    try { audio.load(); } catch (e) {}
    updateTransportUI();
    showStandby();
    resetEq();
    setMediaMetadata(null);
    setPlaybackState("none");
  }

  function skip() {
    if (!state.on) return;
    var exclude = state.current ? state.current.id : null;
    if (state.kind === "tag" && state.pendingTrack) {
      // Skipping a bumper goes straight to a random track (not the previous one).
      playTrack(randomTrack(state.station, exclude));
      return;
    }
    playTrack(randomTrack(state.station, exclude));
  }

  function selectStation(id) {
    if (id === state.station) return;
    state.station = id;
    updateStationUI();
    if (state.on) {
      // Switching discs while on air tunes straight into a random track on the new station.
      state.sinceBumper = 0;
      state.nextBumperAt = rollBumperGap();
      playTrack(randomTrack(state.station, null));
    } else {
      showStandby();
    }
  }

  function onEnded() {
    if (!state.on) return;
    if (state.kind === "tag") {
      playTrack(state.pendingTrack || randomTrack(state.station, state.current && state.current.id));
      return;
    }
    // Automatic track transition.
    state.sinceBumper++;
    var next = randomTrack(state.station, state.current && state.current.id);
    if (state.sinceBumper >= state.nextBumperAt && data.tags.length) {
      state.sinceBumper = 0;
      state.nextBumperAt = rollBumperGap();
      playTagThen(next);
    } else {
      playTrack(next);
    }
  }

  function onError() {
    if (!state.on) return;
    // If a file fails, move to another random track on this station.
    if (state.kind === "tag") { playTrack(state.pendingTrack || randomTrack(state.station, null)); return; }
    var next = randomTrack(state.station, state.current && state.current.id);
    if (next && (!state.current || next.id !== state.current.id)) playTrack(next);
  }

  // ---------- Equalizer ----------
  var actx = null, analyser = null, freq = null, eqRaf = 0;
  function setupAnalyser() {
    if (actx) { if (actx.state === "suspended") actx.resume().catch(function () {}); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    // iOS routes media-element audio through Web Audio unreliably (silent output / mute switch),
    // so iPhones and iPads keep native playback and use the animated fallback bars.
    var iOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!AC || iOS) return;
    try {
      actx = new AC();
      var src = actx.createMediaElementSource(audio);
      analyser = actx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.75;
      src.connect(analyser);
      analyser.connect(actx.destination);
      freq = new Uint8Array(analyser.frequencyBinCount);
      if (actx.state === "suspended") actx.resume().catch(function () {});
    } catch (e) { actx = null; analyser = null; }
  }
  function resetEq() {
    if (eqRaf) cancelAnimationFrame(eqRaf);
    eqRaf = 0;
    eqBars.forEach(function (b) { b.style.height = ""; });
  }
  function drawEq() {
    if (!state.on) { resetEq(); return; }
    if (analyser) {
      analyser.getByteFrequencyData(freq);
      for (var i = 0; i < eqBars.length; i++) {
        var v = freq[Math.min(freq.length - 1, i + 1)] / 255;
        eqBars[i].style.height = Math.max(10, Math.round(v * 100)) + "%";
      }
    } else {
      var t = performance.now() / 1000;
      var playing = !audio.paused;
      for (var j = 0; j < eqBars.length; j++) {
        var h = playing ? 20 + 70 * Math.abs(Math.sin(t * (2.2 + j * 0.37) + j)) * (0.5 + 0.5 * Math.sin(t * 1.3 + j)) : 12;
        eqBars[j].style.height = Math.round(h) + "%";
      }
    }
    eqRaf = requestAnimationFrame(drawEq);
  }

  // ---------- Volume ----------
  function applyVolume() {
    var v = Math.max(0, Math.min(100, Number(volume.value) || 0));
    audio.volume = v / 100;
    volumeValue.textContent = String(v);
    try { localStorage.setItem("blank-radio-volume", String(v)); } catch (e) {}
  }
  try {
    var saved = localStorage.getItem("blank-radio-volume");
    if (saved !== null && saved !== "" && isFinite(Number(saved))) volume.value = String(Math.max(0, Math.min(100, Number(saved))));
  } catch (e) {}

  // ---------- Wire up ----------
  btnTune.addEventListener("click", function () {
    setupAnalyser();
    if (state.on) { tuneOff(); } else { tuneIn(); if (!eqRaf) drawEq(); }
  });
  btnSkip.addEventListener("click", skip);
  volume.addEventListener("input", applyVolume);
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("error", onError);
  audio.addEventListener("timeupdate", updateTime);
  audio.addEventListener("loadedmetadata", updateTime);
  audio.addEventListener("play", function () { if (state.on && !eqRaf) drawEq(); if (state.on) setPlaybackState("playing"); });
  setupMediaSessionHandlers();

  document.addEventListener("keydown", function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === "ArrowRight" && state.on) { e.preventDefault(); skip(); }
  });

  renderStations();
  updateStationUI();
  updateTransportUI();
  showStandby();
  applyVolume();

  // Expose a tiny debug hook for verification (read-only state snapshot).
  window.BLANK_RADIO_STATE = function () {
    return { on: state.on, station: state.station, kind: state.kind, track: state.current ? state.current.id : null, sinceBumper: state.sinceBumper, nextBumperAt: state.nextBumperAt, src: audio.getAttribute("src"), paused: audio.paused };
  };
})();
