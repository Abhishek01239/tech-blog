# Nexivo AdSense readiness checklist

Google decides on approval. Nothing here guarantees it.

## Done in the site

- [x] Ten original, playable games, each with its own instructions and tips.
- [x] About, Contact, Privacy, Terms, Disclaimer, Copyright and Editorial Policy
      pages, linked from every page.
- [x] `static/ads.txt` and the AdSense verification tag use the existing
      publisher ID.
- [x] No fake play counts, ratings or reviews.
- [x] Single-game categories are hidden from search engines and the sitemap.
- [x] Ad positions exist in the layouts but show nothing to visitors. They sit
      away from the game, the Play button and the player bar.
- [x] No ad or analytics script loads while `adsenseEnabled` is `false`.

## Owner steps

1. **Merge and deploy** the games site.
2. **Search Console:** verify the site, submit
   `https://www.nexivo.org.in/sitemap.xml` and wait until the game pages are
   indexed.
3. **Consent message:** in AdSense, open **Privacy & messaging** and publish the
   European regulations message.
4. **Child-directed content:** decide whether any page is aimed at children under
   13, and set this in AdSense if so. Colourful games, Educational Games and
   Girls Games can raise the question.
5. **Request review** in AdSense. The content has changed completely, so give
   Google time to recrawl first.
6. **After approval:** create ad units for the homepage and game lists, add
   their IDs to `[params.adSlots]` in `hugo.toml`, then set
   `adsenseEnabled = true`. Read the Privacy page once more; its ads wording
   follows that switch.

## Placement rules to keep

- Google recommends at least 150 pixels between a game and an ad on
  [game pages](https://support.google.com/adsense/answer/2768340?hl=en).
- Never cover a game with an ad, put one beside Play or Restart, or ask people
  to click.
- To see the positions, run `hugo server`; they appear as labelled boxes.
- For an embedded game, the publisher's agreement must allow ads on the page.

## Ads inside games (H5 Games Ads)

This is a separate Google product. It needs an approved AdSense account and its
own [application](https://support.google.com/adsense/answer/9959170?hl=en), and
acceptance is not guaranteed. No code for it is included. If you are accepted,
the natural place for a break is the game over screen in `assets/games/kit.js`.
