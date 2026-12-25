# Nexivo daily wallpaper posting runbook

This is a manual operating runbook for Muse. **Do not create a
GitHub Actions workflow or any other automation inside this repository
to do the daily posting.** Muse personally creates, checks, and posts
the wallpapers each day.

## Daily requirement

- Publish exactly **2 new desktop wallpapers every day**.
- Use one theme per day and rotate styles so the library does not fill
  with near-duplicates.
- Generate landscape 16:9 originals, normally 2048 × 1152.
- Create a 3840 × 2160 copy for each image and label it honestly as
  AI-upscaled, not native 4K.
- Open and visually check both images before publishing. Reject and
  replace any image with garbled text, a watermark, distorted shapes,
  the wrong theme, or a near-duplicate composition.
- Prompts must exclude text, logos, brands, real people, and existing
  characters.

## Daily post

Each post in `content/wallpapers/` must include:

- a clear title, date, description, categories, hero image, and author;
- an AI-generated disclosure near the top;
- what each image shows and where the quiet space for icons is;
- best devices and screen sizes for each image;
- honest HD and 4K dimensions, including the upscaling disclosure;
- setup instructions for Windows, macOS, ChromeOS, Android, and iPhone;
- the personal-use licence;
- descriptive alt text for both images.

Do not publish a thin page containing only two images and download
buttons. The written notes are part of the value of the collection.

## Uniqueness log

Read `data/wallpaper-log.json` before choosing a theme. Record the
new date, theme, filenames, and image descriptions in the same change
as the post. Never reuse, rename, or re-crop an earlier wallpaper and
present it as new.

## Publishing and verification

1. Upload the two originals and two 4K copies to the correct
   `static/images/wallpapers/<style>/` folder.
2. Publish the daily post and updated uniqueness log.
3. Build the Hugo site and fix any template or content errors.
4. Verify the live collection page, both download buttons, the 4K
   dimensions, the homepage latest section, and the sitemap entry.
5. Report the live URL. If publishing fails, report the exact blocker
   instead of claiming the pair is live.

## AdSense readiness

- Keep About, Contact, Privacy, Terms, Disclaimer, and Editorial
  Policy pages current and linked.
- Keep `static/ads.txt` and the AdSense verification meta tag correct.
- Do not enable ad requests until the owner has configured Google's
  certified consent message in AdSense and the site is approved.
- Keep thin category pages out of the sitemap until they have enough
  real collections; do not create doorway pages for search engines.
- Never claim AdSense approval is guaranteed. Google decides.
