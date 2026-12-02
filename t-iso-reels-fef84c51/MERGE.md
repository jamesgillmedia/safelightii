# SSIB · reels player + Horizons Photo Lab · how to merge

Both modules are self-contained. Nothing in `index.html` was rewritten; each needs a small hook (four edits). Built from a copy of `/workspace/iso-site` (the archive copy in `/workspace/iso-site-archive` was not touched).

## Where the reels player comes from (found, not rebuilt)
- Portfolio reel player = **gill-sky** repo (`jamesgillmedia/gill-sky`, local clone `/workspace/gs`), `u4-opus-m4/js/reelview.js` + the `.rl-*` rules in `u4-opus-m4/css/sky.css`, commit **64f61a57d7ac66a2d4d2e1f3a754b5f2569e039d** (main). That file is itself the port of **site-v3-pro2** `js/reel.js` + `css/reel.css` (`/workspace/sketches/site-v3-pro2/`, "built to work the way Amy Currell's home page does (our own code)"). Related: Film chapter's "pro2 Scope player" (commit 816fad55) and the Horizon film reel v2 (`/workspace/horizon-reel-v2/js/reel.js`).
- What was kept: the drifting filmstrip under a centre line (~1.1 s of film a second), the shot under the line is the picture, tap = pause / play, drag the picture or the strip = scrub, fill / fit, the layer-on-the-page zoom (the layer grows out of its strip, no page, no navigation).
- What changed for ISO: one continuous timeline of three clips (1 real film cut, 2 and 3 abstract); a scrub bar + play button; a thumb rail of real frames (1 per second); 1-bit chrome from the page's own variables; no AI, no external fonts.

## Reel structure
Every clip opens with the **mark glitch intro** (the ᑕᐣᓯ chrome glitch that dissolves into the shot; `lib2v.with_entrance`, 3.8 s). `final_1.mp4` already had it baked in; `final_2.mp4` and `final_3.mp4` did not, so the same intro was applied to their first 3.8 s (audio kept). Web copies: 720x1280 H.264 main, CRF 24, max 3 Mbit/s, keyframe every 0.5 s (for scrubbing), faststart, AAC 96k.

## Files to copy into the archive copy
```
reels/reels.js  reels/reels.css  reels/media/clip{1,2,3}.mp4  poster{1,2,3}.jpg  thumbs{1,2,3}.jpg
horizons/horizons.js  horizons/horizons.css  horizons/data.js  horizons/img/h01..h15.jpg
```

## The four hook edits in index.html
1. `<head>`: `<link rel="icon" href="data:,">` (stops a favicon 404), `<link rel="stylesheet" href="reels/reels.css">`, `<link rel="stylesheet" href="horizons/horizons.css">` (just before `</head>`).
2. `window.SITE_CLIPS` (top of the page): replace the entries with the three below. The page's own code still builds the Clips list from it (the links now open the player instead of leaving the page).
   ```js
   { label:'Real film cut',  note:'a clip, 9:16', url:'reels/media/clip1.mp4', poster:'reels/media/poster1.jpg', thumbs:'reels/media/thumbs1.jpg', dur:18.9 },
   { label:'Abstract clip 1',note:'a clip, 9:16', url:'reels/media/clip2.mp4', poster:'reels/media/poster2.jpg', thumbs:'reels/media/thumbs2.jpg', dur:15.0 },
   { label:'Abstract clip 2',note:'a clip, 9:16', url:'reels/media/clip3.mp4', poster:'reels/media/poster3.jpg', thumbs:'reels/media/thumbs3.jpg', dur:15.0 }
   ```
   `thumbs` is a 1-per-second sprite (54x96 cells, one row). Rebuild with `ffmpeg -i clip.mp4 -vf "fps=1,scale=54:96,tile=Nx1" -frames:v 1 thumbs.jpg` (N = ceil(seconds)).
3. In the project sheet, right after `<ul id="cliplist"></ul>`: `<div id="reel-mount"></div>`, then the Horizons section:
   `<h2>Horizons Photo Lab</h2><div id="hz-mount"></div>` (move the second one wherever the section should sit; if the Archive layer has its own Horizons door, keep `#hz-mount` there).
4. Before `</body>`: `<script src="reels/reels.js"></script>`, `<script src="horizons/data.js"></script>`, `<script src="horizons/horizons.js"></script>`.

The modules read the page's `--paper --ink --ink-rgb --gridc --dot` variables, `#stage`, `#t-dith #t-fleck #t-grid #t-text` (they mirror the page's live-tune sliders inside their own tune panel), and `body[data-red]`. They add no globals except `SSIBReels` and `SSIBHorizons` (`open() close() state()`), so the Archive layer can open either from its own door.

## Archive layer: "reachable from every page"
Call `SSIBReels.open(0)` / `SSIBHorizons.open()` from any link; both layers sit at z-index 60 over the page and close back to the mount strip. If the Archive layer is deeper than the sheet and needs its own strip, create another `<div id="reel-mount">` where it should live (the module mounts into the first one it finds).

## Horizons Photo Lab: this is a RECREATION
No earlier Horizons code ran on the ISO site, and the old photo-lab code uses other projects' media, so it was **recreated** from the idea of Gill's earlier photo lab (`/workspace/gs-photo-lab/photo-lab/js/horizon.js` "Horizon + contact sheet", also `/workspace/horizon-reel-v2/`): every picture on one line of light, darkest to brightest (or round the colour wheel), measured from the pictures; the numbered contact sheet in the same order; the standing print with its reflection; hearts kept on this device (`localStorage` key `ssib-hz-hearts`); a view-only exposure tune.
Media is ISO only: 11 room photographs already on the page, the film-chapter landscape, 3 stills from the art cuts (h13 to h15). No faces, no private files, no motion-reference files. `horizons/data.js` holds the measured light, hue and saturation per picture; to add a picture, add a row (`f, t, w, h, lum, hue, sat`) and drop the file in `horizons/img/`.

## Tune
Reel tune: dither, flecks, grid, text (mirrors the page), drift speed, rail size, fill / fit. Horizons tune: the same four plus exposure and spread. Nothing is saved. The page's own tune button is unchanged.

## Tests
`tools/qa.py` (needs `tools/serve.py`, which serves HTTP Range for video seeking): `python3 tools/serve.py 8931 &` then `python3 tools/qa.py`. Results in `qa-shots/results.json`.


## In-development mark (reusable snippet)

A tiny, low-contrast, spaced-caps corner label. No banner. Copy into any page of this build:

```html
<div class="devmark caps" aria-hidden="true">in development</div>
```

```css
.devmark { position: fixed; right: 10px; bottom: 8px; z-index: 80; font-family: 'Poppins', system-ui, sans-serif; font-weight: 400; text-transform: uppercase; letter-spacing: .3em; font-size: 8px; color: var(--ink); opacity: .4; pointer-events: none; }
```

## Horizons paper washout (cause and fix)

The exposure slider set a brightness filter on the whole Horizons layer's prints *and* on the reflections under the horizon line. Those reflections sat as ordinary transparent copies on the paper, so when you moved toward lighter pictures (or turned exposure up) the reflected light bleached the ground. The paper itself was never meant to change.

Fix: exposure now lives on a pictures-only wrapper (`.hz-pics`), never on the layer or the paper. Reflections use `mix-blend-mode: multiply`, so they can only darken the paper, never wash it out.

## Five looks (mist field room)

Switcher: the J moon still chooses the base (1bit / night). The red dot is only a red-accent toggle on top of that base — it no longer replaces the paper with a red ground. Hold the red dot (550ms), or use **full safelight** in the tune panel, for the fifth look.

Tune keeps the four existing sliders and adds **contrast**, **brightness** (paper and chrome only, never the pictures) and a labelled **red hue** dial. The day dial stays.

The "Three looks, one room" heading and its paragraph were left as they are (wording change proposed in the report, not applied). The three old figures were replaced with five stills of the mist field room, one for each look, in `looks/`.
