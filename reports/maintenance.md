# Repository maintenance dashboard

Generated 2026-12-14 04:56 UTC by `scripts/maintenance.py`. **0 error(s), 10 warning(s).**

| Check | Status | Errors | Warnings |
|---|---|---|---|
| [Page front matter](#page-front-matter) | ✅ ok | 0 | 0 |
| [Wallpaper posts and library](#wallpaper-posts-and-library) | ✅ ok | 0 | 0 |
| [Links](#links) | ✅ ok | 0 | 0 |
| [Markdown formatting](#markdown-formatting) | ✅ ok | 0 | 0 |
| [Configuration files](#configuration-files) | ✅ ok | 0 | 0 |
| [Versions and tags](#versions-and-tags) | ✅ ok | 0 | 0 |
| [File and folder names](#file-and-folder-names) | ⚠️ warn | 0 | 1 |
| [Large files, binaries, LFS and submodules](#large-files-binaries-lfs-and-submodules) | ✅ ok | 0 | 0 |
| [Duplicate files](#duplicate-files) | ⚠️ warn | 0 | 5 |
| [Empty folders](#empty-folders) | ✅ ok | 0 | 0 |
| [.gitignore](#gitignore) | ✅ ok | 0 | 0 |
| [TODO and FIXME notes](#todo-and-fixme-notes) | ✅ ok | 0 | 0 |
| [Documentation freshness](#documentation-freshness) | ✅ ok | 0 | 0 |
| [Dependencies and licences](#dependencies-and-licences) | ⚠️ warn | 0 | 2 |
| [Commit activity](#commit-activity) | ✅ ok | 0 | 0 |
| [Repository size](#repository-size) | ✅ ok | 0 | 0 |
| [Branches, pull requests and issues](#branches-pull-requests-and-issues) | ⚠️ warn | 0 | 2 |

## Page front matter

Nothing to report.

## Wallpaper posts and library

| Post | Date | Images | Words |
|---|---|---|---|
| `2026-12-13-emerald-forest-dawn` | 2026-12-13 | 2 | 980 |
| `minimal-mountains-golden-hour` | 2026-12-10 | 8 | 1052 |

## Links

Checked 94 Markdown links in 41 files, every internal link in the built site, and 6 external URLs.

## Markdown formatting

Checked 39 Markdown files. Run `python scripts/maintenance.py markdown --fix` to fix whitespace automatically.

## Configuration files

Parsed every tracked TOML, JSON and YAML file.

## Versions and tags

| Tool | Version | Where |
|---|---|---|
| Hugo | 0.167.0 | `build.sh` |
| Hugo | 0.167.0 | `package.json (hugo-bin.version)` |
| Node | 22 | `.github/workflows/refresh-vuln-snapshot.yml` |
| Python | 3.12 | `.github/workflows/site-checks.yml` |
| Python | 3.12 | `.github/workflows/weekly-maintenance.yml` |
| Python | 3.12 | `.github/workflows/make-4k.yml` |
| Python | 3.12 | `.github/workflows/pr-checks.yml` |

Git tags: 0. Releases are optional; the Release workflow creates date tags like `v2026.12.14`.

## File and folder names

**Warnings (1)**
- `static/images/ai-startup-raises-$100m.jpg`: use lowercase letters, digits, hyphens and dots only (URLs are case-sensitive on Vercel)

## Large files, binaries, LFS and submodules

**Binary files by type**

| Type | Files | Total |
|---|---|---|
| .jpg | 396 | 65.8 MB |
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
| `ADSENSE-CHECKLIST.md` | 2026-12-13 | 1 |
| `README.md` | 2026-12-13 | 1 |
| `docs/wallpaper-automation.md` | 2026-12-13 | 1 |

## Dependencies and licences

**Warnings (2)**
- npm `hugo-bin` ^0.130.1 → 0.170.2 available (package.json (devDependencies))
- no LICENSE file: the code is public on GitHub but nobody may legally reuse it. Add one only if you want to allow that; wallpapers stay under the site's personal-use licence.

| Type | Package | Using | Latest | Licence | Where |
|---|---|---|---|---|---|
| npm | `hugo-bin` | ^0.130.1 | 0.170.2 | MIT | package.json (devDependencies) |
| actions | `actions/checkout` | v4 | ? | ? | labels.yml |
| actions | `actions/labeler` | v5 | ? | ? | labels.yml |
| actions | `actions/github-script` | v7 | ? | ? | labels.yml |
| actions | `actions/setup-python` | v5 | ? | ? | make-4k.yml |
| actions | `actions/cache` | v4 | ? | ? | make-4k.yml |
| pypi | `torch` | 2.5.1 | 2.15.0 (pinned on purpose; upgrade torch and torchvision together) | Apache-2.0 AND Apache-2.0 WITH LLVM-exce | make-4k.yml |
| pypi | `torchvision` | 0.20.1 | 0.29.2 (pinned on purpose; upgrade torch and torchvision together) | BSD | make-4k.yml |
| pypi | `spandrel` | 0.4.2 | 0.4.2 | MIT | make-4k.yml |
| pypi | `pillow` | (unpinned) | 13.0.0 | MIT-CMU | make-4k.yml |
| pypi | `numpy` | (unpinned) | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib A | make-4k.yml |
| actions | `actions/setup-node` | v4 | ? | ? | refresh-vuln-snapshot.yml |
| actions | `actions/stale` | v9 | ? | ? | stale.yml |
| actions | `actions/upload-artifact` | v4 | ? | ? | weekly-maintenance.yml |
Dependabot (`.github/dependabot.yml`) opens update pull requests for npm and GitHub Actions.

## Commit activity

Shallow clone: history statistics need `fetch-depth: 0`.
- Commits: **219** since 2026-10-13 · last 7 days **65** · last 30 days **83**
- Active days in the last 30: **12**

**Commits per day (last 14 days)**

| Day | Commits |  |
|---|---|---|
| Tue 01 Dec | 5 | █████ |
| Wed 02 Dec | 0 |  |
| Thu 03 Dec | 3 | ███ |
| Fri 04 Dec | 0 |  |
| Sat 05 Dec | 0 |  |
| Sun 06 Dec | 0 |  |
| Mon 07 Dec | 1 | █ |
| Tue 08 Dec | 0 |  |
| Wed 09 Dec | 0 |  |
| Thu 10 Dec | 37 | █████████████████████████████████████ |
| Fri 11 Dec | 25 | █████████████████████████ |
| Sat 12 Dec | 0 |  |
| Sun 13 Dec | 2 | ██ |
| Mon 14 Dec | 1 | █ |

**Contributors, last 90 days**

| # | Author | Commits | Type |
|---|---|---|---|
| 1 | Jaiswar Abhishek | 152 | person |
| 2 | TechPulse Bot | 38 | bot |
| 3 | Abhishek01239 | 20 | person |
| 4 | Claude | 6 | person |
| 5 | github-actions[bot] | 2 | bot |
| 6 | nexivo-bot | 1 | bot |

**Code ownership (who changes each area most)**

| Area | Main author | Share | Changes |
|---|---|---|---|
| `content/posts` | Jaiswar Abhishek | 69% | 681 |
| `static/images` | Jaiswar Abhishek | 87% | 585 |
| `archive/posts` | Jaiswar Abhishek | 71% | 327 |
| `.marketing` | TechPulse Bot | 93% | 122 |
| `node_modules/semver` | Abhishek01239 | 50% | 106 |
| `node_modules/got` | Abhishek01239 | 50% | 90 |
| `node_modules/@xhmikosr` | Abhishek01239 | 50% | 80 |
| `node_modules/strtok3` | Abhishek01239 | 50% | 74 |
| `node_modules/form-data-encoder` | Abhishek01239 | 50% | 62 |
| `layouts/partials` | Jaiswar Abhishek | 76% | 59 |
| `layouts/_default` | Jaiswar Abhishek | 70% | 57 |
| `node_modules/bare-fs` | Abhishek01239 | 50% | 54 |
| `node_modules/bare-url` | Abhishek01239 | 50% | 54 |
| `node_modules/bare-path` | Abhishek01239 | 50% | 52 |
| `node_modules/http2-wrapper` | Abhishek01239 | 50% | 52 |

**Most frequently changed files**

| File | Commits |
|---|---|
| `.marketing/devto.json` | 40 |
| `.marketing/discord.json` | 40 |
| `.marketing/telegram.json` | 40 |
| `layouts/_default/baseof.html` | 26 |
| `layouts/index.html` | 20 |
| `hugo.toml` | 17 |
| `layouts/_default/single.html` | 15 |
| `README.md` | 14 |
| `layouts/_default/list.html` | 11 |
| `content/about.md` | 10 |

![Commit activity, last 26 weeks](activity.svg)

## Repository size

| Date | Files | Checkout | Images & binaries | .git | Commits |
|---|---|---|---|---|---|
| 2026-12-14 | 876 | 68.1 MB | 66.0 MB | 149.0 MB | 226 |

## Branches, pull requests and issues

**Warnings (2)**
- 15 branch(es) are merged or have had no commits for 30+ days
- PR #14 has merge conflicts with main

**Branches to clean up**

| Branch | Days idle | Ahead | Behind | Status |
|---|---|---|---|---|
| `automation/beam-2026-10-06` | 68 | 1 | 318 | stale |
| `fix/techpulse-branding` | 67 | 0 | 310 | merged — safe to delete |
| `fix/vercel-hugo-build` | 67 | 0 | 315 | merged — safe to delete |
| `publish/beam-article` | 67 | 0 | 313 | merged — safe to delete |
| `manus/cloudflare-deno-and-cover-audit` | 61 | 1 | 216 | stale |
| `manus/homepage-fill-negative-space` | 61 | 1 | 215 | stale |
| `manus/remove-cities-fix-crypto` | 61 | 1 | 214 | stale |
| `manus/tech-blog-missing-covers` | 61 | 1 | 217 | stale |
| `ccr-bb493c97-5cem54` | 10 | 0 | 71 | merged — safe to delete |
| `wallpaper-conversion` | 3 | 0 | 50 | merged — safe to delete |
| `wallpaper-new-sections` | 3 | 0 | 48 | merged — safe to delete |
| `wallpaper-phone-images` | 3 | 0 | 29 | merged — safe to delete |
| `wallpaper-resolutions` | 3 | 0 | 32 | merged — safe to delete |
| `wallpaper-simple-ui` | 3 | 0 | 46 | merged — safe to delete |
| `fix-make-4k-workflow` | 2 | 0 | 5 | merged — safe to delete |

**Open pull requests**

| PR | Title | Days open | Merge |
|---|---|---|---|
| [#14](https://github.com/Abhishek01239/tech-blog/pull/14) | AdSense P0: trust-page fixes (review only — do not merge yet | 5 | **has conflicts** |

**Open issues**

None.

