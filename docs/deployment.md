# Deployment and migration

## Going live

Vercel builds this repository with `build.sh`. A push to `main` publishes to
`https://www.nexivo.org.in/`; other branches do not change the live site.

1. Merge the finished branch into `main`.
2. Wait for the Vercel deployment to finish, then open the homepage, one game on
   a phone, `/sitemap.xml`, `/robots.txt` and `/ads.txt`.
3. In Search Console, submit the sitemap again.

Keep the current domain settings: the bare domain redirects to `www`, and every
canonical address uses `www`. No environment variables or keys are needed.

## Rolling back

In Vercel, open the last wallpaper deployment and choose **Promote to
Production**. To undo it in Git, revert the merge commit on `main`.

## What happened to the old addresses

Old wallpaper, style and guide pages return a real 404 with links to the games.
They are not redirected, because no game page answers the same need and sending
them all to the homepage would be treated as a soft 404. Search engines drop
them over time.

These addresses are unchanged: `/`, `/about/`, `/contact/`, `/privacy/`,
`/terms/`, `/disclaimer/`, `/editorial-policy/`, `/categories/`, `/ads.txt`,
`/robots.txt` and `/sitemap.xml`. The old `/vuln-watch/` tool was removed on
27 December 2026.
