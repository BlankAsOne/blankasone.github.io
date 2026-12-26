/* Blank Hall of Feats: library data
   This is the only data file the Hall of Feats library reads.
   The library sorts games A-Z by title on its own, so the order in this file does not matter.

   VERIFIED ONLY. An entry shows in the Hall only when "verified" is true AND every
   required field is filled AND it has at least one proof image. Anything else is skipped.

   IN PROGRESS. An entry with "status": "in-progress" is listed as a greyed-out cover with
   golden water filled to its completion level (no proof needed yet). It is not counted as a
   verified feat. Required: id, game, feat, date, platform, stats, progress (0-100).
   Optional: progressLabel (e.g. "10 / 15 trophies"), progressDone, progressTotal, cover, tags, details.

   To add a verified game:
     1. Save its portrait cover art (2:3, e.g. 600x900) as assets/covers/<id>-<slug>.jpg
     2. Save the proof screenshots in assets/proofs/
     3. Copy the entry below, fill every field, set "verified": true
     4. Reload index.html: the cover appears in its A-Z spot and its letter lights up.

   Required: id, verified, game, feat, date, time, platform, stats, proofs[]
   Optional: member (clan member who cleared or is clearing it, e.g. "Blank" or "Blank <Alias>";
             clearedBy is accepted as an alias; missing means "Blank"),
             cover {src, alt, width, height} (a styled title capsule is drawn if missing),
             tags[] (category chips, e.g. "100% completion"), proofType, verifiedOn (YYYY-MM-DD),
             details (one or two sentences shown in the feat view).
   Image src values must start with assets/ and must not contain "..".
*/
window.BLANK_HALL = {
  "feats": [
    {
      "id": "001",
      "member": "Blank",
      "verified": true,
      "game": "ELDEN RING NIGHTREIGN",
      "feat": "100% achievements (37/37)",
      "date": "2026-06-28",
      "time": "6:28 PM ET",
      "platform": "Steam (PC)",
      "stats": "543 hours played",
      "tags": ["Full clear", "100% achievements"],
      "proofType": "Steam achievements page screenshots",
      "verifiedOn": "2026-12-13",
      "details": "All 37 Steam achievements unlocked. The final two, Nightreign and A Champion's Path, unlocked together.",
      "cover": {
        "src": "assets/covers/001-elden-ring-nightreign.jpg",
        "alt": "ELDEN RING NIGHTREIGN cover art.",
        "width": 600,
        "height": 900
      },
      "proofs": [
        {
          "src": "assets/proofs/001-nightreign-proof-1.jpg",
          "alt": "Steam achievements page for ELDEN RING NIGHTREIGN, part 1 of 5. It shows 37 of 37 achievements unlocked, 100 percent, with Nightreign and A Champion's Path unlocked June 28, 2026, 6:28 PM. Global stats show Nightreign was earned by 15.9 percent of players.",
          "width": 1240,
          "height": 972
        },
        {
          "src": "assets/proofs/001-nightreign-proof-2.jpg",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 2 of 5, showing more unlocked achievements with their unlock dates.",
          "width": 1240,
          "height": 1075
        },
        {
          "src": "assets/proofs/001-nightreign-proof-3.jpg",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 3 of 5, showing more unlocked achievements with their unlock dates.",
          "width": 1240,
          "height": 1075
        },
        {
          "src": "assets/proofs/001-nightreign-proof-4.jpg",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 4 of 5, showing more unlocked achievements with their unlock dates.",
          "width": 1240,
          "height": 1075
        },
        {
          "src": "assets/proofs/001-nightreign-proof-5.jpg",
          "alt": "Steam achievement list for ELDEN RING NIGHTREIGN, part 5 of 5. The earliest unlock, The Shrouded Roundtable Hold, is timestamped May 29, 2025, 9:21 PM, and locked achievements are zero.",
          "width": 1240,
          "height": 770
        }
      ]
    },
    {
      "id": "002",
      "member": "Blank",
      "status": "in-progress",
      "progress": 93.3333,
      "progressDone": 14,
      "progressTotal": 15,
      "progressLabel": "14 / 15 trophies",
      "game": "BLOODSTAINED: CURSE OF THE MOON",
      "feat": "All 15 trophies",
      "date": "2026-12-25",
      "platform": "PS Vita",
      "stats": "14 of 15 trophies unlocked (93%), Nightmare's End earned Dec 25, 2026; only That Man, Zangetsu left",
      "tags": ["Trophy hunt"],
      "details": "Blank is working toward every trophy on PS Vita. Nightmare's End is complete, bringing the count to 14 of 15 trophies (93%). 1 trophy left: That Man, Zangetsu.",
      "cover": {
        "src": "assets/covers/002-bloodstained-curse-of-the-moon.jpg",
        "alt": "BLOODSTAINED: CURSE OF THE MOON cover art.",
        "width": 600,
        "height": 900
      }
    }
  ]
};
