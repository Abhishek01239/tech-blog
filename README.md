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

Dependency-free JavaScript and WebGL; no build step. `fx/core.js` decides per page and device which
effects run, loads them lazily, shares one animation loop, and stores visitor choices from the
nav's Effects panel in `localStorage` (`nx-fx`). `prefers-reduced-motion` starts with motion off.

| Effect | File | Where |
| --- | --- | --- |
| Book page-turn transition (default) | `pageturn.js` | every internal link |
| Glass-shatter page transition (option in the Effects panel) | `shatter.js` (+ inline script in `baseof.html`) | every internal link |
| Silk hero (WebGL cloth) | `silk.js` | home hero (`data-fx-silk`) |
| Flashlight mode | `flashlight.js` | nav button, any page |
| Liquid pour scroll | `liquid.js` | posts (`data-fx-liquid`) |
| Pond ripples | `ripple.js` | site-wide background + card images |
| Cursor photo trail | `trail.js` | quote band, list page heads, 404 (`data-fx-trail`) |
| Sunset scroll | `sunset.js` | home background (`data-fx-sky`) |
| Cursor-following type | `type.js` | headings with `data-fx-type` |
| 3D book flip | `book.js` | home "More from Nexivo" (`data-fx-book`) |
| Liquid-glass nav | `glassnav.js` + CSS | header |

`core.js` catches internal link clicks and hands them to the chosen transition module, which is
fetched on idle or on the first hover over a link. Heavy effects (silk, ripples, photo trails) start
on idle; ripples and photo trails are skipped on touch screens.

### Loading speed

- `baseof.html` bundles all site CSS (and `core.js` + `nexivo.js`) through Hugo Pipes into one
  minified, fingerprinted file under `/bundle/`, cached for a year (`vercel.json`). `static/css`,
  `static/js` and `static/images` are mounted as assets in `hugo.toml` for this.
- `partials/img.html` serves resized WebP copies of `/images/...` (480/800 px on cards, 800/1600 px
  with `srcset` on article heroes); social `og:image` still uses the original file.
- Google Fonts load without blocking the first paint.

To remove the effects, delete `fx/core.js` from the bundle in `baseof.html` and `fx.css` from the
CSS bundle.
