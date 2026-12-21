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
