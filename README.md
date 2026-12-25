# Nexivo

<!-- auto:badges:start -->
[![Site checks](https://github.com/Abhishek01239/tech-blog/actions/workflows/site-checks.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/site-checks.yml) [![Weekly maintenance](https://github.com/Abhishek01239/tech-blog/actions/workflows/weekly-maintenance.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/weekly-maintenance.yml) ![Games](https://img.shields.io/badge/games-10-C8FF3E)
<!-- auto:badges:end -->

A free HTML5 games portal built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

<!-- auto:stats:start -->
| Library | Count |
|---|---|
| Published games | 10 |
| Original games | 10 |
| Licensed embeds | 0 |
| Categories | 12 |
| Words of written content | 6,192 |

_Updated automatically on 2026-12-25 by the weekly maintenance workflow._
<!-- auto:stats:end -->

## Contents

<!-- auto:toc:start -->
- [Games](#games)
- [Structure](#structure)
- [Deployment](#deployment)
- [Local development](#local-development)
- [Google AdSense](#google-adsense)
- [Repository maintenance](#repository-maintenance)
- [Repository layout](#repository-layout)
<!-- auto:toc:end -->

## Games

Each game is one file in `content/games/`, and original games have their code in
`assets/games/`. To add, feature, hide or license a game, read
[docs/game-management.md](docs/game-management.md). Licence records are in
[docs/game-licenses.md](docs/game-licenses.md).

The site published wallpapers until 25 December 2026. That version is in
`archive/wallpaper-site-2026-12-25/`. Do not add wallpapers here.

## Structure

| Path | Purpose |
| --- | --- |
| `content/games/` | Game records and page text |
| `content/categories/` | The 12 game categories |
| `assets/games/` | Original game code and the shared game kit |
| `content/originals/`, `assets/originals/` | Nexivo Originals: pages and code. Design document in `docs/originals/` |
| `assets/css/`, `assets/js/` | Site styles, search, menu and player |
| `layouts/` | Hugo templates |
| `data/publishers.yaml` | Which publishers and hosts may be embedded |
| `static/admin/` | Admin page (Sveltia CMS, signs in through GitHub) |
| `tests/` | Browser tests for every page and game |

## Deployment

A push to `main` builds and publishes the site through Vercel. Steps, rollback
and what happened to old addresses: [docs/deployment.md](docs/deployment.md).

## Local development

```bash
npm install
npx hugo server
```

To run the checks, build first (`bash build.sh`), then:

```bash
npm test
npm run check
```

## Google AdSense

Ads are off. `ADSENSE-CHECKLIST.md` lists what is ready and what only the
account owner can do.

## Repository maintenance

`scripts/maintenance.py` checks the site and the repository. It only reads
files and writes reports; it never creates or publishes games.

```bash
python3 scripts/maintenance.py check          # fast checks (front matter, games, links, Markdown, config)
python3 scripts/maintenance.py report         # full dashboard -> reports/maintenance.md
python3 scripts/maintenance.py --help         # every individual tool
```

| Workflow | When | What it does |
|---|---|---|
| Site checks | every push and pull request | builds with Hugo, then fails on broken links, missing images, bad front matter or a game without its files or licence record |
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
├── .github/  (12 files)
    ├── workflows/  (7 files)
├── .marketing/  (5 files)
├── archetypes/  (1 files)
├── archive/  (904 files)
    ├── posts/  (327 files)
    ├── tech-blog-2026-12-10/  (20 files)
    ├── wallpaper-site-2026-12-25/  (556 files)
├── assets/  (15 files)
    ├── css/  (1 files)
    ├── games/  (12 files)
    ├── js/  (2 files)
├── content/  (34 files)
    ├── categories/  (13 files)
    ├── games/  (11 files)
├── data/  (1 files)
├── docs/  (4 files)
├── layouts/  (31 files)
    ├── _default/  (6 files)
    ├── games/  (2 files)
    ├── partials/  (15 files)
    ├── shortcodes/  (2 files)
├── reports/  (5 files)
    ├── history/  (1 files)
├── scripts/  (12 files)
├── static/  (61 files)
    ├── admin/  (32 files)
    ├── css/  (1 files)
    ├── data/  (1 files)
    ├── fonts/  (2 files)
    ├── images/  (21 files)
    ├── js/  (1 files)
├── tests/  (4 files)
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
