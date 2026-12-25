# Nexivo design system

Read this before changing how the site looks. The tokens are at the top of
`assets/css/site.css`, and there is one stylesheet for every page.

## The idea

Nexivo looks like a printed games magazine in a dark room. The artwork carries
the colour, and the interface stays quiet around it. If a new element would
still work without its border, icon, shadow or badge, leave that part out.

## Colour

| Token | Use |
|---|---|
| `--bg`, `--bg-2`, `--bg-3` | Neutral charcoal: page, raised area, hover |
| `--line`, `--line-2` | Hairlines between rows; the stronger one is for controls |
| `--text`, `--dim` | Paper white for reading, grey for supporting text |
| `--accent` | One vermilion: current page, saved heart, underlines, focus |

Accent never fills a large area. Main buttons are paper white. The only
gradients are fades that keep text readable over a picture.

## Type

Archivo (slightly wide, 700 and 800) for titles. Inter (400, 500, 600) for
everything else. Sizes run from `--t1` (one title in the main banner) to `--t7`.
Sentence case, no all-caps labels.

## Space and shape

Spacing uses multiples of 4 (`--s1` to `--s8`), with `--sec` between sections.
Corners are 4px. Pictures that touch the screen edge have none.

## Artwork

| Picture | File | Size | Used for |
|---|---|---|---|
| Wide | `NAME.webp` | 1600 x 1000 | Cards, features, computer game pages |
| Tall | `NAME-tall.webp` | 960 x 1280 | Posters, phone banners and game pages |
| Feature | `NAME-feature.webp` | 2400 x 1200 | The main banner; keep the left 40% dark for text |

Tall and feature pictures are optional; the wide one is cropped when they are
missing. Each game gets its own place, material and light, photographed like a
small film set: neon tubing on brick, painted wood in the sun, cut paper, a wet
road at dusk. No title lettering in the picture, no shared background, and
nothing that suggests something the game does not have.

`tools/keyart.py` holds every set as code and `tools/keyart_export.py` saves the
finished pictures. `node tests/og.mjs` then makes the share images.

## Layouts

- **Banner** (`hero.html`): one game, full width.
- **Pick** (`pick.html`): artwork and a line written by an editor.
- **Card** (`card.html`): artwork, name, type and a heart. No ratings, play
  counts or badges.
- **Rows**: categories, latest additions and most played are lists, not cards.

The homepage alternates these so that no two neighbouring sections share a
shape, and each game picture appears once. Its games and wording are in
`data/home.yaml`.

## Motion

Colour changes take 0.16s, and a picture grows by 2.5% under the pointer. The
chosen picture carries over to its game page. Nothing moves by itself, and all
of it stops for visitors who ask for reduced motion.

## Phones

Below 940px the bottom bar replaces the main navigation. Below 640px the banner
uses the tall picture with the words underneath, posters scroll sideways, and
the game page is edge to edge. Touch targets are at least 44px.
