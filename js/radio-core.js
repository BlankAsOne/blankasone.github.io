/* Blank Radio Core: persistent singleton unified audio engine, minimalist miniplayer,
   no-repeat Fisher-Yates shuffle bag, 6 Virelai DJ tags (random 1-2 song cadence),
   20% autoplay + gesture unlock, Web Audio beat analyser, and zero-skip PJAX soft router. */
(function () {
  "use strict";
  if (window.BLANK_RADIO_CORE) return;

  var VOL_KEY = "blank-radio-vol-v2";
  var DEFAULT_VOL = 0.20;
  var data = window.BLANK_RADIO || { tracks: [], tags: [] };
  var tracks = Array.isArray(data.tracks) ? data.tracks.slice() : [];
  var tags = Array.isArray(data.tags) ? data.tags.slice() : [];

  function randInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    if (window.crypto && window.crypto.getRandomValues) {
      var buf = new Uint32Array(1);
      var limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
      var x;
      do {
        window.crypto.getRandomValues(buf);
        x = buf[0];
      } while (x >= limit);
      return x % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  function shuffleBag(items, avoidFirstId) {
    var arr = items.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    if (avoidFirstId && arr.length > 1 && arr[0].id === avoidFirstId) {
      var swapIdx = 1 + randInt(arr.length - 1);
      var t = arr[0];
      arr[0] = arr[swapIdx];
      arr[swapIdx] = t;
    }
    return arr;
  }

  function savedVolume() {
    try {
      var raw = localStorage.getItem(VOL_KEY);
      if (raw !== null) {
        var n = parseFloat(raw);
        if (!isNaN(n) && n >= 0 && n <= 1) return n;
      }
    } catch (e) {}
    return DEFAULT_VOL;
  }

  function storeVolume(v) {
    try { localStorage.setItem(VOL_KEY, String(Math.round(v * 100) / 100)); } catch (e) {}
  }

  function resolveAudioUrl(rel) {
    if (!rel) return "";
    if (/^https?:\/\/|^\//.test(rel)) return rel;
    return "/radio/" + rel.replace(/^\.?\//, "");
  }

  // Persistent <audio> outside #pjax-root
  var audio = document.getElementById("blank-radio-audio");
  if (!audio) {
    audio = document.createElement("audio");
    audio.id = "blank-radio-audio";
    audio.preload = "auto";
    audio.setAttribute("playsinline", "");
    audio.crossOrigin = "anonymous";
    document.body.appendChild(audio);
  }

  // Engine state
  var state = {
    trackQueue: [],
    tagQueue: [],
    currentTrack: null,
    currentTag: null,
    lastTrackId: null,
    lastTagId: null,
    kind: "track", // "track" | "tag"
    playing: false,
    awaitingGesture: false,
    userPaused: false,
    volume: savedVolume(),
    muted: false,
    songsSinceTag: 0,
    nextTagAfter: 1 + randInt(2), // 1 or 2 songs
    playedInCycle: 0
  };
  audio.volume = state.volume;

  // Web Audio analyser (lazy init on play/gesture)
  var audioCtx = null;
  var analyser = null;
  var freqData = null;
  var mediaSrc = null;

  function ensureAnalyser() {
    if (audioCtx) {
      if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
      return;
    }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      audioCtx = new Ctx();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      mediaSrc = audioCtx.createMediaElementSource(audio);
      mediaSrc.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch (e) {
      audioCtx = null;
      analyser = null;
    }
  }

  var listeners = [];
  function emit() {
    syncMiniplayer();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](getSnapshot()); } catch (e) {}
    }
  }

  function nextTrackFromBag() {
    if (!tracks.length) return null;
    if (!state.trackQueue.length) {
      state.trackQueue = shuffleBag(tracks, state.lastTrackId);
      state.playedInCycle = 0;
    }
    var t = state.trackQueue.shift();
    state.lastTrackId = t.id;
    state.playedInCycle += 1;
    return t;
  }

  function nextTagFromBag() {
    if (!tags.length) return null;
    if (!state.tagQueue.length) {
      state.tagQueue = shuffleBag(tags, state.lastTagId);
    }
    var tg = state.tagQueue.shift();
    state.lastTagId = tg.id;
    return tg;
  }

  function updateMediaSession() {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      var art = [{ src: "/assets/og.jpg", sizes: "1200x630", type: "image/jpeg" }];
      if (state.kind === "tag" && state.currentTag) {
        var djName = document.documentElement.getAttribute("data-theme") === "light" ? "DJ Sai" : "DJ Sei";
        navigator.mediaSession.metadata = new MediaMetadata({
          title: "Virelai: " + state.currentTag.name,
          artist: djName,
          album: "Blank Radio",
          artwork: art
        });
      } else if (state.currentTrack) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: state.currentTrack.title,
          artist: state.currentTrack.game + " — " + state.currentTrack.artist,
          album: state.currentTrack.album || state.currentTrack.game,
          artwork: art
        });
      }
    } catch (e) {}
  }

  function loadAndPlay(url, attemptPlay) {
    if (!url) return;
    if (audio.getAttribute("data-src") !== url) {
      audio.setAttribute("data-src", url);
      audio.src = url;
    }
    if (!attemptPlay) {
      emit();
      return;
    }
    ensureAnalyser();
    var p = audio.play();
    if (p && typeof p.then === "function") {
      p.then(function () {
        state.playing = true;
        state.awaitingGesture = false;
        state.userPaused = false;
        removeGestureUnlock();
        emit();
      }).catch(function () {
        state.playing = false;
        if (!state.userPaused) {
          state.awaitingGesture = true;
          armGestureUnlock();
        }
        emit();
      });
    } else {
      state.playing = !audio.paused;
      emit();
    }
  }

  function playTrack(track, shouldPlay) {
    if (!track) return;
    state.kind = "track";
    state.currentTrack = track;
    state.currentTag = null;
    updateMediaSession();
    loadAndPlay(resolveAudioUrl(track.file), shouldPlay !== false);
  }

  function playTag(tag) {
    if (!tag) return false;
    state.kind = "tag";
    state.currentTag = tag;
    updateMediaSession();
    loadAndPlay(resolveAudioUrl(tag.file), true);
    return true;
  }

  function shuffleNext() {
    state.userPaused = false;
    state.awaitingGesture = false;
    removeGestureUnlock();
    var t = nextTrackFromBag();
    playTrack(t, true);
  }

  function togglePlay() {
    removeGestureUnlock();
    if (!state.currentTrack && tracks.length) {
      shuffleNext();
      return;
    }
    if (!audio.paused && state.playing) {
      state.userPaused = true;
      state.playing = false;
      state.awaitingGesture = false;
      audio.pause();
      emit();
    } else {
      state.userPaused = false;
      state.awaitingGesture = false;
      ensureAnalyser();
      var p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          state.playing = true;
          emit();
        }).catch(function () {
          state.playing = false;
          emit();
        });
      }
    }
  }

  function setVolume(v) {
    var clamped = Math.max(0, Math.min(1, Number(v)));
    if (isNaN(clamped)) return;
    state.volume = clamped;
    if (clamped > 0) state.muted = false;
    audio.muted = state.muted;
    audio.volume = clamped;
    storeVolume(clamped);
    emit();
  }

  function toggleMute() {
    state.muted = !state.muted;
    audio.muted = state.muted;
    emit();
  }

  // Track ended -> randomly trigger a Virelai DJ tag every 1 or 2 songs, else next track from no-repeat bag
  audio.addEventListener("ended", function () {
    if (state.kind === "tag") {
      var nextT = nextTrackFromBag();
      playTrack(nextT, true);
      return;
    }
    state.songsSinceTag += 1;
    if (tags.length && state.songsSinceTag >= state.nextTagAfter) {
      state.songsSinceTag = 0;
      state.nextTagAfter = 1 + randInt(2); // 1 or 2 songs
      var tg = nextTagFromBag();
      if (tg && playTag(tg)) return;
    }
    var t = nextTrackFromBag();
    playTrack(t, true);
  });

  audio.addEventListener("play", function () {
    state.playing = true;
    state.awaitingGesture = false;
    emit();
  });

  audio.addEventListener("pause", function () {
    if (!audio.ended) {
      state.playing = false;
      emit();
    }
  });

  audio.addEventListener("error", function () {
    // Recover gracefully if a track fails to load
    if (state.playing && tracks.length > 1) {
      window.setTimeout(function () { shuffleNext(); }, 350);
    }
  });

  // Silent one-time gesture unlock when browser blocks autoplay on open
  var gestureArmed = false;
  function onFirstGesture() {
    if (!state.awaitingGesture || state.userPaused) {
      removeGestureUnlock();
      return;
    }
    removeGestureUnlock();
    state.awaitingGesture = false;
    ensureAnalyser();
    if (!state.currentTrack && tracks.length) {
      playTrack(nextTrackFromBag(), true);
    } else {
      audio.play().then(function () {
        state.playing = true;
        emit();
      }).catch(function () {
        state.awaitingGesture = true;
        armGestureUnlock();
      });
    }
  }

  function armGestureUnlock() {
    if (gestureArmed) return;
    gestureArmed = true;
    window.addEventListener("pointerdown", onFirstGesture, true);
    window.addEventListener("keydown", onFirstGesture, true);
    window.addEventListener("click", onFirstGesture, true);
  }

  function removeGestureUnlock() {
    if (!gestureArmed) return;
    gestureArmed = false;
    window.removeEventListener("pointerdown", onFirstGesture, true);
    window.removeEventListener("keydown", onFirstGesture, true);
    window.removeEventListener("click", onFirstGesture, true);
  }

  // Media Session controls
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", function () { if (audio.paused) togglePlay(); });
      navigator.mediaSession.setActionHandler("pause", function () { if (!audio.paused) togglePlay(); });
      navigator.mediaSession.setActionHandler("nexttrack", function () { shuffleNext(); });
    } catch (e) {}
  }

  function getAudioLevels() {
    if (!analyser || !freqData || audio.paused) {
      return { bass: 0, mid: 0, energy: 0, bars: null };
    }
    analyser.getByteFrequencyData(freqData);
    var bassSum = 0;
    for (var i = 0; i < 7; i++) bassSum += freqData[i];
    var midSum = 0;
    for (var j = 7; j < 26; j++) midSum += freqData[j];
    var bass = bassSum / (7 * 255);
    var mid = midSum / (19 * 255);
    return {
      bass: bass,
      mid: mid,
      energy: Math.min(1, bass * 0.65 + mid * 0.35),
      bars: freqData
    };
  }

  function getBeatState() {
    var t = state.currentTrack;
    var ct = audio.currentTime || 0;
    var dur = (audio.duration && isFinite(audio.duration)) ? audio.duration : (t ? (t.durationSec || t.duration || 0) : 0);
    var bpm = (t && t.bpm) ? t.bpm : 118;
    var offset = (t && typeof t.beatOffsetSec === "number") ? t.beatOffsetSec : 0;
    var beatFloat = ((ct - offset) * bpm) / 60;
    var beatPhase = ((beatFloat % 1) + 1) % 1;
    var halfPhase = (((beatFloat / 2) % 1) + 1) % 1;
    var barPhase = (((beatFloat / 4) % 1) + 1) % 1;
    return {
      playing: state.playing && !audio.paused,
      awaitingGesture: state.awaitingGesture,
      kind: state.kind,
      track: t,
      tag: state.currentTag,
      currentTime: ct,
      duration: dur,
      bpm: bpm,
      danceStyle: (t && t.danceStyle) ? t.danceStyle : "groove",
      beatFloat: beatFloat,
      beatPhase: beatPhase,
      halfPhase: halfPhase,
      barPhase: barPhase
    };
  }

  function getSnapshot() {
    return {
      playing: state.playing && !audio.paused,
      awaitingGesture: state.awaitingGesture,
      kind: state.kind,
      track: state.currentTrack,
      tag: state.currentTag,
      volume: state.volume,
      muted: state.muted,
      trackCount: tracks.length,
      tagCount: tags.length,
      queueRemaining: state.trackQueue.length,
      playedInCycle: state.playedInCycle
    };
  }

  // ---------- Minimalist Persistent Miniplayer ----------
  var mini = { root: null, play: null, title: null, sub: null, shuffle: null, mute: null, range: null, radioLink: null };

  function buildMiniplayer() {
    if (mini.root) return;
    var bar = document.createElement("aside");
    bar.id = "blank-miniplayer";
    bar.className = "blank-mini";
    bar.setAttribute("aria-label", "Blank Radio miniplayer");
    bar.setAttribute("data-state", "idle");

    var playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "mini-btn mini-play";
    playBtn.id = "mini-play";
    playBtn.setAttribute("aria-label", "Play or pause Blank Radio");
    playBtn.innerHTML = '<span class="mini-play-ico" aria-hidden="true"></span>';
    playBtn.addEventListener("click", function (e) { e.stopPropagation(); togglePlay(); });

    var meta = document.createElement("div");
    meta.className = "mini-meta";
    var titleRow = document.createElement("div");
    titleRow.className = "mini-title-row";
    var dot = document.createElement("span");
    dot.className = "mini-dot";
    dot.setAttribute("aria-hidden", "true");
    var title = document.createElement("span");
    title.className = "mini-title";
    title.id = "mini-title";
    title.textContent = "BLANK RADIO";
    titleRow.appendChild(dot);
    titleRow.appendChild(title);
    var sub = document.createElement("span");
    sub.className = "mini-sub";
    sub.id = "mini-sub";
    sub.textContent = "Loading stream…";
    meta.appendChild(titleRow);
    meta.appendChild(sub);

    var shuffleBtn = document.createElement("button");
    shuffleBtn.type = "button";
    shuffleBtn.className = "mini-btn mini-shuffle";
    shuffleBtn.id = "mini-shuffle";
    shuffleBtn.textContent = "SHUFFLE";
    shuffleBtn.addEventListener("click", function (e) { e.stopPropagation(); shuffleNext(); });

    var volWrap = document.createElement("div");
    volWrap.className = "mini-vol";
    var muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "mini-btn mini-mute";
    muteBtn.id = "mini-mute";
    muteBtn.setAttribute("aria-label", "Mute or unmute");
    muteBtn.textContent = "🔊";
    muteBtn.addEventListener("click", function (e) { e.stopPropagation(); toggleMute(); });

    var range = document.createElement("input");
    range.type = "range";
    range.className = "mini-range";
    range.id = "mini-volume";
    range.min = "0";
    range.max = "100";
    range.step = "1";
    range.value = String(Math.round(state.volume * 100));
    range.setAttribute("aria-label", "Miniplayer volume");
    range.addEventListener("input", function () { setVolume(Number(range.value) / 100); });
    volWrap.appendChild(muteBtn);
    volWrap.appendChild(range);

    var radioLink = document.createElement("a");
    radioLink.className = "mini-btn mini-link";
    radioLink.id = "mini-radio-link";
    radioLink.href = "/radio/";
    radioLink.textContent = "RADIO";

    bar.appendChild(playBtn);
    bar.appendChild(meta);
    bar.appendChild(shuffleBtn);
    bar.appendChild(volWrap);
    bar.appendChild(radioLink);

    document.body.appendChild(bar);
    mini = { root: bar, play: playBtn, title: title, sub: sub, shuffle: shuffleBtn, mute: muteBtn, range: range, radioLink: radioLink };
  }

  function syncMiniplayer() {
    if (!mini.root) return;
    var playing = state.playing && !audio.paused;
    mini.root.setAttribute("data-state", playing ? "playing" : (state.awaitingGesture ? "awaiting" : "paused"));
    mini.play.setAttribute("aria-pressed", playing ? "true" : "false");
    mini.play.setAttribute("aria-label", playing ? "Pause Blank Radio" : "Play Blank Radio");

    var pct = Math.round(state.volume * 100);
    if (document.activeElement !== mini.range) mini.range.value = String(pct);
    mini.mute.textContent = (state.muted || pct === 0) ? "🔇" : "🔊";

    if (state.kind === "tag" && state.currentTag) {
      mini.title.textContent = "DJ DROP · " + state.currentTag.name;
      mini.sub.textContent = "Blank Radio · Virelai on the deck";
    } else if (state.currentTrack) {
      mini.title.textContent = state.currentTrack.title;
      if (state.awaitingGesture) {
        mini.sub.textContent = state.currentTrack.game + " · Tap anywhere to start (" + pct + "%)";
      } else {
        mini.sub.textContent = state.currentTrack.game + " · " + state.currentTrack.artist;
      }
    }
  }

  // ---------- Seamless PJAX Soft Router ----------
  function isInternalSoftRoute(url) {
    if (url.origin !== location.origin) return false;
    var p = url.pathname;
    return p === "/" || p === "/index.html" || p === "/radio/" || p === "/radio" || p === "/radio/index.html" || p === "/radio/credits.html";
  }

  function mountCurrentView() {
    if (window.BLANK_THEME && window.BLANK_THEME.rebind) window.BLANK_THEME.rebind();
    if (document.getElementById("hall-grid") && window.BLANK_HALL_APP && window.BLANK_HALL_APP.mount) {
      window.BLANK_HALL_APP.mount();
    }
    if (document.getElementById("deck") && window.BLANK_RADIO_VIEW && window.BLANK_RADIO_VIEW.mount) {
      window.BLANK_RADIO_VIEW.mount();
    }
    if (document.getElementById("credits-stations") && window.BLANK_CREDITS && window.BLANK_CREDITS.mount) {
      window.BLANK_CREDITS.mount();
    }
    syncMiniplayer();
  }

  function unmountCurrentView() {
    if (window.BLANK_HALL_APP && window.BLANK_HALL_APP.unmount) window.BLANK_HALL_APP.unmount();
    if (window.BLANK_RADIO_VIEW && window.BLANK_RADIO_VIEW.unmount) window.BLANK_RADIO_VIEW.unmount();
  }

  var navToken = 0;
  function softNavigate(targetUrl, pushHistory) {
    var url = new URL(targetUrl, location.href);
    // Same document hash navigation: just scroll smoothly
    if (url.pathname === location.pathname && url.search === location.search) {
      if (pushHistory && url.hash !== location.hash) {
        history.pushState({ url: url.href }, "", url.href);
      }
      if (url.hash) {
        var el = document.querySelector(url.hash);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    var token = ++navToken;
    fetch(url.pathname + url.search, { credentials: "same-origin" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (html) {
        if (token !== navToken) return;
        var doc = new DOMParser().parseFromString(html, "text/html");
        var nextRoot = doc.getElementById("pjax-root");
        var curRoot = document.getElementById("pjax-root");
        if (!nextRoot || !curRoot) {
          location.href = url.href;
          return;
        }
        unmountCurrentView();
        if (pushHistory) {
          history.pushState({ url: url.href }, "", url.href);
        }
        document.title = doc.title || document.title;
        document.body.className = doc.body.className;
        curRoot.innerHTML = nextRoot.innerHTML;
        mountCurrentView();
        if (url.hash) {
          var target = document.querySelector(url.hash);
          if (target) target.scrollIntoView({ behavior: "auto" });
          else window.scrollTo(0, 0);
        } else {
          window.scrollTo(0, 0);
        }
      })
      .catch(function () {
        location.href = url.href;
      });
  }

  function bindRouter() {
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      var href = a.getAttribute("href");
      if (!href || href.indexOf("mailto:") === 0 || href.indexOf("javascript:") === 0) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (!isInternalSoftRoute(url)) return;
      if (url.pathname === location.pathname && url.hash && url.hash.indexOf("#feat-") === 0) return;
      e.preventDefault();
      softNavigate(url.href, true);
    });

    window.addEventListener("popstate", function () {
      softNavigate(location.href, false);
    });
  }

  window.BLANK_RADIO_CORE = {
    audio: audio,
    tracks: tracks,
    tags: tags,
    togglePlay: togglePlay,
    shuffleNext: shuffleNext,
    setVolume: setVolume,
    toggleMute: toggleMute,
    getSnapshot: getSnapshot,
    getBeatState: getBeatState,
    getAudioLevels: getAudioLevels,
    navigate: function (href) { softNavigate(href, true); },
    subscribe: function (fn) {
      listeners.push(fn);
      fn(getSnapshot());
      return function () {
        var idx = listeners.indexOf(fn);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    }
  };

  function boot() {
    buildMiniplayer();
    bindRouter();
    mountCurrentView();
    // Autoplay on open at 20% volume (or saved volume) with silent gesture fallback
    if (tracks.length && !state.currentTrack) {
      playTrack(nextTrackFromBag(), true);
    }
    syncMiniplayer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
