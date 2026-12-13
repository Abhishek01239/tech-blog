# Nexivo

A wallpaper publication built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

## Publishing

Muse personally creates, visually checks, and posts **two new desktop
wallpapers every day** on one theme. Daily posts include substantive
notes on composition, icon readability, screen sizes, setup, honest
AI/upscaling disclosure, and the personal-use licence.

Do not create a GitHub Actions workflow or other automation inside
this repository to do the daily posting. The operating runbook is
`docs/wallpaper-automation.md`; the uniqueness record is
`data/wallpaper-log.json`.

## Structure

| Path | Purpose |
| --- | --- |
| `content/wallpapers/` | Daily wallpaper collection posts |
| `content/guides/` | Practical wallpaper guides |
| `content/categories/` | Style descriptions |
| `content/desktop/`, `content/phone/` | Device and style pages |
| `layouts/` | Hugo templates |
| `static/` | CSS, JS, images, favicon, and ads.txt |
| `data/wallpaper-log.json` | Published-theme uniqueness log |
| `build.sh` | Installs Hugo and builds the site for Vercel |

## Deployment

The site is connected to Vercel through GitHub. A push to `main`
triggers a website build and deployment.

## Local development

```bash
npm install
npx hugo server
npx hugo --minify
```

## Google AdSense

- Publisher verification metadata and `static/ads.txt` are live.
- Ad requests remain disabled until the owner configures Google's
  certified consent message in AdSense and the site is approved.
- `ADSENSE-CHECKLIST.md` separates completed site work from
  owner-only AdSense and Search Console steps.
- A successful Vercel deployment is not AdSense approval, and approval
  is never guaranteed.
