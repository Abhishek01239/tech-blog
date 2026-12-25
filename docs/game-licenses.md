# Game licence records

Every published game needs a line here. For a third-party game, record what the
permission covers before the game is added.

## Original games

Code, artwork, sounds and text were made for Nexivo in December 2026 with AI
assistance (Claude Code). The rules follow long-established game types. No code,
artwork, names or levels were copied from another game.

| ID | Game | Engine | Artwork |
|---|---|---|---|
| nx-001 | Neon Snake | `assets/games/neon-snake.js` | `static/images/games/neon-snake.webp` |
| nx-002 | Block Puzzle | `assets/games/block-puzzle.js` | `static/images/games/block-puzzle.webp` |
| nx-003 | Space Defender | `assets/games/space-defender.js` | `static/images/games/space-defender.webp` |
| nx-004 | Memory Match | `assets/games/memory-match.js` | `static/images/games/memory-match.webp` |
| nx-005 | Neon Racer | `assets/games/neon-racer.js` | `static/images/games/neon-racer.webp` |
| nx-006 | Lantern Maze | `assets/games/lantern-maze.js` | `static/images/games/lantern-maze.webp` |
| nx-007 | Four Line Duel | `assets/games/four-line-duel.js` | `static/images/games/four-line-duel.webp` |
| nx-008 | Hoop Shot | `assets/games/hoop-shot.js` | `static/images/games/hoop-shot.webp` |
| nx-009 | Math Sprint | `assets/games/math-sprint.js` | `static/images/games/math-sprint.webp` |
| nx-010 | Mandala Studio | `assets/games/mandala-studio.js` | `static/images/games/mandala-studio.webp` |
| nx-011 | Shadow Shift (Nexivo Original) | `assets/originals/shadow-shift/` | `static/images/games/shadow-shift.webp` |

Each game has three pictures: the landscape one listed above, a portrait one
(`-tall.webp`) and a cut-out with a transparent background (`-cut.webp`). They
are renders of 3D scenes modelled in code in `tools/art.py`, with no outside
models, textures or stock images. Shadow Shift's pictures
are drawn by the game itself (`tools/originals-art.mjs`); its research record is
in `docs/originals/originality.md`. The portal frame in `static/images/ui/` and
the Nexivo logo were made the same way for this site.

## Third-party games

None. No publisher agreement was available when the portal was built, and the
terms of GameMonetize and GameDistribution have not been confirmed.

| Game | Publisher | Permission (date, account or document) | Ads allowed on the page? | Territory or end date |
|---|---|---|---|---|

## Other third-party files

| File | Source | Licence |
|---|---|---|
| `static/fonts/outfit-latin.woff2` | Outfit typeface | SIL Open Font License, `static/fonts/OFL.txt` |
| `static/admin/sveltia-cms.js`, `static/admin/chunks/` | Sveltia CMS 5.22.0 | MIT, `static/admin/LICENSE.txt` |

## Copyright complaints

1. Set `draft: true` on the game and publish that change.
2. Reply using the process on `/copyright-policy/`.
3. Record the date, the complaint and the outcome here.
