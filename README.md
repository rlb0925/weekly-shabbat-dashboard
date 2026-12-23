# Shabbat, Together

A central weekly Shabbat dashboard for eight Chabad communities.

## How updates work
GitHub Actions checks the configured official websites every six hours and can also be run manually from Actions → Refresh Shabbat information → Run workflow.

Each community has its own source URL and local time zone. The updater does not use a shared generic location or silently substitute another community's schedule. A card is marked Verified only when candle lighting, Shabbat ending, and the weekly Torah portion are all found on that community's official source. Otherwise it displays Needs checking.

## Source notes
- West Palm's exact official community website still needs confirmation. The Palm Beach Island Chabad site is not assumed to be the West Palm source.
- Beach Haven means Beach Haven Jewish Center at 723 Avenue Z, Brooklyn, NY 11223. Its prayer schedule page gives service times relative to candle lighting but does not publish weekly candle lighting and Havdalah. This card stays pending until a direct weekly source is confirmed.
- Conservative extraction is intentional. If a site uses a different page layout, it needs a source-specific parser before it can be marked verified.

## Publish with GitHub Pages
1. Open Settings → Pages.
2. Under Build and deployment, choose Deploy from a branch.
3. Select branch main and folder /(root), then Save.
4. The published site will be at https://rlb0925.github.io/weekly-shabbat-dashboard/.

## Files
- index.html, styles.css, app.js: dashboard interface
- communities.json: separate source and time-zone configuration
- data.json: latest checked results
- scripts/update-shabbat.mjs: source reader
- .github/workflows/refresh-shabbat.yml: scheduled refresh

No API keys or secrets are required for the current public-source workflow.