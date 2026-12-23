/* Blank Night Mode (default) + Frost Light Mode toggle, plus independent Sei (生) / Sai (再) character swap. */
(function () {
  "use strict";
  var KEY = "blank-theme";
  var CHAR_KEY = "blank-character";
  var root = document.documentElement;
  var DARK_COLOR = "#070D11";
  var LIGHT_COLOR = "#EEF6F8";

  function current() {
    return root.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function savedCharacter() {
    try {
      var v = localStorage.getItem(CHAR_KEY);
      if (v === "sei" || v === "sai") return v;
    } catch (e) {}
    return null;
  }

  function getCharacter() {
    var saved = savedCharacter();
    if (saved) return saved;
    var attr = root.dataset && root.dataset.character;
    if (attr === "sei" || attr === "sai") return attr;
    return current() === "light" ? "sai" : "sei";
  }

  function syncMeta(theme) {
    var tc = document.querySelector('meta[name="theme-color"]');
    var cs = document.querySelector('meta[name="color-scheme"]');
    if (tc) tc.setAttribute("content", theme === "light" ? LIGHT_COLOR : DARK_COLOR);
    if (cs) cs.setAttribute("content", theme === "light" ? "light" : "dark");
  }

  function syncButtons(theme) {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    var label = theme === "light" ? "Switch to Night dark mode" : "Switch to Frost light mode";
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
      b.setAttribute("aria-label", label);
      b.setAttribute("title", label);
    }
  }

  function syncCharButtons(character) {
    var isSai = character === "sai";
    var label = isSai ? "Swap to Sei (all-white)" : "Swap to Sai (black & teal)";
    var btns = document.querySelectorAll("[data-char-swap]");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.setAttribute("aria-pressed", isSai ? "true" : "false");
      b.setAttribute("aria-label", label);
      b.setAttribute("title", label);
      b.setAttribute("data-active", character);
    }
  }

  function syncCharLabels(character) {
    var isSai = character === "sai";
    var name = isSai ? "Sai" : "Sei";
    var kanji = isSai ? "再" : "生";
    var dj = isSai ? "DJ SAI · P2" : "DJ SEI · P2";

    var names = document.querySelectorAll("[data-char-name]");
    for (var i = 0; i < names.length; i++) names[i].textContent = name;

    var kanjis = document.querySelectorAll("[data-char-kanji]");
    for (var j = 0; j < kanjis.length; j++) kanjis[j].textContent = kanji;

    var djs = document.querySelectorAll("[data-char-dj]");
    for (var k = 0; k < djs.length; k++) djs[k].textContent = dj;
  }

  function swapPicture(pic, character) {
    if (!pic) return;
    var img = pic.querySelector("img");
    var sources = pic.querySelectorAll("source");
    var want = character === "sai" ? "light" : "night";
    for (var i = 0; i < sources.length; i++) {
      var s = sources[i];
      var val = s.getAttribute("data-" + want);
      if (val && s.getAttribute("srcset") !== val) s.setAttribute("srcset", val);
    }
    if (img) {
      var src = img.getAttribute("data-" + want);
      var set = img.getAttribute("data-" + want + "-srcset");
      if (src && img.getAttribute("src") !== src) img.setAttribute("src", src);
      if (set && img.getAttribute("srcset") !== set) img.setAttribute("srcset", set);
      var altVal = img.getAttribute("data-alt-" + want);
      if (altVal) img.setAttribute("alt", altVal);
    }
  }

  function swapHero(character) {
    var pics = document.querySelectorAll("[data-hero-picture], [data-sai-picture]");
    for (var k = 0; k < pics.length; k++) swapPicture(pics[k], character);
  }

  function applyCharacter(character, save, notify) {
    var ch = character === "sai" ? "sai" : "sei";
    var prev = root.dataset.character;
    root.dataset.character = ch;
    if (save) {
      try { localStorage.setItem(CHAR_KEY, ch); } catch (e) {}
    }
    syncCharLabels(ch);
    syncCharButtons(ch);
    swapHero(ch);
    if (notify !== false && prev !== ch) {
      try {
        window.dispatchEvent(new CustomEvent("blank:characterchange", { detail: { character: ch } }));
      } catch (e) {}
    }
  }

  function apply(theme, save) {
    root.setAttribute("data-theme", theme);
    if (save) {
      try { localStorage.setItem(KEY, theme); } catch (e) {}
    }
    syncMeta(theme);
    syncButtons(theme);
    var saved = savedCharacter();
    var ch = saved || (theme === "light" ? "sai" : "sei");
    applyCharacter(ch, false, true);
  }

  function rebind() {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].__blankThemeBound) continue;
      buttons[i].__blankThemeBound = true;
      buttons[i].addEventListener("click", function () {
        apply(current() === "light" ? "dark" : "light", true);
      });
    }
    var charBtns = document.querySelectorAll("[data-char-swap]");
    for (var j = 0; j < charBtns.length; j++) {
      if (charBtns[j].__blankCharBound) continue;
      charBtns[j].__blankCharBound = true;
      charBtns[j].addEventListener("click", function () {
        applyCharacter(getCharacter() === "sei" ? "sai" : "sei", true, true);
      });
    }
    apply(current(), false);
  }

  window.addEventListener("storage", function (e) {
    if (e.key === KEY) apply(e.newValue === "light" ? "light" : "dark", false);
    if (e.key === CHAR_KEY) {
      var ch = (e.newValue === "sei" || e.newValue === "sai") ? e.newValue : (current() === "light" ? "sai" : "sei");
      applyCharacter(ch, false, true);
    }
  });

  window.BlankCharacter = {
    get: getCharacter,
    set: function (ch) { applyCharacter(ch, true, true); },
    toggle: function () { applyCharacter(getCharacter() === "sei" ? "sai" : "sei", true, true); }
  };
  window.BLANK_THEME = { current: current, apply: apply, rebind: rebind };

  /* Set data-character immediately before DOMContentLoaded so CSS & scripts see it on boot */
  root.dataset.character = getCharacter();

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", rebind);
  else rebind();
})();
