# Nexivo wallpaper automation — design (DRAFT, not enabled)

This file describes the slow-posting automation for the Nexivo
wallpaper site. **It is a design document only. Nothing in it is
wired up yet: there is no scheduled job, no GitHub Actions workflow,
and no auto-publishing.** Enabling it needs a separate decision by
Abhishek.

## Goal

Publish one curated wallpaper collection about every three days,
without bulk uploads, without publishing anything nobody has
checked, and without claiming AdSense approval is guaranteed.

## Cadence

- **One collection every 3 days** (about 10 collections a month).
- **8 wallpapers per collection**, one theme per collection.
- Themes rotate through: Nature, Minimal, Abstract, Space,
  Anime-inspired, 3D cartoon — then repeat with a new sub-theme
  (for example, after "Minimal mountain landscapes at golden hour"
  comes "Minimal desert dunes at dawn", not another mountain set).
- Never more than one collection per run. Never backfill missed
  collections in bulk.

## How a run works (Muse scheduled run, every 3 days)

1. **Pick the next theme** from the rotation in
   `data/wallpaper-log.json`. Skip any theme used in the last two
   collections.
2. **Generate 8 wallpapers** with the image tool, one theme, one
   style, landscape 16:9. Prompts must exclude text, logos, brands,
   real people, existing characters, and copyrighted material.
   Record the real output resolution — do not claim 4K unless the
   files are 3840 × 2160.
3. **Human check (mandatory).** Open every image. Reject any with
   garbled text, distorted shapes, the wrong theme, or a near-duplicate
   of an image already published (check `data/wallpaper-log.json`).
   A run with fewer than 8 good images does not publish — it stops
   and reports what failed.
4. **Write the collection post** in `content/wallpapers/`:
   - front matter: title, date, description, categories, hero image
   - an AI-generated disclosure at the top of the post
   - a short write-up of the theme and the palette
   - one section per wallpaper: alt text, what it is best for, and
     a download link to its file in
     `static/images/wallpapers/<theme-slug>/`
   - a table of the real resolution and best devices, and how to
     set the wallpaper on Windows, macOS, Android, and iPhone
   - a personal-use licence note
5. **Update `data/wallpaper-log.json`** with the new collection:
   theme, date, filenames, and a short description of each image.
6. **Push to a review branch** (for example
   `wallpaper-<theme-slug>-<date>`), and open a draft pull request.
   **Do not merge to main.** Merging stays a manual decision by
   Abhishek until he explicitly approves auto-merging — that approval
   has not been given.

## What the automation must never do

- Publish more than one collection per run, or catch up missed
  collections in a burst.
- Publish a collection nobody has visually checked.
- Reuse, rename, or re-crop an already published wallpaper as a
  "new" one.
- Generate images of real people, existing characters, logos, or
  brands.
- Claim a resolution, a download count, or AdSense approval that is
  not real.
- Enable GitHub Actions publishing or any auto-merge on its own.

## Files involved

- `content/wallpapers/<theme-slug>.md` — one file per collection.
- `static/images/wallpapers/<theme-slug>/` — 8 JPGs per collection.
- `data/wallpaper-log.json` — the uniqueness log (see below).
- `content/categories/<style>/_index.md` — one per style; new
  styles get a new category page with a real description.

## Uniqueness log

`data/wallpaper-log.json` is the record of everything published.
Before generating a new collection, the run reads it and must not
repeat a theme, a filename, or a near-duplicate image. The log is
committed with each collection so the history is visible in the
repository.

## Enabling this automation (separate approval needed)

1. Abhishek reviews the first collections on the review branch and
   confirms the style and quality bar.
2. Abhishek approves creating a Muse scheduled run (cron) every
   3 days with the instructions in this file.
3. The cron pushes to review branches only, and opens draft PRs.
   Auto-merge is a further, separate approval — it is not part of
   this design.
4. After several collections are live and Google has recrawled the
   site, Abhishek decides separately whether to request an AdSense
   review. No approval is guaranteed; a pure wallpaper site is a
   harder AdSense bet than the article-led blog was.

## Open questions (not decided yet)

- **/vuln-watch/**: the CVE tracker page still exists in the repo
  but is no longer linked from the homepage or the main menu. Decide
  whether to keep it as a free tool or retire it.
- **True 4K**: the image generator currently returns 2048 × 1152,
  not 3840 × 2160. Collections must state that honestly until a
  4K-capable route is found and verified.
- **Phone wallpapers**: current collections are landscape desktop
  images. A portrait phone collection is a possible later addition,
  not part of the first runs.

## Download buttons (automatic)

Nothing extra is needed in a collection post to get download buttons:

- Every markdown image under `/images/wallpapers/` is rendered by
  `layouts/_default/_markup/render-image.html` as a tile with a responsive
  WebP preview, a resolution badge and a **Download** button that saves the
  original JPG as `nexivo-<file>.jpg`.
- Every markdown link to a wallpaper file (e.g. `[Download Golden Peak](/images/...)`)
  is rendered by `render-link.html` as a download button with the real size.
- The homepage "Latest wallpapers" grid reads the images from the newest
  collection posts (`layouts/partials/wp-collect.html`), so a new post shows
  up there on the next build.
