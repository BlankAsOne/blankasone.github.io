# Blank | Hall of Feats

Static trophy room for Blank (handle BlankAsOne). We present as Blank everywhere; BlankAsOne is only the @handle. It is plain HTML, CSS, and a little JavaScript. There is no build step and no server. Opening `index.html` is enough, and the same files publish on GitHub Pages.

The public name is Blank, handle BlankAsOne. The duo is Blank, written 「　」. The line "Blank never loses." is the motto. The goal line is the aspiration: rank 1 and 100% in every game we play.

## Hall of Feats library (Dec 16, 2026)

The Hall of Feats is an A-Z cover-art library, like a Steam Big Picture library. Games show as portrait 2:3 cover tiles, sorted A-Z by title (a leading "The", "A" or "An" is ignored). The bar above the shelf has **All** plus **A-Z**; **#** appears only when a title starts with a number. Letters with a verified game are clickable, the rest are muted. Clicking a cover (or pressing Enter on it) opens the feat view: cover, title, platform, tags, the feat, date, verified-on date, proof type, and the proof gallery. Each proof opens full size in the lightbox. Close, Escape and a backdrop click close the view. `#feat-<id>` links straight to a game's feat view.

## Add a verified feat

The library is rendered from one file, `data/feats.js`. The value is JSON assigned to `window.BLANK_HALL`, so the page can be opened from disk and from GitHub Pages. The file order does not matter; the page sorts A-Z.

**Verified only.** An entry appears only if `"verified": true`, every required field is filled, and it has at least one proof image. Anything else is skipped. Never add a game that is still underway or has no proof.

1. Save the portrait cover art (2:3, for example 600x900) as `assets/covers/<id>-<slug>.jpg`. If there is no cover yet, leave `cover` out and a styled title capsule is drawn instead.
2. Put the proof images in `assets/proofs/`. JPEG or PNG is fine. Keep the full screenshot, without personal metadata.
3. Open `data/feats.js` and add one object to the `feats` array.
4. Fill every required field and set `"verified": true`.
5. Reload `index.html`. The cover shows in its A-Z spot and its letter lights up. Open the feat view and each proof.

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
| `id` | A unique catalog number, such as `002`. Letters, numbers, `_`, and `-` only. It becomes the anchor `#feat-002`. |
| `verified` | `true` only after the feat is finished and proven. |
| `game` | The game's name, in the casing you want shown. |
| `feat` | The finished result, such as a full achievement clear. |
| `date` | `YYYY-MM-DD`, when the feat was completed. |
| `time` | The clock time as it should be read, including the timezone abbreviation. |
| `platform` | Where it was played. Shown as a badge. |
| `stats` | Hours, score, or whatever number belongs with the feat. |
| `proofs` | One or more images. `src` must start with `assets/` and must not contain `..`. `alt` must describe what the picture shows. `width` and `height` are the pixel size of the file. |
| `cover` | Optional. Portrait cover art, same `src` rules as proofs. |
| `tags` | Optional. Short category chips. |
| `proofType` | Optional. What kind of proof it is. |
| `verifiedOn` | Optional. `YYYY-MM-DD`, when the proof was checked. |
| `details` | Optional. A sentence or two shown under the feat. |

## Brand rules

- The public name is Blank / BlankAsOne. Do not add a real name, a location, or a personal email. That includes meta tags, alt text, and code comments.
- Blank is the duo, two players as one. The duo line reads "Never one without the other." (Jordan dropped "We are Blank." on Dec 14, 2026 because BLANK sits right above it) Never split it into a player and an advisor. The mark is 「　」.
- "Blank never loses." stays a motto. Do not present it as a match record. Do not claim an undefeated run, zero losses, or rank 1 as a result that was earned. Rank 1 on this page is either the goal, or the rule for a future verified finish.
- The Hall of Feats is the only record on the site. Finished, proven feats only.

The 「　」 mark is set in a small subset of Noto Sans JP, under the SIL Open Font License. The license is in `assets/fonts/OFL.txt`.

## Check the page

Double-click `index.html`, or from this folder run:

```bash
python3 -m http.server
```

Then open the address it prints. Confirm the new cover shows in the library, and that its feat view shows the game, feat, date, platform, stats, and proof, and that the proof opens.

## Deploy on GitHub Pages

The target site is [https://blankasone.github.io/](https://blankasone.github.io/). That address is a GitHub **user site**. The repository name has to be exactly `blankasone.github.io`, on the `blankasone` account. `index.html` stays at the repository root. Do not put the site in a subfolder, and do not add a build command.

1. Create a repository named `blankasone.github.io`.
2. Copy these files in, including the hidden file `.nojekyll`, or push this project to that repository's default branch. `.nojekyll` tells GitHub Pages to serve the files as they are.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Choose the default branch and the folder **`/ (root)`**. Save.
6. Wait until Pages shows the site as live. The first publish can take a few minutes. After that it is at [https://blankasone.github.io/](https://blankasone.github.io/).

The Open Graph and Twitter image point at `https://blankasone.github.io/assets/og.jpg`, which is the circle badge. They resolve once the user site is published.

## Links

The Find Blank section is live in `index.html`. It lists the public profiles in this order: X, YouTube, Kick, Bluesky, Speedrun.com, Chess.com, Lichess, itch.io, Linktree. Every link uses the BlankAsOne handle.
