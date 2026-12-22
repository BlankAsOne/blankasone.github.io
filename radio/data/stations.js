// Blank Radio: station and track catalog.
// The daily radio drop appends new verified tracks to TRACKS below. Nothing else needs to change.
// Each track: { id, game, album, title, artist, license, station, file, duration }
//   station: "feats" | "studio" | "drive"
//   file:    path relative to /radio/
//   duration: seconds (number)
(function () {
  "use strict";

  var STATIONS = [
    { id: "feats",  disc: "01", name: "FEATS FM",       vibe: "Battle / boss / action" },
    { id: "studio", disc: "02", name: "STUDIO FM",      vibe: "Chill / menu / overworld" },
    { id: "drive",  disc: "03", name: "NIGHT DRIVE FM", vibe: "Electronic / synth / night race" }
  ];

  var TRACKS = [
    // DISC 01 · FEATS FM: intense battle, boss, combat, action, high-energy themes
    { id: "wes-battle-epic",       game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Battle Epic",          artist: "Doug Kaufman",      license: "GPL v2+",     station: "feats",  file: "audio/ost/ost-wesnoth-battle-epic.mp3",       duration: 74.1 },
    { id: "wes-frantic",           game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Frantic",              artist: "Stephen Rozanc",    license: "GPL v2+",     station: "feats",  file: "audio/ost/ost-wesnoth-frantic.mp3",           duration: 120.0 },
    { id: "wes-siege-laurelmor",   game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Siege of Laurelmor",   artist: "Doug Kaufman",      license: "GPL v2+",     station: "feats",  file: "audio/ost/ost-wesnoth-siege-of-laurelmor.mp3", duration: 120.0 },
    { id: "wes-breaking-chains",   game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Breaking the Chains",  artist: "Mattias Westlund",  license: "GPL v2+",     station: "feats",  file: "audio/ost/ost-wesnoth-breaking-the-chains.mp3", duration: 120.0 },

    // DISC 02 · STUDIO FM: chill, menu, town, overworld, acoustic, calm orchestral, ambient
    { id: "wes-main-menu",         game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Main Menu",            artist: "Aleksi Aubry-Carlson", license: "GPL v2+",  station: "studio", file: "audio/ost/ost-wesnoth-main-menu.mp3",         duration: 51.7 },
    { id: "wes-elvish-theme",      game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Elvish Theme",         artist: "Doug Kaufman",      license: "GPL v2+",     station: "studio", file: "audio/ost/ost-wesnoth-elvish-theme.mp3",      duration: 120.0 },
    { id: "wes-traveling-minstrels", game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Traveling Minstrels", artist: "Mattias Westlund", license: "GPL v2+",     station: "studio", file: "audio/ost/ost-wesnoth-traveling-minstrels.mp3", duration: 120.0 },
    { id: "wes-silvan-sanctuary",  game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Silvan Sanctuary",     artist: "Mattias Westlund",  license: "GPL v2+",     station: "studio", file: "audio/ost/ost-wesnoth-silvan-sanctuary.mp3",  duration: 120.0 },
    { id: "wes-transience",        game: "Battle for Wesnoth", album: "The Battle for Wesnoth Official Soundtrack", title: "Transience",           artist: "Aleksi Aubry-Carlson", license: "GPL v2+",  station: "studio", file: "audio/ost/ost-wesnoth-transience.mp3",        duration: 48.0 },
    { id: "stk-menu-theme",        game: "SuperTuxKart", album: "SuperTuxKart Official Soundtrack",       title: "Menu Theme",           artist: "Claude Werner (bollen)", license: "CC BY-SA 3.0", station: "studio", file: "audio/ost/ost-stk-menu-theme.mp3",       duration: 120.0 },
    { id: "stk-overworld",         game: "SuperTuxKart", album: "SuperTuxKart Official Soundtrack",       title: "Overworld",            artist: "0zone0ne",          license: "CC BY-SA 3.0", station: "studio", file: "audio/ost/ost-stk-overworld.mp3",            duration: 120.0 },

    // DISC 03 · NIGHT DRIVE FM: electronic, synth, cyber, drum-and-bass, night-race / cruising
    { id: "xon-phoenix",           game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Rising of the Phoenix", artist: "master[mind]",     license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-rising-of-the-phoenix.mp3", duration: 120.0 },
    { id: "xon-gogetem",           game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Go Get 'Em",           artist: "The Audio Monkey",  license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-gogetem.mp3",           duration: 120.0 },
    { id: "xon-heavy-metal",       game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Heavy Metal",          artist: "unfa",              license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-heavy-metal.mp3",       duration: 120.0 },
    { id: "xon-meltdown",          game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Meltdown",             artist: "SC0RP",             license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-meltdown.mp3",          duration: 75.3 },
    { id: "xon-neon",              game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Neon",                 artist: "SC0RP",             license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-neon.mp3",              duration: 120.0 },
    { id: "xon-nanite",            game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Nanite",               artist: "Archer",            license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-nanite.mp3",            duration: 120.0 },
    { id: "xon-traveler",          game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Traveler",             artist: "blkrbt",            license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-traveler.mp3",          duration: 120.0 },
    { id: "xon-kojin-smokin",      game: "Xonotic", album: "Xonotic Official Soundtrack",            title: "Kojinsmokin",          artist: "CHOOKSTA",          license: "GPL",         station: "drive",  file: "audio/ost/ost-xonotic-kojin-smokin.mp3",      duration: 120.0 },
    { id: "stk-alien-signal",      game: "SuperTuxKart", album: "SuperTuxKart Official Soundtrack",       title: "Alien Signal",         artist: "Heuchi1",           license: "CC BY-SA 4.0", station: "drive", file: "audio/ost/ost-stk-alien-signal.mp3",          duration: 120.0 },
    { id: "stk-skyvibe",           game: "SuperTuxKart", album: "SuperTuxKart Official Soundtrack",       title: "SkyVibe: High Frequency", artist: "Speedsound",     license: "CC BY-SA 3.0", station: "drive", file: "audio/ost/ost-stk-skyvibe-high-frequency.mp3", duration: 120.0 }
  ];

  // Saisei DJ station bumpers (all 6 tags)
  var TAGS = [
    { id: "signature",  name: "Signature",  file: "audio/tags/saisei-tag-01-signature.mp3" },
    { id: "on-the-deck", name: "On the Deck", file: "audio/tags/saisei-tag-02-on-the-deck.mp3" },
    { id: "blank-playback", name: "Blank Playback", file: "audio/tags/saisei-tag-03-blank-playback.mp3" },
    { id: "razor",      name: "Razor",      file: "audio/tags/saisei-tag-v2-01-razor.mp3" },
    { id: "deck-sharp", name: "Deck Sharp", file: "audio/tags/saisei-tag-v2-02-deck-sharp.mp3" },
    { id: "blank-drop", name: "Blank Drop", file: "audio/tags/saisei-tag-v2-03-blank-drop.mp3" }
  ];

  window.BLANK_RADIO = { stations: STATIONS, tracks: TRACKS, tags: TAGS };
})();
