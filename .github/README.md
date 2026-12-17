# Starhop: Ironfall

A first-person combat platformer for the browser: nine courses, nine bosses, Boss Rush, and private online rooms for co-op, races and free-for-all battles for up to four players.

![The start of Ashfield Ridge](../previews/Starhop.jpg)

- **Play offline:** open [Starhop.html](../Starhop.html) in a WebGL 2 browser.
- **Guide, controls, rooms and hosting:** [hop/README.md](../hop/README.md).
- **Build:** `npm ci && node hop/build.mjs`
- **Test:** `node tests/starhop.mjs` and `npm ci --prefix hop/online && node tests/starhop-online.mjs`
- **Deploy:** [render.yaml](../render.yaml) deploys to Render after [CI](workflows/ci.yml) passes on `main`.
