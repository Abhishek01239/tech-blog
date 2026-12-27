# Promo videos

Makes vertical 1080×1920 videos of real gameplay for social media.

```bash
bash tools/promo/setup.sh
node tools/promo/make.mjs hoop-shot 1 promo-out
```

- `games.json`: the posting order and the captions. Each game has two sets of captions; odd rounds use the first, even rounds the second.
- `players.js`: an automated player for each game. It uses key presses and drags like a person, and the games are not changed.
- `make.mjs`: tries 24 runs, picks the liveliest stretch, records it, adds sound and an end card, then checks the result. `info.json` must say `"ok": true` before a video is used, and someone should look at `sheet.png`.
- `sound.py`: writes original music and recreates the game's own sound effects.

The score on the end card is the automated player's real score in that clip. Raise the round number for new gameplay; the same game and round always give the same video.
Shadow Shift has no automated player here yet.
