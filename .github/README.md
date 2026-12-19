# Starhop: Ironfall

A first-person combat platformer for the browser: nine courses, nine bosses, Boss Rush, and private online rooms for co-op, races and free-for-all battles for up to four players.

![The start of Ashfield Ridge](../previews/Starhop.jpg)

- **Play offline:** open [Starhop.html](../Starhop.html) in a WebGL 2 browser.
- **Play on your Wi-Fi:** with Node.js 22+, double-click [Start Starhop Wi-Fi.command](../Start%20Starhop%20Wi-Fi.command) on a Mac, or run `npm ci --prefix hop/online && node hop/online/server.mjs --wifi`. See [Home Wi-Fi](../hop/README.md#home-wi-fi).
- **Guide, controls, rooms and hosting:** [hop/README.md](../hop/README.md).
- **Build:** `npm ci && node hop/build.mjs`
- **Test:** `node tests/starhop.mjs` and `npm ci --prefix hop/online && node tests/starhop-online.mjs`
- **Deploy:** [render.yaml](../render.yaml) deploys to Render after [CI](workflows/ci.yml) passes on `main`.
