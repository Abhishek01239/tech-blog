# Managing games

Every game is one Markdown file in `content/games/`. The file name is the page
address: `content/games/neon-snake.md` is `/games/neon-snake/`. The homepage,
categories, search, sitemap and related games all read these files.

There are two ways to edit them: the admin page, or the files themselves.

## Admin page

Open `https://www.nexivo.org.in/admin/`. It runs in your browser and saves
straight to GitHub. There is no Nexivo password, and nothing secret is stored in
the site: only someone with write access to the GitHub repository can save.

To sign in:

1. On GitHub, open **Settings > Developer settings > Personal access tokens >
   Fine-grained tokens** and generate a token.
2. Limit it to this repository, with **Contents: Read and write**, and set an
   expiry date.
3. At `/admin/`, choose **Sign In Using Access Token** and paste it.

The token stays in that browser. Do not use this on a shared computer, and
revoke the token on GitHub if a device is lost.

Each save is a commit to `main`, so Vercel rebuilds and the change is live
shortly afterwards.

| Task | How |
|---|---|
| Add a game | **Games > New**. It starts as unpublished. |
| Publish or hide | Turn **Unpublished** off or on. |
| Feature a game | Turn on **Featured**. It joins Editor's Picks, and the first four can be chosen in the hero. |
| Popular list | Turn on **Popular pick**. This is a manual pick, not play data. |
| Change the hero | Edit `heroGame` in `hugo.toml`. |
| Remove a game | Prefer **Unpublished**. Deleting makes the address return 404. |

## Adding an original game

1. Write the engine in `assets/games/<slug>.js`. Copy a small one such as
   `assets/games/math-sprint.js`; `assets/games/kit.js` supplies the score bar,
   pause, sound, restart, game over and best score.
2. Run `hugo new games/<slug>.md` and fill in every field.
3. Save a 16:10 thumbnail in `static/images/games/`, at least 1280 by 800
   pixels. WebP, PNG and JPG all work. Two optional extras make a game look
   its best and are found by name: `NAME-tall.webp` (3:4 portrait, for tall
   cards) and `NAME-cut.webp` (square, transparent background, for the hero,
   launch screen and reel). Without them the thumbnail is cropped instead.
   Then run `node tests/og.mjs` to make the picture shown when the page is
   shared.
4. Add a line to [game-licenses.md](game-licenses.md).
5. Add a player for it in `tests/games.mjs`, then run the checks below.

Nexivo Originals live in `content/originals/` and `assets/originals/` and have
their own steps in [originals/README.md](originals/README.md).

## Adding a licensed game from a publisher

Nothing external is live today. Do these in order:

1. Get an account or written permission that allows this site to embed the game
   **and** to show ads on the page. An iframe link alone is not permission.
2. Record it in [game-licenses.md](game-licenses.md).
3. In `data/publishers.yaml`, set `approved: true` and list the exact hosts the
   embed URLs use.
4. Add the game with `source: embed`, its `embedUrl`, `licenseStatus: licensed`
   and a `licenseReference`.
5. Play it on a phone and a computer.

If any of those is missing, **the build stops** and the live site stays as it
was. Third-party games run in a sandboxed frame.

## Fields

| Field | Meaning |
|---|---|
| `id` | Permanent and unique, for example `nx-011` |
| `date` | Date added; decides the order of New Games |
| `description` | Search description, 50 to 160 characters, unique |
| `summary` | One short sentence on the card |
| `categories` | One to three category folder names; the first is the main one |
| `thumbnail`, `thumbnailAlt` | Artwork and its text description |
| `source` | `original` or `embed` |
| `engine` / `embedUrl` | The game file, or the publisher's address |
| `publisher`, `licenseStatus`, `licenseReference` | Who made it and the proof |
| `controls` | A list written as `Input \| What it does` |
| `restart` | `false` hides Restart if an embed cannot do it |
| `featured`, `popular`, `draft` | Homepage and publication switches |

## Categories

Each category is a folder in `content/categories/`. A category with fewer games
than `minGamesToIndex` in `hugo.toml` works for visitors but is kept out of
search engines until it fills up. A new category must also be added to the list
in `static/admin/config.yml`.

## Checks

```bash
bash build.sh
npm test
npm run check
```

`npm test` needs Playwright with Chromium. It opens every page at four screen
sizes and plays every game with a keyboard and by touch.

## Design notes

- Colours live at the top of `assets/css/site.css`. Each category sets its own
  `color`, `color2` and background `pattern` in `content/categories/*/_index.md`.
- The hero shows `heroGame` from `hugo.toml` first, then other games marked
  `featured`. Spotlight on the homepage shows the first four games marked
  `popular`, which is an editor's choice and not a play count.
- Recent games, favourites and play counts are kept in the visitor's browser
  (`assets/js/store.js`) and never sent anywhere.
- `tools/art.py` renders the artwork of the original games with Blender
  (`pip install bpy pillow`), and `tools/art_export.py` saves the results.
