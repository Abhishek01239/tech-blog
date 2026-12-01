# Nexivo

A technology publication built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

## Publishing status

Articles are published by hand, with one automated exception: a daily development-log
article is generated from the owner's GitHub activity and published at 23:45 IST by
`.github/workflows/daily-article.yml` (see below). Social cross-posting stays disabled.
A separate weekly workflow, `.github/workflows/refresh-vuln-snapshot.yml`, refreshes the
Vulnerability Watch data.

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
| `scripts/` | Utility scripts; `daily-article.mjs` is invoked by the daily-article workflow |

## Daily GitHub article

`.github/workflows/daily-article.yml` runs at 23:45 IST and publishes a development-log
article to `content/posts/` from the day's GitHub activity (commits, pull requests,
issues, and CI failures). Days with no activity produce nothing.

- Prose: GitHub Models, called with the built-in token (`models: read`) — no extra API key.
  Override the model with the repository variable `DAILY_ARTICLE_MODEL` (default `openai/gpt-4o`).
- Cover: a Pollinations image saved under `static/images/covers/` (omitted if generation fails).
- Failures from `schedule`-triggered runs (recurring automation jobs) are never detailed in
  the article; at most a count is mentioned.
- Setup: add a repository secret `WORKLOG_PAT` — a classic PAT with `repo` scope, or a
  fine-grained token with read access to Contents, Actions, Pull requests, and Issues on
  all repositories. Without it, `GITHUB_TOKEN` limits the article to this repository.
- Manual run: Actions → "Daily GitHub article" → Run workflow. Local preview:
  `node scripts/daily-article.mjs --dry-run` prints the prompt without calling the model.

## Deployment

The site remains connected to Vercel through GitHub. A push to `main` triggers a website build and deployment, including when the daily-article workflow commits a new post.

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
