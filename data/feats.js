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
   Optional: trophies [{type, earned, total}] renders an ordered list in the feat view.
             statsInTrophyList: true hides the Stats field when the trophy list replaces it.
   Optional: member (clan member who cleared or is clearing it: "「　」" for Blank, or
             "Blank <Alias>" for recruits; clearedBy is accepted as an alias; missing means "「　」"),
             cover {src, alt, width, height} (a styled title capsule is drawn if missing),
             tags[] (category chips, e.g. "100% completion"), proofType, verifiedOn (YYYY-MM-DD),
             details (one or two sentences shown in the feat view).
   Image src values must start with assets/ and must not contain "..".
*/
window.BLANK_HALL = {
  "feats": [
    {
      "id": "001",
      "member": "「　」",
      "verified": true,
      "game": "ELDEN RING NIGHTREIGN",
      "feat": "100% achievements (37/37)",
      "date": "2026-06-28",
      "time": "6:28 PM ET",
      "platform": "Steam (PC)",
      "stats": "543 hours played",
      "trophies": [
        {"type": "Steam achievements", "earned": 37, "total": 37}
      ],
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
      "member": "「　」",
      "verified": true,
      "game": "BLOODSTAINED: CURSE OF THE MOON",
      "feat": "100% trophies (15/15)",
      "date": "2026-12-25",
      "time": "10:08 PM ET",
      "platform": "PS Vita",
      "stats": "All 15 trophies unlocked (100%)",
      "statsInTrophyList": true,
      "trophies": [
        {"type": "Silver", "earned": 5, "total": 5},
        {"type": "Bronze", "earned": 10, "total": 10}
      ],
      "tags": ["Full clear", "100% trophies"],
      "proofType": "PS Vita trophy screenshots",
      "verifiedOn": "2026-12-25",
      "details": "All 15 PS Vita trophies unlocked. The last two, Nightmare's End and That Man, Zangetsu, were earned Dec 25, 2026.",
      "cover": {
        "src": "assets/covers/002-bloodstained-curse-of-the-moon.jpg",
        "alt": "BLOODSTAINED: CURSE OF THE MOON cover art.",
        "width": 600,
        "height": 900
      },
      "proofs": [
        {
          "src": "assets/proofs/002-bloodstained-proof-1.jpg",
          "alt": "PS Vita trophy overview, proof 1 of 5. Bloodstained: Curse of the Moon is at 100 percent, with 0 platinum, 0 gold, 5 silver and 10 bronze trophies earned, 15 in all.",
          "width": 960,
          "height": 544
        },
        {
          "src": "assets/proofs/002-bloodstained-proof-2.jpg",
          "alt": "PS Vita trophy list for Bloodstained: Curse of the Moon, proof 2 of 5. Nightmare's End, Those Left Behind, Fallen Moon's Requiem and Emperor of Darkness are all earned.",
          "width": 960,
          "height": 544
        },
        {
          "src": "assets/proofs/002-bloodstained-proof-3.jpg",
          "alt": "PS Vita trophy list for Bloodstained: Curse of the Moon, proof 3 of 5. Emperor of Darkness, Blade Gleaming at Sunrise, That Man, Zangetsu and Big Game Hunting! are all earned.",
          "width": 960,
          "height": 544
        },
        {
          "src": "assets/proofs/002-bloodstained-proof-4.jpg",
          "alt": "PS Vita trophy list for Bloodstained: Curse of the Moon, proof 4 of 5. The stage trophies Moonlight Temptation, Frigid Hell, The Brilliant Void and Blasphemy unto Heaven are earned, with Sunder the Night below.",
          "width": 960,
          "height": 544
        },
        {
          "src": "assets/proofs/002-bloodstained-proof-5.jpg",
          "alt": "PS Vita trophy list for Bloodstained: Curse of the Moon, proof 5 of 5. Blasphemy unto Heaven, Sunder the Night, Tragedy of Slaughter, Defiler of Taboos and Cleave the Moon are all earned.",
          "width": 960,
          "height": 544
        }
      ]
    },
    {
      "id": "003",
      "member": "「　」",
      "status": "in-progress",
      "verified": false,
      "progress": 4.1667,
      "progressDone": 2,
      "progressTotal": 48,
      "progressLabel": "2 / 48 trophies",
      "game": "ODIN SPHERE: LEIFTHRASIR",
      "feat": "Platinum (48/48 trophies, offline)",
      "date": "2026-12-26",
      "time": "9:49 AM ET",
      "platform": "PS Vita",
      "stats": "Refined Mode,\nSweet difficulty",
      "trophies": [
        {"type": "Platinum", "earned": 0, "total": 1},
        {"type": "Gold", "earned": 0, "total": 4},
        {"type": "Silver", "earned": 0, "total": 3},
        {"type": "Bronze", "earned": 2, "total": 40}
      ],
      "tags": ["Trophy hunt"],
      "details": "Working toward the Platinum, all 48 trophies offline. Valkyrie and Area Master were unlocked on Dec 26, 2026 in Refined Mode on Sweet difficulty.",
      "cover": {
        "src": "assets/covers/003-odin-sphere-leifthrasir.jpg",
        "alt": "ODIN SPHERE: LEIFTHRASIR cover art.",
        "width": 600,
        "height": 900
      }
    }
  ]
};
