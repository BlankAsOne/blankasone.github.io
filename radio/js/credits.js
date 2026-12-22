// Blank Radio credits page: rendered from data/stations.js, so new tracks are credited automatically.
(function () {
  "use strict";
  var data = window.BLANK_RADIO || { stations: [], tracks: [] };
  var root = document.getElementById("credits-stations");
  if (!root) return;
  root.innerHTML = "";

  function cell(tag, text, label) {
    var el = document.createElement(tag);
    el.textContent = text;
    if (label) el.setAttribute("data-label", label);
    return el;
  }

  var known = {};
  data.stations.forEach(function (s) { known[s.id] = true; });
  var groups = data.stations.map(function (s) {
    return { station: s, tracks: data.tracks.filter(function (t) { return t.station === s.id; }) };
  });
  var other = data.tracks.filter(function (t) { return !known[t.station]; });
  if (other.length) groups.push({ station: { disc: "--", name: "OTHER", vibe: "" }, tracks: other });

  groups.forEach(function (g) {
    if (!g.tracks.length) return;
    var sec = document.createElement("section");
    sec.className = "credits-station";
    var head = document.createElement("div");
    head.className = "credits-station-head";
    var h2 = document.createElement("h2");
    h2.className = "credits-station-name";
    var no = document.createElement("span");
    no.textContent = "DISC " + g.station.disc;
    h2.appendChild(no);
    h2.appendChild(document.createTextNode(g.station.name));
    head.appendChild(h2);
    var vibe = document.createElement("p");
    vibe.className = "credits-station-vibe";
    vibe.textContent = (g.station.vibe ? g.station.vibe + " · " : "") + g.tracks.length + (g.tracks.length === 1 ? " track" : " tracks");
    head.appendChild(vibe);
    sec.appendChild(head);

    var table = document.createElement("table");
    table.className = "credits-table";
    var thead = document.createElement("thead");
    var hr = document.createElement("tr");
    ["Title", "Game", "Artist", "License"].forEach(function (h) { hr.appendChild(cell("th", h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = document.createElement("tbody");
    g.tracks.forEach(function (t) {
      var tr = document.createElement("tr");
      tr.appendChild(cell("td", t.title));
      tr.appendChild(cell("td", t.game, "Game"));
      tr.appendChild(cell("td", t.artist, "Artist"));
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
  });

  var total = document.getElementById("credits-total");
  if (total) total.textContent = data.tracks.length + " tracks · " + groups.filter(function (g) { return g.tracks.length; }).length + " stations";
})();
