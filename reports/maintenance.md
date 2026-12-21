# Repository maintenance dashboard

Generated 2026-12-21 09:31 UTC by `scripts/maintenance.py`. **0 error(s), 27 warning(s).**

| Check | Status | Errors | Warnings |
|---|---|---|---|
| [Page front matter](#page-front-matter) | ⚠️ warn | 0 | 5 |
| [Wallpaper posts and library](#wallpaper-posts-and-library) | ✅ ok | 0 | 0 |
| [Links](#links) | ✅ ok | 0 | 0 |
| [Markdown formatting](#markdown-formatting) | ⚠️ warn | 0 | 5 |
| [Configuration files](#configuration-files) | ✅ ok | 0 | 0 |
| [Versions and tags](#versions-and-tags) | ✅ ok | 0 | 0 |
| [File and folder names](#file-and-folder-names) | ⚠️ warn | 0 | 1 |
| [Large files, binaries, LFS and submodules](#large-files-binaries-lfs-and-submodules) | ✅ ok | 0 | 0 |
| [Duplicate files](#duplicate-files) | ⚠️ warn | 0 | 5 |
| [Empty folders](#empty-folders) | ✅ ok | 0 | 0 |
| [.gitignore](#gitignore) | ✅ ok | 0 | 0 |
| [TODO and FIXME notes](#todo-and-fixme-notes) | ✅ ok | 0 | 0 |
| [Documentation freshness](#documentation-freshness) | ✅ ok | 0 | 0 |
| [Dependencies and licences](#dependencies-and-licences) | ⚠️ warn | 0 | 10 |
| [Commit activity](#commit-activity) | ✅ ok | 0 | 0 |
| [Repository size](#repository-size) | ✅ ok | 0 | 0 |
| [Branches, pull requests and issues](#branches-pull-requests-and-issues) | ⚠️ warn | 0 | 1 |

## Page front matter

**Warnings (5)**
- `content/wallpapers/2026-12-16-desert-light.md`: description is 220 characters (aim for 50–200)
- `content/wallpapers/2026-12-18-warm-abstract.md`: description is 204 characters (aim for 50–200)
- `content/wallpapers/2026-12-19-city-nights-after-rain.md`: description is 207 characters (aim for 50–200)
- `content/wallpapers/2026-12-20-sunset-last-light.md`: description is 211 characters (aim for 50–200)
- `content/wallpapers/2026-12-21-quiet-wildlife.md`: description is 226 characters (aim for 50–200)

## Wallpaper posts and library

| Post | Date | Images | Words |
|---|---|---|---|
| `2026-12-13-emerald-forest-dawn` | 2026-12-13 | 2 | 980 |
| `2026-12-14-winter-stillness` | 2026-12-14 | 2 | 1166 |
| `2026-12-15-quiet-ocean-light` | 2026-12-15 | 2 | 1185 |
| `2026-12-16-desert-light` | 2026-12-16 | 2 | 1269 |
| `2026-12-17-quiet-galaxy` | 2026-12-17 | 2 | 1306 |
| `2026-12-18-warm-abstract` | 2026-12-18 | 2 | 1286 |
| `2026-12-19-city-nights-after-rain` | 2026-12-19 | 2 | 1394 |
| `2026-12-20-sunset-last-light` | 2026-12-20 | 2 | 1422 |
| `2026-12-21-quiet-wildlife` | 2026-12-21 | 2 | 1418 |
| `minimal-mountains-golden-hour` | 2026-12-10 | 8 | 1052 |

## Links

Checked 282 Markdown links in 51 files, every internal link in the built site, and 133 external URLs.

## Markdown formatting

**Warnings (5)**
- `CHANGELOG.md:7` heading jumps from H2 to H4
- `CHANGELOG.md:47` more than one blank line in a row
- `CHANGELOG.md:50` heading jumps from H2 to H4
- `CHANGELOG.md:112` more than one blank line in a row
- `CHANGELOG.md:115` heading jumps from H2 to H4

Checked 49 Markdown files. Run `python scripts/maintenance.py markdown --fix` to fix whitespace automatically.

## Configuration files

Parsed every tracked TOML, JSON and YAML file (YAML: basic check only).

## Versions and tags

| Tool | Version | Where |
|---|---|---|
| Hugo | 0.167.0 | `build.sh` |
| Hugo | 0.167.0 | `package.json (hugo-bin.version)` |
| Node | 22 | `.github/workflows/refresh-vuln-snapshot.yml` |
| Python | 3.12 | `.github/workflows/weekly-maintenance.yml` |
| Python | 3.12 | `.github/workflows/make-4k.yml` |
| Python | 3.12 | `.github/workflows/site-checks.yml` |
| Python | 3.12 | `.github/workflows/pr-checks.yml` |

Git tags: 0. Releases are optional; the Release workflow creates date tags like `v2026.12.14`.

## File and folder names

**Warnings (1)**
- `static/images/ai-startup-raises-$100m.jpg`: use lowercase letters, digits, hyphens and dots only (URLs are case-sensitive on Vercel)

## Large files, binaries, LFS and submodules

**Binary files by type**

| Type | Files | Total |
|---|---|---|
| .jpg | 424 | 83.5 MB |
| .png | 2 | 209.8 KB |

Git LFS: not used (all files are stored in Git directly).
Submodules: none.

## Duplicate files

**Warnings (5)**
- identical (51.8 KB): `static/images/nvidia-genesis-mission-1b-2026.jpg`, `static/images/nvidia-genesis-mission-1b-science-pledge.jpg`
- identical (46.4 KB): `static/images/samsung-q3-2026-profit-guidance.jpg`, `static/images/samsung-q3-profit-guidance.jpg`
- identical (42.8 KB): `static/images/covers/ffmpeg-16-9-to-9-16-vertical-video-v2.jpg`, `static/images/covers/ffmpeg-loudnorm-two-pass-14-lufs-v2.jpg`, `static/images/covers/thompson-sampling-bandit-video-editing-v2.jpg`
- identical (26.6 KB): `static/images/ai-breakthrough.jpg`, `static/images/techpulse-daily-2026-10-01.jpg`
- identical (17.9 KB): `.marketing/discord.json`, `.marketing/telegram.json`

5 group(s) of identical files, 228.2 KB that could be saved.

## Empty folders

Nothing to report.

## .gitignore

Nothing to report.

## TODO and FIXME notes

No TODO or FIXME notes.


## Documentation freshness

| Document | Last changed | Days ago |
|---|---|---|
| `.github/pull_request_template.md` | 2026-12-14 | 7 |
| `ADSENSE-CHECKLIST.md` | 2026-12-13 | 8 |
| `CHANGELOG.md` | 2026-12-14 | 7 |
| `README.md` | 2026-12-14 | 7 |
| `docs/wallpaper-automation.md` | 2026-12-13 | 8 |

## Dependencies and licences

**Warnings (10)**
- npm `hugo-bin` ^0.130.1 → 0.170.4 available (package.json (devDependencies))
- actions `actions/checkout` v4 → v7.0.1 available (labels.yml)
- actions `actions/labeler` v5 → v7.0.0 available (labels.yml)
- actions `actions/github-script` v7 → v9.0.0 available (labels.yml)
- actions `actions/setup-python` v5 → v7.1.0 available (make-4k.yml)
- actions `actions/cache` v4 → v6.1.0 available (make-4k.yml)
- actions `actions/setup-node` v4 → v7.2.0 available (refresh-vuln-snapshot.yml)
- actions `actions/stale` v9 → v11.0.0 available (stale.yml)
- actions `actions/upload-artifact` v4 → v7.0.2 available (weekly-maintenance.yml)
- no LICENSE file: the code is public on GitHub but nobody may legally reuse it. Add one only if you want to allow that; wallpapers stay under the site's personal-use licence.

| Type | Package | Using | Latest | Licence | Where |
|---|---|---|---|---|---|
| npm | `hugo-bin` | ^0.130.1 | 0.170.4 | MIT | package.json (devDependencies) |
| actions | `actions/checkout` | v4 | v7.0.1 | MIT | labels.yml |
| actions | `actions/labeler` | v5 | v7.0.0 | MIT | labels.yml |
| actions | `actions/github-script` | v7 | v9.0.0 | MIT | labels.yml |
| actions | `actions/setup-python` | v5 | v7.1.0 | MIT | make-4k.yml |
| actions | `actions/cache` | v4 | v6.1.0 | MIT | make-4k.yml |
| pypi | `torch` | 2.5.1 | 2.16.0 (pinned on purpose; upgrade torch and torchvision together) | Apache-2.0 AND Apache-2.0 WITH LLVM-exce | make-4k.yml |
| pypi | `torchvision` | 0.20.1 | 0.29.2 (pinned on purpose; upgrade torch and torchvision together) | BSD | make-4k.yml |
| pypi | `spandrel` | 0.4.2 | 0.4.2 | MIT | make-4k.yml |
| pypi | `pillow` | (unpinned) | 13.0.0 | MIT-CMU | make-4k.yml |
| pypi | `numpy` | (unpinned) | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib A | make-4k.yml |
| actions | `actions/setup-node` | v4 | v7.2.0 | MIT | refresh-vuln-snapshot.yml |
| actions | `actions/stale` | v9 | v11.0.0 | MIT | stale.yml |
| actions | `actions/upload-artifact` | v4 | v7.0.2 | MIT | weekly-maintenance.yml |
Dependabot (`.github/dependabot.yml`) opens update pull requests for npm and GitHub Actions.

## Commit activity

- Commits: **672** since 2026-08-06 · last 7 days **21** · last 30 days **105**
- Active days in the last 30: **17**

**Commits per day (last 14 days)**

| Day | Commits |  |
|---|---|---|
| Tue 08 Dec | 0 |  |
| Wed 09 Dec | 0 |  |
| Thu 10 Dec | 37 | █████████████████████████████████████ |
| Fri 11 Dec | 25 | █████████████████████████ |
| Sat 12 Dec | 0 |  |
| Sun 13 Dec | 2 | ██ |
| Mon 14 Dec | 5 | █████ |
| Tue 15 Dec | 3 | ███ |
| Wed 16 Dec | 3 | ███ |
| Thu 17 Dec | 3 | ███ |
| Fri 18 Dec | 3 | ███ |
| Sat 19 Dec | 3 | ███ |
| Sun 20 Dec | 3 | ███ |
| Mon 21 Dec | 3 | ███ |

**Contributors, last 90 days**

| # | Author | Commits | Type |
|---|---|---|---|
| 1 | Jaiswar Abhishek | 239 | person |
| 2 | TechPulse Bot | 88 | bot |
| 3 | Abhishek01239 | 21 | person |
| 4 | github-actions[bot] | 18 | bot |
| 5 | Claude | 7 | person |
| 6 | TechPulse | 4 | person |
| 7 | nexivo-bot | 1 | bot |

**Code ownership (who changes each area most)**

| Area | Main author | Share | Changes |
|---|---|---|---|
| `content/posts` | Jaiswar Abhishek | 36% | 790 |
| `static/images` | Jaiswar Abhishek | 49% | 675 |
| `.marketing` | TechPulse Bot | 97% | 634 |
| `archive/posts` | Jaiswar Abhishek | 71% | 327 |
| `node_modules/semver` | Abhishek Jaiswar | 75% | 212 |
| `node_modules/got` | Abhishek Jaiswar | 75% | 180 |
| `node_modules/@xhmikosr` | Abhishek Jaiswar | 75% | 160 |
| `node_modules/strtok3` | Abhishek Jaiswar | 75% | 148 |
| `node_modules/form-data-encoder` | Abhishek Jaiswar | 75% | 124 |
| `node_modules/bare-fs` | Abhishek Jaiswar | 75% | 108 |
| `node_modules/bare-url` | Abhishek Jaiswar | 75% | 108 |
| `node_modules/bare-path` | Abhishek Jaiswar | 75% | 104 |
| `node_modules/http2-wrapper` | Abhishek Jaiswar | 75% | 104 |
| `layouts/_default` | Jaiswar Abhishek | 50% | 77 |
| `node_modules/fflate` | Abhishek Jaiswar | 75% | 68 |

**Most frequently changed files**

| File | Commits |
|---|---|
| `.marketing/devto.json` | 209 |
| `.marketing/telegram.json` | 173 |
| `.marketing/discord.json` | 172 |
| `.marketing/bluesky.json` | 78 |
| `layouts/_default/baseof.html` | 38 |
| `.github/workflows/marketing.yml` | 28 |
| `layouts/index.html` | 26 |
| `hugo.toml` | 23 |
| `layouts/_default/single.html` | 21 |
| `scripts/generate.py` | 18 |

![Commit activity, last 26 weeks](activity.svg)

## Repository size

| Date | Files | Checkout | Images & binaries | .git | Commits |
|---|---|---|---|---|---|
| 2026-12-14 | 876 | 68.1 MB | 66.0 MB | 149.0 MB | 226 |
| 2026-12-21 | 930 | 86.0 MB | 83.7 MB | 167.3 MB | 683 |

## Branches, pull requests and issues

**Warnings (1)**
- 17 branch(es) are merged or have had no commits for 30+ days

**Branches to clean up**

| Branch | Days idle | Ahead | Behind | Status |
|---|---|---|---|---|
| `automation/beam-2026-10-06` | 76 | 1 | 343 | stale |
| `fix/techpulse-branding` | 75 | 0 | 335 | merged — safe to delete |
| `fix/vercel-hugo-build` | 75 | 0 | 340 | merged — safe to delete |
| `publish/beam-article` | 75 | 0 | 338 | merged — safe to delete |
| `manus/cloudflare-deno-and-cover-audit` | 68 | 1 | 241 | stale |
| `manus/homepage-fill-negative-space` | 68 | 1 | 240 | stale |
| `manus/remove-cities-fix-crypto` | 68 | 1 | 239 | stale |
| `manus/tech-blog-missing-covers` | 68 | 1 | 242 | stale |
| `adsense-readiness` | 33 | 1 | 110 | stale |
| `ccr-bb493c97-5cem54` | 18 | 0 | 96 | merged — safe to delete |
| `wallpaper-conversion` | 11 | 0 | 75 | merged — safe to delete |
| `fix-make-4k-workflow` | 10 | 0 | 30 | merged — safe to delete |
| `wallpaper-new-sections` | 10 | 0 | 73 | merged — safe to delete |
| `wallpaper-phone-images` | 10 | 0 | 54 | merged — safe to delete |
| `wallpaper-resolutions` | 10 | 0 | 57 | merged — safe to delete |
| `wallpaper-simple-ui` | 10 | 0 | 71 | merged — safe to delete |
| `maintenance-automation` | 7 | 0 | 24 | merged — safe to delete |

**Open pull requests**

| PR | Title | Days open | Merge |
|---|---|---|---|
| [#23](https://github.com/Abhishek01239/tech-blog/pull/23) | ci: bump the actions group with 8 updates | 7 | checking |
| [#22](https://github.com/Abhishek01239/tech-blog/pull/22) | build: bump hugo-bin from 0.130.1 to 0.169.2 | 7 | checking |
| [#14](https://github.com/Abhishek01239/tech-blog/pull/14) | AdSense P0: trust-page fixes (review only — do not merge yet | 13 | checking |

**Open issues**

None.

