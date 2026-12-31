# Promo videos

Makes vertical 1080×1920 videos of real gameplay for social media.

```bash
bash tools/promo/setup.sh
node tools/promo/make.mjs hoop-shot 1 promo-out
```

- `games.json`: the posting order and the captions. Each game has four sets of captions, used in turn. It also holds the emoji and sentences for the posts.
- `players.js`: an automated player for each game. It uses key presses and drags like a person, and the games are not changed.
- `make.mjs`: tries 24 runs, picks the liveliest stretch, records it, adds sound and an end card, then checks the result. `info.json` must say `"ok": true` before a video is used, and someone should look at `sheet.png`.
- `sound.py`: writes original music and recreates the game's own sound effects.

The score on the end card is the automated player's real score in that clip. Raise the round number for new gameplay; the same game and round always give the same video.
Shadow Shift has no automated player here yet.

## Posting automatically

`.github/workflows/promo-videos.yml` runs twice a day. It posts to YouTube through Upload-Post and to Facebook through Composio. GitHub starts this repository's timed jobs about 5 to 7 hours late, so the times in the file are early on purpose.

It needs three repository secrets, under Settings → Secrets and variables → Actions:

- `BUFFER_API_KEY`: stores the video file for Facebook; Buffer's free plan no longer posts to YouTube. From Buffer, Settings → API, with permission to read and write posts and assets.
- `UPLOADPOST_API_KEY`: from Upload-Post, API Keys. Kido King must be connected to its `nexivo` profile. Without this key only Facebook gets videos.
- `COMPOSIO_API_KEY`: from the Composio account where the Facebook Page is connected.

`publish.mjs` reads the posts already on both platforms and picks, for each one, the game with the fewest videos there, so nothing else needs saving. The two can get different games. A video that one of them missed is made again on a later run.

- Facebook: at most two a day, at least three hours apart.
- YouTube: one every three days, because Upload-Post's free plan allows 10 uploads a month. On a bigger plan, change `YOUTUBE_GAP_HOURS` in `publish.mjs`.

A failed run turns red and GitHub emails the owner.

To test without posting: Actions → Promo videos → Run workflow, with "Post for real" off. To stop: open the same page, then the "…" menu → Disable workflow.
