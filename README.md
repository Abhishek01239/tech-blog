# Nexivo

<!-- auto:badges:start -->
[![Site checks](https://github.com/Abhishek01239/tech-blog/actions/workflows/site-checks.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/site-checks.yml) [![Weekly maintenance](https://github.com/Abhishek01239/tech-blog/actions/workflows/weekly-maintenance.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/weekly-maintenance.yml) [![Make 4K](https://github.com/Abhishek01239/tech-blog/actions/workflows/make-4k.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/make-4k.yml) ![Wallpapers](https://img.shields.io/badge/wallpapers-60-FF2D95) ![Guides](https://img.shields.io/badge/guides-5-007BA7)
<!-- auto:badges:end -->

A wallpaper publication built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

<!-- auto:stats:start -->
| Library | Count |
|---|---|
| Daily wallpaper collections | 10 |
| Laptop & desktop wallpapers | 42 |
| 4K (AI-upscaled) copies | 42 |
| Phone wallpapers | 18 |
| Styles | 18 |
| Guides | 5 |
| Words of written content | 20,672 |

_Updated automatically on 2026-12-21 by the weekly maintenance workflow._
<!-- auto:stats:end -->

## Contents

<!-- auto:toc:start -->
- [Publishing](#publishing)
- [Structure](#structure)
- [Deployment](#deployment)
- [Local development](#local-development)
- [Google AdSense](#google-adsense)
- [Repository maintenance](#repository-maintenance)
- [Repository layout](#repository-layout)
<!-- auto:toc:end -->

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

## Repository maintenance

`scripts/maintenance.py` checks the site and the repository. It only reads
files and writes reports; it never creates or publishes wallpapers.

```bash
python3 scripts/maintenance.py check          # fast checks (front matter, wallpapers, links, Markdown, config)
python3 scripts/maintenance.py report         # full dashboard -> reports/maintenance.md
python3 scripts/maintenance.py --help         # every individual tool
```

| Workflow | When | What it does |
|---|---|---|
| Site checks | every push and pull request | builds with Hugo, then fails on broken links, missing images, bad front matter or a missing AI disclosure |
| Pull request checks | pull requests | commit messages, PR checklist, merge conflicts |
| Weekly maintenance | Mondays | dashboard, external links, dependency updates, README stats, changelog, git backup |
| Stale | daily | marks inactive issues and pull requests |
| Labels | label file changes, new issues and PRs | syncs labels and applies them automatically |
| Release | manual | tags a dated release with grouped notes |

Reports live in `reports/` ([dashboard](reports/maintenance.md)) and the
weekly run's summary page.

## Repository layout

<!-- auto:tree:start -->
```text
tech-blog/
├── .github/  (13 files)
    ├── workflows/  (8 files)
├── .marketing/  (5 files)
├── archive/  (348 files)
    ├── posts/  (327 files)
    ├── tech-blog-2026-12-10/  (20 files)
├── content/  (46 files)
    ├── categories/  (18 files)
    ├── desktop/  (2 files)
    ├── guides/  (6 files)
    ├── phone/  (2 files)
    ├── wallpapers/  (11 files)
├── data/  (4 files)
├── docs/  (1 files)
├── layouts/  (29 files)
    ├── _default/  (6 files)
    ├── device/  (2 files)
    ├── partials/  (16 files)
    ├── shortcodes/  (1 files)
├── reports/  (5 files)
    ├── history/  (1 files)
├── scripts/  (13 files)
├── static/  (457 files)
    ├── css/  (9 files)
    ├── data/  (1 files)
    ├── images/  (428 files)
    ├── js/  (17 files)
├── .gitignore
├── ADSENSE-CHECKLIST.md
├── CHANGELOG.md
├── README.md
├── build.sh
├── hugo.toml
├── package-lock.json
├── package.json
├── vercel.json
```
<!-- auto:tree:end -->
