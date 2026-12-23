/* Blank Radio: unified Credits & Licenses page renderer. */
(function () {
  "use strict";

  function fmtDur(sec) {
    if (!isFinite(sec) || sec <= 0) return "—";
    var m = Math.floor(sec / 60);
    var s = Math.round(sec % 60);
    if (s === 60) { m += 1; s = 0; }
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function cell(tag, text, label) {
    var td = document.createElement(tag);
    if (label) td.setAttribute("data-label", label);
    td.textContent = text;
    return td;
  }

  function mount() {
    var data = window.BLANK_RADIO || { tracks: [] };
    var root = document.getElementById("credits-stations");
    if (!root) return;
    root.innerHTML = "";

    var tracks = Array.isArray(data.tracks) ? data.tracks : [];
    var sec = document.createElement("section");
    sec.className = "credits-station";

    var head = document.createElement("div");
    head.className = "credits-station-head";
    var h2 = document.createElement("h2");
    h2.className = "credits-station-name";
    var no = document.createElement("span");
    no.textContent = "UNIFIED STREAM";
    h2.appendChild(no);
    h2.appendChild(document.createTextNode("BLANK RADIO"));
    head.appendChild(h2);
    var vibe = document.createElement("p");
    vibe.className = "credits-station-vibe";
    vibe.textContent = tracks.length + " full-length open-licensed video game OST tracks";
    head.appendChild(vibe);
    sec.appendChild(head);

    var table = document.createElement("table");
    table.className = "credits-table";
    var thead = document.createElement("thead");
    var hr = document.createElement("tr");
    ["Title", "Game", "Artist", "Length", "BPM", "License"].forEach(function (h) {
      hr.appendChild(cell("th", h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);

    var tbody = document.createElement("tbody");
    tracks.forEach(function (t) {
      var tr = document.createElement("tr");
      tr.appendChild(cell("td", t.title));
      tr.appendChild(cell("td", t.game, "Game"));
      tr.appendChild(cell("td", t.artist, "Artist"));
      tr.appendChild(cell("td", fmtDur(t.durationSec || t.duration), "Length"));
      tr.appendChild(cell("td", t.bpm ? Math.round(t.bpm) + " BPM" : "—", "BPM"));
      var lic = document.createElement("td");
      lic.setAttribute("data-label", "License");
      var chip = document.createElement("span");
      chip.className = "lic-chip";
      chip.textContent = t.license;
      lic.appendChild(chip);
      tr.appendChild(lic);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    sec.appendChild(table);
    root.appendChild(sec);

    var total = document.getElementById("credits-total");
    if (total) total.textContent = tracks.length + " verified video game tracks · 6 Virelai DJ tags";
  }

  window.BLANK_CREDITS = { mount: mount };
})();
