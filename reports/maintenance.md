# Repository maintenance dashboard

Generated 2026-12-28 10:15 UTC by `scripts/maintenance.py`. **0 error(s), 21 warning(s).**

| Check | Status | Errors | Warnings |
|---|---|---|---|
| [Page front matter](#page-front-matter) | ✅ ok | 0 | 0 |
| [Games](#games) | ✅ ok | 0 | 0 |
| [Links](#links) | ⚠️ warn | 0 | 3 |
| [Markdown formatting](#markdown-formatting) | ⚠️ warn | 0 | 9 |
| [Configuration files](#configuration-files) | ✅ ok | 0 | 0 |
| [Versions and tags](#versions-and-tags) | ✅ ok | 0 | 0 |
| [File and folder names](#file-and-folder-names) | ✅ ok | 0 | 0 |
| [Large files, binaries, LFS and submodules](#large-files-binaries-lfs-and-submodules) | ✅ ok | 0 | 0 |
| [Duplicate files](#duplicate-files) | ✅ ok | 0 | 0 |
| [Empty folders](#empty-folders) | ✅ ok | 0 | 0 |
| [.gitignore](#gitignore) | ✅ ok | 0 | 0 |
| [TODO and FIXME notes](#todo-and-fixme-notes) | ✅ ok | 0 | 0 |
| [Documentation freshness](#documentation-freshness) | ⚠️ warn | 0 | 1 |
| [Dependencies and licences](#dependencies-and-licences) | ⚠️ warn | 0 | 6 |
| [Commit activity](#commit-activity) | ✅ ok | 0 | 0 |
| [Repository size](#repository-size) | ✅ ok | 0 | 0 |
| [Branches, pull requests and issues](#branches-pull-requests-and-issues) | ⚠️ warn | 0 | 2 |

## Page front matter

Nothing to report.

## Games

| Game | Source | Licence | Status | Words |
|---|---|---|---|---|
| `block-puzzle` | original | original | live | 241 |
| `four-line-duel` | original | original | live | 225 |
| `hoop-shot` | original | original | live | 233 |
| `lantern-maze` | original | original | live | 245 |
| `mandala-studio` | original | original | live | 260 |
| `math-sprint` | original | original | live | 208 |
| `memory-match` | original | original | live | 238 |
| `neon-racer` | original | original | live | 239 |
| `neon-snake` | original | original | live | 255 |
| `space-defender` | original | original | live | 257 |
| `shadow-shift` | original | original | live | 365 |

## Links

**Warnings (3)**
- `https://patrisijapurina.itch.io/shadow-shift` → 404 (in docs/originals/originality.md:29)
- `https://support.google.com/adsense/answer/2768340?hl=en` → 404 (in ADSENSE-CHECKLIST.md:39)
- `https://support.google.com/adsense/answer/9959170?hl=en` → 404 (in ADSENSE-CHECKLIST.md:48)

Checked 435 Markdown links in 48 files, every internal link in the built site, and 372 external URLs.

## Markdown formatting

**Warnings (9)**
- `CHANGELOG.md:7` heading jumps from H2 to H4
- `CHANGELOG.md:73` more than one blank line in a row
- `CHANGELOG.md:76` heading jumps from H2 to H4
- `CHANGELOG.md:138` more than one blank line in a row
- `CHANGELOG.md:141` heading jumps from H2 to H4
- `CHANGELOG.md:279` more than one blank line in a row
- `CHANGELOG.md:282` heading jumps from H2 to H4
- `CHANGELOG.md:353` more than one blank line in a row
- `CHANGELOG.md:356` heading jumps from H2 to H4

Checked 48 Markdown files. Run `python scripts/maintenance.py markdown --fix` to fix whitespace automatically.

## Configuration files

Parsed every tracked TOML, JSON and YAML file (YAML: basic check only).

## Versions and tags

| Tool | Version | Where |
|---|---|---|
| Hugo | 0.167.0 | `build.sh` |
| Hugo | 0.167.0 | `package.json (hugo-bin.version)` |
| Node | 22 | `.github/workflows/promo-videos.yml` |
| Python | 3.12 | `.github/workflows/weekly-maintenance.yml` |
| Python | 3.12 | `.github/workflows/site-checks.yml` |
| Python | 3.12 | `.github/workflows/pr-checks.yml` |

Git tags: 0. Tags are optional.

## File and folder names

Nothing to report.

## Large files, binaries, LFS and submodules

**Binary files by type**

| Type | Files | Total |
|---|---|---|
| .webp | 25 | 1.3 MB |
| .jpg | 12 | 879.5 KB |
| .wasm | 2 | 612.2 KB |
| .woff2 | 3 | 48.6 KB |
| .png | 1 | 2.3 KB |

Git LFS: not used (all files are stored in Git directly).
Submodules: none.

## Duplicate files

Nothing to report.

## Empty folders

Nothing to report.

## .gitignore

Nothing to report.

## TODO and FIXME notes

No TODO or FIXME notes.


## Documentation freshness

**Warnings (1)**
- `tools/promo/README.md` mentions `info.json`, which does not exist

| Document | Last changed | Days ago |
|---|---|---|
| `.github/pull_request_template.md` | 2026-12-25 | 3 |
| `ADSENSE-CHECKLIST.md` | 2026-12-25 | 3 |
| `CHANGELOG.md` | 2026-12-21 | 7 |
| `README.md` | 2026-12-28 | 0 |
| `archetypes/games.md` | 2026-12-25 | 3 |
| `docs/deployment.md` | 2026-12-27 | 1 |
| `docs/design-system.md` | 2026-12-25 | 3 |
| `docs/game-licenses.md` | 2026-12-25 | 3 |
| `docs/game-management.md` | 2026-12-25 | 3 |
| `docs/originals/README.md` | 2026-12-25 | 3 |
| `docs/originals/originality.md` | 2026-12-25 | 3 |
| `tools/promo/README.md` | 2026-12-28 | 0 |

## Dependencies and licences

**Warnings (6)**
- npm `hugo-bin` ^0.130.1 → 0.171.2 available (package.json (devDependencies))
- actions `actions/checkout` v4 → v7.0.1 available (pr-checks.yml)
- actions `actions/setup-python` v5 → v7.1.0 available (pr-checks.yml)
- actions `actions/setup-node` v4 → v7.2.0 available (promo-videos.yml)
- actions `actions/upload-artifact` v4 → v7.0.2 available (promo-videos.yml)
- no LICENSE file: the code is public on GitHub but nobody may legally reuse it. Add one only if you want to allow that; the games and artwork are Nexivo's own.

| Type | Package | Using | Latest | Licence | Where |
|---|---|---|---|---|---|
| npm | `hugo-bin` | ^0.130.1 | 0.171.2 | MIT | package.json (devDependencies) |
| actions | `actions/checkout` | v4 | v7.0.1 | MIT | pr-checks.yml |
| actions | `actions/setup-python` | v5 | v7.1.0 | MIT | pr-checks.yml |
| actions | `actions/setup-node` | v4 | v7.2.0 | MIT | promo-videos.yml |
| actions | `actions/upload-artifact` | v4 | v7.0.2 | MIT | promo-videos.yml |
Dependabot (`.github/dependabot.yml`) opens update pull requests for npm and GitHub Actions.

## Commit activity

- Commits: **708** since 2026-08-06 · last 7 days **34** · last 30 days **138**
- Active days in the last 30: **22**

**Commits per day (last 14 days)**

| Day | Commits |  |
|---|---|---|
| Tue 15 Dec | 3 | ███ |
| Wed 16 Dec | 3 | ███ |
| Thu 17 Dec | 3 | ███ |
| Fri 18 Dec | 3 | ███ |
| Sat 19 Dec | 3 | ███ |
| Sun 20 Dec | 3 | ███ |
| Mon 21 Dec | 5 | █████ |
| Tue 22 Dec | 3 | ███ |
| Wed 23 Dec | 3 | ███ |
| Thu 24 Dec | 11 | ███████████ |
| Fri 25 Dec | 12 | ████████████ |
| Sat 26 Dec | 0 |  |
| Sun 27 Dec | 4 | ████ |
| Mon 28 Dec | 1 | █ |

**Contributors, last 90 days**

| # | Author | Commits | Type |
|---|---|---|---|
| 1 | Jaiswar Abhishek | 257 | person |
| 2 | TechPulse Bot | 75 | bot |
| 3 | Claude | 21 | person |
| 4 | Abhishek01239 | 21 | person |
| 5 | github-actions[bot] | 5 | bot |
| 6 | TechPulse | 4 | person |
| 7 | nexivo-bot | 2 | bot |

**Code ownership (who changes each area most)**

| Area | Main author | Share | Changes |
|---|---|---|---|
| `archive/wallpaper-site-2026-12-25` | Claude | 100% | 1112 |
| `static/images` | Jaiswar Abhishek | 36% | 971 |
| `content/posts` | Jaiswar Abhishek | 36% | 790 |
| `archive/posts` | Claude | 53% | 654 |
| `.marketing` | TechPulse Bot | 96% | 639 |
| `node_modules/semver` | Abhishek Jaiswar | 75% | 212 |
| `node_modules/got` | Abhishek Jaiswar | 75% | 180 |
| `layouts/partials` | Claude | 67% | 179 |
| `node_modules/@xhmikosr` | Abhishek Jaiswar | 75% | 160 |
| `node_modules/strtok3` | Abhishek Jaiswar | 75% | 148 |
| `node_modules/form-data-encoder` | Abhishek Jaiswar | 75% | 124 |
| `node_modules/bare-fs` | Abhishek Jaiswar | 75% | 108 |
| `node_modules/bare-url` | Abhishek Jaiswar | 75% | 108 |
| `content/categories` | Claude | 58% | 105 |
| `node_modules/bare-path` | Abhishek Jaiswar | 75% | 104 |

**Most frequently changed files**

| File | Commits |
|---|---|
| `.marketing/devto.json` | 210 |
| `.marketing/telegram.json` | 174 |
| `.marketing/discord.json` | 173 |
| `.marketing/bluesky.json` | 79 |
| `layouts/_default/baseof.html` | 41 |
| `layouts/index.html` | 32 |
| `hugo.toml` | 28 |
| `.github/workflows/marketing.yml` | 28 |
| `layouts/_default/single.html` | 26 |
| `README.md` | 21 |

![Commit activity, last 26 weeks](activity.svg)

## Repository size

| Date | Files | Checkout | Images & binaries | .git | Commits |
|---|---|---|---|---|---|
| 2026-12-14 | 876 | 68.1 MB | 66.0 MB | 149.0 MB | 226 |
| 2026-12-21 | 930 | 86.0 MB | 83.7 MB | 167.3 MB | 683 |
| 2026-12-28 | 228 | 7.7 MB | 2.2 MB | 192.2 MB | 728 |

## Branches, pull requests and issues

**Warnings (2)**
- 21 branch(es) are merged or have had no commits for 30+ days
- PR #14 has been open 20 days

**Branches to clean up**

| Branch | Days idle | Ahead | Behind | Status |
|---|---|---|---|---|
| `automation/beam-2026-10-06` | 83 | 1 | 388 | stale |
| `fix/techpulse-branding` | 82 | 0 | 380 | merged — safe to delete |
| `fix/vercel-hugo-build` | 82 | 0 | 385 | merged — safe to delete |
| `publish/beam-article` | 82 | 0 | 383 | merged — safe to delete |
| `manus/tech-blog-missing-covers` | 76 | 1 | 287 | stale |
| `manus/cloudflare-deno-and-cover-audit` | 75 | 1 | 286 | stale |
| `manus/homepage-fill-negative-space` | 75 | 1 | 285 | stale |
| `manus/remove-cities-fix-crypto` | 75 | 1 | 284 | stale |
| `adsense-readiness` | 40 | 1 | 155 | stale |
| `adsense-original-content` | 31 | 1 | 155 | stale |
| `color-refresh` | 31 | 1 | 153 | stale |
| `glassmorphism-ui` | 31 | 1 | 154 | stale |
| `ccr-bb493c97-5cem54` | 25 | 0 | 141 | merged — safe to delete |
| `wallpaper-conversion` | 18 | 0 | 120 | merged — safe to delete |
| `wallpaper-new-sections` | 18 | 0 | 118 | merged — safe to delete |
| `fix-make-4k-workflow` | 17 | 0 | 75 | merged — safe to delete |
| `wallpaper-phone-images` | 17 | 0 | 99 | merged — safe to delete |
| `wallpaper-resolutions` | 17 | 0 | 102 | merged — safe to delete |
| `wallpaper-simple-ui` | 17 | 0 | 116 | merged — safe to delete |
| `maintenance-automation` | 14 | 0 | 69 | merged — safe to delete |
| `claude/gracious-brown-fl6xzt` | 0 | 0 | 1 | merged — safe to delete |

**Open pull requests**

| PR | Title | Days open | Merge |
|---|---|---|---|
| [#33](https://github.com/Abhishek01239/tech-blog/pull/33) | ci: bump the actions group across 1 directory with 4 updates | 1 | clean |
| [#25](https://github.com/Abhishek01239/tech-blog/pull/25) | build: bump hugo-bin from 0.130.1 to 0.170.4 | 3 | checking |
| [#14](https://github.com/Abhishek01239/tech-blog/pull/14) | AdSense P0: trust-page fixes (review only — do not merge yet | 20 | checking |

**Open issues**

None.

