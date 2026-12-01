# Nexivo

A technology publication built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

## Current publishing status

**Article publishing and marketing automation are intentionally disabled.** No GitHub Actions workflow generates, publishes, or cross-posts articles. The only workflow, `.github/workflows/refresh-vuln-snapshot.yml`, refreshes the Vulnerability Watch data once a week.

In November 2026 the site was refocused on original, hands-on guides based on the owner's own projects. The earlier news-style articles were moved to `archive/posts/` and are no longer built.

## Structure

| Path | Purpose |
| --- | --- |
| `content/posts/` | Published guides |
| `content/categories/` | Intro text for each category page |
| `archive/posts/` | Retired news articles (not built) |
| `layouts/` | Hugo templates |
| `static/` | CSS, JS, images, and ads.txt |
| `build.sh` | Installs Hugo and builds the site for Vercel |
| `scripts/` | Retained utility scripts; no article-generation workflow invokes them |

## Daily GitHub worklog

A private, automated log of GitHub activity is written to `logs/YYYY/MM/YYYY-MM-DD.md`
at 23:45 IST daily by `.github/workflows/daily-worklog.yml`. It covers every repository
the token can see: commits, pull requests, issues, and CI failures with the failing
step plus an error excerpt.

- `logs/` sits outside `content/`, so Hugo never builds or publishes it.
- Failures from `schedule`-triggered runs (recurring automation jobs) are excluded from
  the failure write-up; only runs tied to pushes, PRs, or manual dispatch are detailed.
- Setup: add a repository secret `WORKLOG_PAT` — a classic PAT with `repo` scope, or a
  fine-grained token with read access to Contents, Actions, Pull requests, and Issues on
  all repositories. Without it the job falls back to `GITHUB_TOKEN` and sees only this repo.
- Manual run: Actions → "Daily GitHub worklog" → Run workflow. Local preview:
  `node scripts/worklog.mjs --dry-run` (needs `WORKLOG_PAT` in the environment).

## Deployment

The site remains connected to Vercel through GitHub. A push to `main` may trigger a website build and deployment. This is deployment of the existing site, not an article-generation or marketing workflow.

## Local development

```bash
npm install
npx hugo server
npx hugo --minify
```

## Google AdSense

- The existing publisher verification metadata and `static/ads.txt` are preserved.
- Ad requests remain disabled until consent management is correctly configured.
- The AdSense application and its decision are managed in the owner's AdSense account.
- Do not interpret a successful Vercel deployment as AdSense approval.
