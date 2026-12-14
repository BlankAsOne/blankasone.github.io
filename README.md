# Blank | Hall of Feats

Static trophy room for Blank (handle BlankAsOne). We present as Blank everywhere; BlankAsOne is only the @handle. It is plain HTML, CSS, and a little JavaScript. There is no build step and no server. Opening `index.html` is enough, and the same files publish on GitHub Pages.

The public name is Blank, handle BlankAsOne. The duo is Blank, written 「　」. The line "Blank never loses." is the motto. The goal line is the aspiration: rank 1 and 100% in every game we play.

## Add a verified feat

Cards are rendered from one file, `data/feats.js`. The value is JSON assigned to `window.BLANK_HALL`, so the page can be opened from disk and from GitHub Pages.

1. Put the proof image in `assets/proofs/`. JPEG or PNG is fine. Keep the full screenshot, and write it without personal metadata.
2. Open `data/feats.js`.
3. Add an object at the **top** of the `feats` array. The file order is the page order.
4. Fill every field. An entry with a blank field is skipped and does not appear.
5. Reload `index.html` and open each proof.

A listing belongs here only after the feat is finished and you can show proof. That means a full clear, or a rank 1 finish. Do not add a game that is still underway.

```js
{
  "id": "002",
  "game": "Game name",
  "feat": "What was finished",
  "date": "YYYY-MM-DD",
  "time": "6:28 PM ET",
  "platform": "Platform",
  "stats": "The numbers worth keeping",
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
| `id` | A unique catalog number, such as `002`. Letters, numbers, `_`, and `-` only. It becomes the card anchor `#feat-002`. |
| `game` | The game's name, in the casing you want on the card. |
| `feat` | The finished result, such as a full achievement clear. |
| `date` | `YYYY-MM-DD`. |
| `time` | The clock time as it should be read, including the timezone abbreviation. |
| `platform` | Where it was played. |
| `stats` | Hours, score, or whatever number belongs with the feat. |
| `proofs` | One or more images. `src` must start with `assets/` and must not contain `..`. `alt` must describe what the picture shows. `width` and `height` are the pixel size of the file. |

## Brand rules

- The public name is Blank / BlankAsOne. Do not add a real name, a location, or a personal email. That includes meta tags, alt text, and code comments.
- Blank is the duo, two players as one. The duo line reads "We are Blank. Never one without the other." Never split it into a player and an advisor. The mark is 「　」.
- "Blank never loses." stays a motto. Do not present it as a match record. Do not claim an undefeated run, zero losses, or rank 1 as a result that was earned. Rank 1 on this page is either the goal, or the rule for a future verified finish.
- The Hall of Feats is the only record on the site. Finished, proven feats only.

The 「　」 mark is set in a small subset of Noto Sans JP, under the SIL Open Font License. The license is in `assets/fonts/OFL.txt`.

## Check the page

Double-click `index.html`, or from this folder run:

```bash
python3 -m http.server
```

Then open the address it prints. Confirm the new card shows the game, feat, date, platform, stats, and proof, and that the proof opens.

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

The Find section is currently hidden (commented out in index.html) until the BlankAsOne profiles are live. It lists the public profiles in a fixed order: X, YouTube, Twitch, Kick, Bluesky, Speedrun.com, Chess.com, Lichess, Steam. The Bluesky URL is a placeholder. A `TODO` comment in `index.html` marks that anchor.
