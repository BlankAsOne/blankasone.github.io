/* Blank theme toggle. Night is the default; Frost is the original light scheme.
   The choice is saved in localStorage "blank-theme" so it follows visitors across
   the Hall of Feats, Radio and Credits pages. The inline script in <head> applies
   the saved theme before first paint (no flash). */
(function () {
  "use strict";
  var KEY = "blank-theme";
  var root = document.documentElement;

  function current() {
    return root.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function syncMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#EEF6F8" : "#070D11");
    var scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute("content", theme === "light" ? "light" : "dark");
  }

  function syncButtons(theme) {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
      b.setAttribute("aria-label", theme === "light" ? "Switch to Night mode" : "Switch to Frost light mode");
      b.setAttribute("title", theme === "light" ? "Switch to Night mode" : "Switch to Frost light mode");
    }
  }

  function apply(theme, save) {
    root.setAttribute("data-theme", theme);
    if (save) {
      try { localStorage.setItem(KEY, theme); } catch (e) {}
    }
    syncMeta(theme);
    syncButtons(theme);
    swapHero(theme);
  }

  /* Hero art: Night shows all-white Saisei on the dark backdrop; Frost shows the original black-and-teal Saisei. */
  function swapHero(theme) {
    var pics = document.querySelectorAll("[data-hero-picture], [data-sai-picture]");
    for (var k = 0; k < pics.length; k++) swapPicture(pics[k], theme);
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
    }
  }

  function init() {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function () {
        apply(current() === "light" ? "dark" : "light", true);
      });
    }
    apply(current(), false);
  }

  window.addEventListener("storage", function (e) {
    if (e.key === KEY) apply(e.newValue === "light" ? "light" : "dark", false);
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
