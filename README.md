# Blank | Hall of Feats (Blank Disc look)

Static trophy room for Blank (handle BlankAsOne). We present as Blank everywhere; BlankAsOne is only the @handle. It is plain HTML, CSS, and a little JavaScript. There is no build step and no server. The same files publish on GitHub Pages.

The public name is Blank, handle BlankAsOne. The duo is Blank, written 「　」. The goal line is the aspiration: 100% or #1 in every game we play.

## The look

Pale icy early-2000s music-player style: frost #EEF6F8, ice #BFDDE3, silver #AEB9C0, teal #1FA3A3, ink #0A1418. Purple #A99BE0 appears only as one tiny star, and gold #B8892B only on a verified 100% or #1 result. Fonts are self-hosted in assets/fonts: Michroma (labels and titles), Inter (body) and a small Noto Sans JP subset for the 「　」 mark, all under the SIL Open Font License (assets/fonts/OFL.txt).

- The hero shows the 「　」 Blank mark, the duo line, goal, the entry rule and the Virelai hero art.
- The Hall of Feats is a **Blank Disc select** library. Each verified game is a disc made from its cover art. A game without cover art gets a plain silver disc with its title printed below the centre hub. If the plain circle crop would cut off the title, the game can set cover.disc, a square picture of its cover already fitted for the round disc, and that picture is used on the disc everywhere.
- Virelai (Sai), low-poly, stands beside the grid. Each disc (filled or empty) is tied to one of her poses, and she switches to that pose, holding a disc, as the pointer moves over discs or keyboard focus moves between them. Neighbouring discs never share a pose.
- On wide screens Sai and, while the detail bar at the bottom is off screen, a compact copy of the selected game's detail stay pinned while a long library scrolls, and stop at the end of the library. On phones the same pinned strip sits under the header.
- Hovering a disc lifts it forward and tilts it toward the pointer, with a light sheen and slight parallax between the art, ring and hub (mouse only).
- Clicking a disc (or pressing Enter) compresses it, lets it spring back, then opens its case, and the feat view appears. Closing plays a short reverse. With reduced motion on, the feat view opens directly.
- A-Z bar: **All**, plus **#** only when a title starts with a number or symbol, plus **A-Z**. Letters with a verified game can be clicked; the rest are muted.
- Search box: shown only once the library holds **24 or more** verified games. It matches any part of the title and ignores a leading "The", "A" or "An".
- Very large libraries are paged: above 120 verified games the grid shows 60 discs per page with Previous / Next.
- The feat view shows the disc, entry number, verified chip, platform, tags, title, feat, details, date and time, platform, stats, verified-on date, proof type and the proof photos. The proof photos are stacked in order below, 1 to 5, each running the full width of the window edge to edge at its natural height, so you scroll down through them inside the same window. There is nothing to click and no separate photo viewer. The Close button stays in view while scrolling, and Escape closes the window.
- #feat-<id> (for example #feat-001) opens that game's feat view directly.

## Sai's poses and idle loops

- Pose stills: assets/poses/pose-01.webp to pose-20.webp, listed in assets/poses/poses.json (502x900 canvas, shared floor line). If poses.json cannot load (for example when the page is opened straight from disk), Sai's single low-poly picture is used.
- Idle loops: assets/poses/idle/pose-XX.webp sprite sheets plus idle.json. The current format is frame_width 334, frame_height 600, frames 24, columns 6, rows 4, fps 10, with a "poses" list; the page also accepts the same values under common alternate names. Frame 1 of each sheet matches the still.
- assets/poses/idle/index.js is written by the sync script. It tells the page which sheets exist and carries idle.json, so the page never requests a sheet that is not there, and loops also work when the page is opened from disk.
- When the pose changes, the new still shows at once. Its loop starts from frame 1 only after the sheet has loaded and decoded. Sheets load when needed, plus the neighbouring poses in the list. Loops pause when the Hall is off screen or the tab is hidden. With reduced motion on, only stills show. A pose without a sheet stays a still.
- To bring in revised stills or new loops, run the sync script (it only copies files; no code change is needed):

```bash
/workspace/blank-site-v2-work/sync_poses.sh
```

It copies from /workspace/characters/brand/poses/web (and its idle folder) into assets/poses, skips files changed in the last two seconds, and refuses to write into the live site checkout.

## Add a verified game

The library is rendered from one file, data/feats.js. The value is JSON assigned to window.BLANK_HALL, so the page works from a local server and from GitHub Pages. The file order does not matter; the page sorts A-Z by title (a leading "The", "A" or "An" is ignored).

**Verified only.** An entry appears only if "verified": true, every required field is filled, and it has at least one proof image. Anything else is skipped. Never add a game that is still underway or has no proof. Virelai approves what enters the Hall.

1. Save the portrait cover art (2:3, for example 600x900) as assets/covers/<id>-<slug>.jpg. If there is no cover yet, leave cover out and a silver disc with the title is drawn instead.
2. Put the proof images in assets/proofs/. JPEG or PNG is fine. Keep the full screenshot, without personal metadata.
3. Open data/feats.js and add one object to the feats array.
4. Fill every required field and set "verified": true.
5. Reload the page. The disc shows in its A-Z spot and its letter lights up. Open the feat view and scroll through the proof photos.

```js
{
  "id": "002",
  "verified": true,
  "game": "Game name",
  "feat": "What was finished",
  "date": "YYYY-MM-DD",
  "time": "6:28 PM ET",
  "platform": "Platform",
  "stats": "The numbers worth keeping",
  "tags": ["Full clear"],
  "proofType": "Trophy screen photo",
  "verifiedOn": "YYYY-MM-DD",
  "details": "One or two sentences about the feat.",
  "cover": {
    "src": "assets/covers/002-example.jpg",
    "alt": "Game name cover art.",
    "width": 600,
    "height": 900
  },
  "proofs": [
    {
      "src": "assets/proofs/002-example.jpg",
      "alt": "What the screenshot shows, including the result and the date visible in it.",
      "width": 1920,
      "height": 1080
    }
  ]
}
```

Replace every placeholder before saving. Do not leave this example in the file.

| Field | What to put |
| --- | --- |
| id | A unique catalog number, such as 002. Letters, numbers, _ and - only. It becomes the anchor #feat-002. |
| verified | true only after the feat is finished and proven. |
| game | The game's name, in the casing you want shown. |
| feat | The finished result, such as a full achievement clear. A feat containing "100%" or "#1" gets the gold result label. |
| date | YYYY-MM-DD, when the feat was completed. |
| time | The clock time as it should be read, including the timezone abbreviation. |
| platform | Where it was played. Shown as a badge. |
| stats | Hours, score, or whatever number belongs with the feat. |
| proofs | One or more images. src must start with assets/ and must not contain `..`. alt must describe what the picture shows. width and height are the pixel size of the file. |
| cover | Optional. Portrait cover art, same src rules as proofs. Optional cover.disc: a square fitted disc label, same src rules. |
| tags | Optional. Short category chips. |
| proofType | Optional. What kind of proof it is. |
| verifiedOn | Optional. YYYY-MM-DD, when the proof was checked. |
| details | Optional. A sentence or two shown under the feat. |

## Brand rules

- The public name is Blank / BlankAsOne. Do not add a real name, a location, or a personal email. That includes meta tags, alt text, code comments, file names and image metadata.
- Blank is the duo, two players as one. The duo line reads "Never one without the other." The mark is 「　」. The character on the site is Virelai (Sai).
- Do not claim an undefeated run, zero losses, or rank 1 as a result that was earned. Rank 1 on this page is either the goal, or the rule for a future verified finish.
- The Hall of Feats is the only record on the site. Finished, proven feats only.
- Virelai has the final say on all Blank branding.

## Check the page

From this folder run:

```bash
python3 -m http.server
```

Then open the address it prints. Opening index.html straight from disk also shows the page, but the browser blocks the self-hosted fonts and the pose list there, so it falls back to system fonts and one Sai picture. Confirm the new disc shows in the library, that its feat view shows the game, feat, date, platform, stats and proof, and that the proof opens.

## Deploy on GitHub Pages

The target site is https://blankasone.github.io/. That address is a GitHub **user site**. The repository name has to be exactly blankasone.github.io, on the blankasone account. index.html stays at the repository root. Do not put the site in a subfolder, and do not add a build command.

1. Copy these files in, including the hidden file .nojekyll, or push this project to that repository's default branch. .nojekyll tells GitHub Pages to serve the files as they are.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Choose the default branch and the folder **/ (root)**. Save.
5. Wait until Pages shows the site as live.

Publish only after the preview is approved. The Open Graph and Twitter image point at https://blankasone.github.io/assets/og.jpg, the Virelai and chrome BLANK link preview.

## Links

The Find Blank section lists the public profiles in this order: X, YouTube, Kick, Bluesky, TikTok, Speedrun.com, Chess.com, Lichess, itch.io, Linktree. Every link uses the BlankAsOne handle.
