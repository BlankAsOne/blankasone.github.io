/* Blank Hall of Feats: library data
   This is the only data file the Hall of Feats library reads.
   The library sorts games A-Z by title on its own, so the order in this file does not matter.

   VERIFIED ONLY. An entry shows in the Hall only when "verified" is true AND every
   required field is filled AND it has at least one proof image. Anything else is skipped.

   To add a verified game:
     1. Save its portrait cover art (2:3, e.g. 600x900) as assets/covers/<id>-<slug>.jpg
     2. Save the proof screenshots in assets/proofs/
     3. Copy the entry below, fill every field, set "verified": true
     4. Reload index.html: the cover appears in its A-Z spot and its letter lights up.

   Required: id, verified, game, feat, date, time, platform, stats, proofs[]
   Optional: cover {src, alt, width, height, disc} (a styled title capsule is drawn if missing),
             tags[] (category chips, e.g. "100% completion"), proofType, verifiedOn (YYYY-MM-DD),
             details (one or two sentences shown in the feat view).
   Image src values must start with assets/ and must not contain "..".

   IN PROGRESS (not a feat yet): an entry with "status": "in-progress" shows as a greyed-out
   disc with a water-rising hover fill. It needs id, status, game, feat, date, platform, stats,
   progress (0-100) and cover; it needs no proofs and is never counted as a verified feat.
   Optional: time, progressLabel (e.g. "10 / 15 trophies"), tags[], details.
   In-progress entries never get gold.

   cover.disc (optional): a square picture of the cover already fitted for the round disc,
   used on the disc everywhere (library, hover, press, case opening, feat view, phones).
   Use it when the plain circle crop of the cover would cut off the title or other key art.
   Leave it out and the cover is circle-cropped as usual.

   cover.case (optional): the full portrait/square game cover art shown on the FRONT of the
   closed jewel case on the shelf. Leave it out and cover.src is used. The disc inside
   (seen when the case opens and in the feat view) still uses cover.disc / cover.src.
*/
window.BLANK_HALL = {
  "feats": [
    {
      "id": "001",
      "verified": true,
      "game": "ELDEN RING NIGHTREIGN",
      "feat": "100% achievements (37/37)",
      "date": "2026-06-28",
      "time": "6:28 PM ET",
      "platform": "Steam (PC)",
      "stats": "543 hours total, as of Dec 13, 2026",
      "tags": ["Full clear", "100% achievements"],
      "proofType": "Steam achievements page screenshots, retaken Dec 22, 2026",
      "verifiedOn": "2026-12-13",
      "details": "All 37 Steam achievements unlocked. The final two, Nightreign and A Champion's Path, unlocked together.",
      "cover": {
        "src": "assets/covers/001-elden-ring-nightreign.jpg",
        "alt": "ELDEN RING NIGHTREIGN cover art.",
        "width": 600,
        "height": 900,
        "disc": "assets/covers/001-elden-ring-nightreign-disc.png",
        "case": "assets/covers/001-elden-ring-nightreign.jpg"
      },
      "proofs": [
        {
          "src": "assets/proofs/001-nightreign-proof-1.png",
          "alt": "Steam achievements page for ELDEN RING NIGHTREIGN, part 1 of 5. It starts at the profile breadcrumb and shows 37 of 37 achievements unlocked, 100 percent, then the first 7 unlocked achievements, from Nightreign, unlocked June 28, 2026, 6:28 PM, through Set and Steadfast.",
          "width": 2480,
          "height": 2265
        },
        {
          "src": "assets/proofs/001-nightreign-proof-2.png",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 2 of 5, showing the next 7 unlocked achievements with their unlock dates, from Replenished Sacred Flasks through Old Gaol.",
          "width": 2480,
          "height": 1106
        },
        {
          "src": "assets/proofs/001-nightreign-proof-3.png",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 3 of 5, showing the next 7 unlocked achievements with their unlock dates, from Fissure in the Fog through Dresser.",
          "width": 2480,
          "height": 1106
        },
        {
          "src": "assets/proofs/001-nightreign-proof-4.png",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 4 of 5, showing the next 8 unlocked achievements with their unlock dates, from Night Begins through Fell Omen.",
          "width": 2480,
          "height": 1264
        },
        {
          "src": "assets/proofs/001-nightreign-proof-5.png",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 5 of 5, showing the last 8 unlocked achievements, from Vessel through The Shrouded Roundtable Hold, the earliest unlock, timestamped May 29, 2025, 9:21 PM.",
          "width": 2480,
          "height": 1265
        }
      ]
    },
    {
      "id": "002",
      "status": "in-progress",
      "progress": 67,
      "progressLabel": "10 / 15 trophies",
      "game": "BLOODSTAINED: CURSE OF THE MOON",
      "feat": "All 15 trophies",
      "date": "2026-12-22",
      "platform": "PS Vita",
      "stats": "10 of 15 trophies unlocked (67%), Run 3 in progress",
      "tags": ["Trophy hunt"],
      "details": "Blank is working toward every trophy on PS Vita. 10 of 15 trophies are unlocked so far, and Run 3 is underway.",
      "cover": {
        "src": "assets/covers/002-bloodstained-curse-of-the-moon-disc.png",
        "alt": "BLOODSTAINED: CURSE OF THE MOON disc label: a full moon over a gothic castle with a sword.",
        "width": 690,
        "height": 690,
        "disc": "assets/covers/002-bloodstained-curse-of-the-moon-disc.png",
        "case": "assets/covers/002-bloodstained-curse-of-the-moon.jpg"
      }
    }
  ]
};
