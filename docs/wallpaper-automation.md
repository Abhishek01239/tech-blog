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
   - one section per wallpaper: a `### N. Name` heading, the image
     (markdown, from `static/images/wallpapers/<theme-slug>/`) and what
     it is best for. Download buttons are added automatically.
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
- **True 4K**: the image generator returns 2048 × 1152. 4K files are
  AI-upscaled by `scripts/make_4k.py` and must be described as
  upscaled, not native 4K.
- **Phone wallpapers**: uploaded separately, made in portrait, to
  `static/images/wallpapers/phone/<style>/`.

## Phone and laptop sections

The site has two device sections, each with a page for every style in
`data/styles.toml`:

- **Phone** — `/phone/` and `/phone/<style>/`
- **Laptop & desktop** — `/desktop/` and `/desktop/<style>/`

### Adding wallpapers (no post needed)

Upload the file to the folder for its device and style:

```
static/images/wallpapers/phone/<style>/2026-12-10-neon-alley.jpg     → Phone › <Style>
static/images/wallpapers/desktop/<style>/2026-12-10-neon-alley.jpg   → Laptop › <Style>
```

- `<style>` is a slug from `data/styles.toml` (e.g. `galaxy`, `city-nights`, `3d-cartoon`).
- Start the file name with the date: the newest name sorts first, and the date is
  dropped from the title (`2026-12-10-neon-alley.jpg` → "Neon Alley").
- Phone images are shown and downloaded exactly as uploaded (use portrait, e.g. 1440 × 2560 or 1080 × 1920).
- Laptop images should be landscape 16:9. Every one gets a Download button, and
  the workflow below adds a 4K copy.
- The Laptop section also shows the images from collection posts and each style's cover.
- To add a new style: add a line to `data/styles.toml` and a `content/categories/<slug>/_index.md`.

### 4K copies (automatic)

`.github/workflows/make-4k.yml` runs on every push to `main` that touches
`static/images/wallpapers/` (and by hand from the Actions tab). It runs
`scripts/make_4k.py`, which upscales each landscape wallpaper smaller than 4K
2x with Real-ESRGAN on CPU and writes `<name>-4k.jpg` (3840 × 2160) next to it,
then commits it back to `main` (author `nexivo-bot`), which redeploys the site.
About 2 minutes per image. Phone images are never touched. The 4K files are
AI-upscaled and the site says so. Locally: `pip install torch spandrel pillow numpy`,
put `RealESRGAN_x2plus.pth` in `models/`, run `python scripts/make_4k.py`.

### Collection posts

Embed each wallpaper as a markdown image; do **not** add separate download links.
Tiles with the image on top (tap = full screen) and download buttons underneath
are added automatically, and the homepage "Latest wallpapers" grid picks the
images up on the next build.
