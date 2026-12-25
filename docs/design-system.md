# Nexivo design system

Read this before changing how the site looks. The tokens are at the top of
`assets/css/site.css`, and there is one stylesheet for every page.

## The idea

Nexivo is a toy box. Every game is a cheerful character on its own bright
backdrop, and the picture is the button. The games come first on every page;
words are few and sit on white panels where they are easy to read.

## Colour

| Token | Use |
|---|---|
| `--sun`, `--sun-1`, `--sun-2` | The yellow page and its sunburst |
| `--sun-edge` | The solid lower edge that makes tiles look pressable |
| `--ink`, `--dim` | Text, the footer and the current page; supporting text |
| `--paper`, `--tint`, `--line` | Panels and tile frames; hover; table lines |
| `--pink`, `--violet` | Play and main actions; links |

Each category has its own colour, set as `color` in its page's front matter.
White text sits on it, so keep it at least 4.5:1 against white. No glows, glass
effects or purple-to-blue gradients. The only fade is behind a title on a picture.

## Type

Lilita One for titles, buttons and tile names. Fredoka (500 and 600) for
everything else. Sentence case, no all-caps labels.

## Shape and motion

Corners are round (14 to 32px) and buttons have a solid edge you press down.
Tiles grow slightly under the pointer. Nothing moves when the visitor asks for
reduced motion.

## Artwork

| Picture | File | Size | Used for |
|---|---|---|---|
| Square | `NAME.webp` | 1200 x 1200 | Tiles, cards, search and phone game pages |
| Wide | `NAME-wide.webp` | 1920 x 1080 | Computer game pages and coloured panels |

The wide picture is optional; the square one is cropped when it is missing.
Every game gets a character with the shared face (big white eyes, round pupils,
simple mouth) and a backdrop colour its neighbours do not use. No lettering in
the picture, and nothing that suggests something the game does not have. Keep
the lowest fifth calm, because the name sits there.

`tools/keyart.py` holds every scene as code and `tools/keyart_export.py` saves the
finished pictures. `node tests/og.mjs` then makes the share images.

## In the games

`assets/games/kit.js` has the same colours (`C`) and the same face (`face()`), so
the character on the tile is the one you play with. Each game sets `bg` and,
if it likes, `ray` for its backdrop. Shadow Shift keeps its own lamplit look,
because light and dark are the game.

## The homepage

`data/home.yaml` sets which games get big tiles, in what order, and which
categories follow. One extra large, four medium and six small tiles plus
Surprise me fill a computer screen exactly. New games join as small tiles.

## Phones

Not a squeezed desktop: one full-width game, then pairs of large tiles, a bottom
bar for navigation, and a full-width Play button. The game takes over the screen
space of the bottom bar while it runs. Buttons are at least 44px tall.
