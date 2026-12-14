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
