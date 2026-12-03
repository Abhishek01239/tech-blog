# Nexivo

A technology publication built with Hugo and deployed on Vercel.

Live: https://www.nexivo.org.in

## Publishing status

Article publishing and marketing automation are disabled. The only workflow,
`.github/workflows/refresh-vuln-snapshot.yml`, refreshes the Vulnerability Watch data
once a week. Social cross-posting stays disabled.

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
| `scripts/` | Retained utility scripts; no workflow invokes them |

## Deployment

The site remains connected to Vercel through GitHub. A push to `main` triggers a website build and deployment.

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

## Interactive effects (`static/js/fx/`, `static/css/fx.css`)

Dependency-free JavaScript, no build step.

| Effect | File | Where |
| --- | --- | --- |
| Book page-turn transition | `pageturn.js` | every internal link: the page turns over and the next page is revealed underneath |
| Book-flip section | `book.js` | home "More from Nexivo" (`data-fx-book`); scroll turns the pages |
| Flashlight mode | `flashlight.js` | torch button in the nav, any page (Esc to exit) |

`fx/core.js` holds shared helpers and loads the book and flashlight scripts. Visitors who prefer
reduced motion get instant navigation and a plain card grid. To remove everything, delete the two
`fx` script tags and the `fx.css` link in `baseof.html`.
