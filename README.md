# Nexivo

<!-- auto:badges:start -->
[![Site checks](https://github.com/Abhishek01239/tech-blog/actions/workflows/site-checks.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/site-checks.yml) [![Weekly maintenance](https://github.com/Abhishek01239/tech-blog/actions/workflows/weekly-maintenance.yml/badge.svg)](https://github.com/Abhishek01239/tech-blog/actions/workflows/weekly-maintenance.yml) ![Games](https://img.shields.io/badge/games-11-C8FF3E)
<!-- auto:badges:end -->

A free HTML5 games portal built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

<!-- auto:stats:start -->
| Library | Count |
|---|---|
| Published games | 11 |
| Original games | 11 |
| Licensed embeds | 0 |
| Categories | 12 |
| Words of written content | 6,797 |

_Updated automatically on 2026-12-28 by the weekly maintenance workflow._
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

The site was a tech blog and then a wallpaper site until 25 December 2026. Those
files are only in the Git history (last in commit `43ab0d7`). Do not add wallpapers here.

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
| Promo videos | twice a day | records gameplay videos and posts them, two a day on Facebook and one every three days on YouTube ([details](tools/promo/README.md)) |

Reports live in `reports/` ([dashboard](reports/maintenance.md)) and the
weekly run's summary page.

## Repository layout

<!-- auto:tree:start -->
```text
tech-blog/
├── .github/  (7 files)
    ├── workflows/  (4 files)
├── archetypes/  (1 files)
├── assets/  (23 files)
    ├── css/  (1 files)
    ├── games/  (12 files)
    ├── js/  (3 files)
    ├── originals/  (7 files)
├── content/  (36 files)
    ├── categories/  (13 files)
    ├── games/  (11 files)
    ├── originals/  (2 files)
├── data/  (2 files)
├── docs/  (6 files)
    ├── originals/  (2 files)
├── layouts/  (43 files)
    ├── _default/  (4 files)
    ├── games/  (2 files)
    ├── originals/  (1 files)
    ├── partials/  (26 files)
    ├── shortcodes/  (2 files)
├── reports/  (5 files)
    ├── history/  (1 files)
├── scripts/  (1 files)
├── static/  (76 files)
    ├── admin/  (32 files)
    ├── fonts/  (3 files)
    ├── images/  (37 files)
├── tests/  (6 files)
├── tools/  (13 files)
    ├── promo/  (10 files)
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
