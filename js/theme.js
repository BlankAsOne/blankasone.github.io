/* Blank Night Mode (default: Sei 生) + Frost Light Mode (Sai 再) toggle. */
(function () {
  "use strict";
  var KEY = "blank-theme";
  var root = document.documentElement;
  var DARK_COLOR = "#070D11";
  var LIGHT_COLOR = "#EEF6F8";

  function current() {
    return root.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function syncMeta(theme) {
    var tc = document.querySelector('meta[name="theme-color"]');
    var cs = document.querySelector('meta[name="color-scheme"]');
    if (tc) tc.setAttribute("content", theme === "light" ? LIGHT_COLOR : DARK_COLOR);
    if (cs) cs.setAttribute("content", theme === "light" ? "light" : "dark");
  }

  function syncButtons(theme) {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    var label = theme === "light" ? "Switch to Sei (Night dark mode)" : "Switch to Sai (Frost light mode)";
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
      b.setAttribute("aria-label", label);
      b.setAttribute("title", label);
    }
  }

  function syncCharLabels(theme) {
    var isLight = theme === "light";
    var name = isLight ? "Sai" : "Sei";
    var kanji = isLight ? "再" : "生";
    var dj = isLight ? "DJ SAI · P2" : "DJ SEI · P2";

    var names = document.querySelectorAll("[data-char-name]");
    for (var i = 0; i < names.length; i++) names[i].textContent = name;

    var kanjis = document.querySelectorAll("[data-char-kanji]");
    for (var j = 0; j < kanjis.length; j++) kanjis[j].textContent = kanji;

    var djs = document.querySelectorAll("[data-char-dj]");
    for (var k = 0; k < djs.length; k++) djs[k].textContent = dj;
  }

  function swapPicture(pic, theme) {
    if (!pic) return;
    var img = pic.querySelector("img");
    var sources = pic.querySelectorAll("source");
    var want = theme === "light" ? "light" : "night";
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

  function swapHero(theme) {
    var pics = document.querySelectorAll("[data-hero-picture], [data-sai-picture]");
    for (var k = 0; k < pics.length; k++) swapPicture(pics[k], theme);
  }

  function apply(theme, save) {
    root.setAttribute("data-theme", theme);
    if (save) {
      try { localStorage.setItem(KEY, theme); } catch (e) {}
    }
    syncMeta(theme);
    syncButtons(theme);
    syncCharLabels(theme);
    swapHero(theme);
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
    apply(current(), false);
  }

  window.addEventListener("storage", function (e) {
    if (e.key === KEY) apply(e.newValue === "light" ? "light" : "dark", false);
  });

  window.BLANK_THEME = { current: current, apply: apply, rebind: rebind };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", rebind);
  else rebind();
})();
