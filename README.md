# BARTON TING — TRON Corridor Portfolio

A single-page portfolio that drops the visitor into a **3D, never-ending neon
grid corridor**. Scroll (or swipe) to travel forward forever; the corridor bends
to the right near the vanishing point and fades into fog, so there is no visible
end. Projects hang on the corridor walls as photo frames — click or tap one to
open a small popup window with the full project.

![Theme](assets/thumb-1-sector.png)

---

## Four versions

- `index.html`: the 3D neon corridor described below.
- `street/index.html`: a pixel art Hong Kong street where every shop is a project.
  It reads the same `projects.js`, so new projects appear in both. Shop names,
  colours and buildings are set in `street/shops.js`; the pictures in the shop
  windows are `street/art/windows.png` (one row per project, three 64x42 pictures).

- `signal/index.html`: huge type in one ink. Pictures arrive as coarse dots and
  sharpen into colour as you scroll to them. Also reads `projects.js`. After adding
  pictures, run `python signal/make_tones.py` once so they get dots too; without
  that they still show, as plain pictures. Title line breaks and inks are at the
  top of `signal/main.js`.

- `gadget/index.html`: a see-through handheld in real 3D, with one cartridge per
  project plus a small game. Reads `projects.js` too. After adding pictures, run
  `python gadget/make_screens.py` once so they appear on its screen and cartridge.
  Cartridge names and colours, and the shell colours, are in `gadget/carts.js`.
  It uses the 3D library in `vendor/three`, so publish that folder with it.

---

## Run it

Three.js is vendored locally (`vendor/three/`), so the site works fully offline —
no CDN. The page uses ES modules, so it must be served over HTTP rather than
opened directly from the file system.

**Option A — Python (bundled with this environment):**

```powershell
python serve.py 8000 0.0.0.0
```

then open <http://localhost:8000>. `serve.py` is a tiny static server that adds
HTTP Range support, so the portfolio's videos can stream and seek properly
(`python -m http.server` works for viewing but does not support video seeking).

**Option B — any static server** (VS Code "Live Server", `npx serve`, etc.) and
open the URL it prints.

> If you must open `index.html` by double-clicking: the *data* (`projects.js`)
> is a plain script so it works, but the 3D engine will be blocked by the
> browser's module security. Use a local server for the real experience.

---

## Editing your projects (no code required)

Everything you add or change lives in one file: **`projects.js`**.

```js
window.PROJECTS = [
  {
    id: "my-project",          // unique slug (no spaces)
    title: "MY PROJECT",       // shown in the popup
    category: "Brand",         // kicker line
    year: "2025",
    type: "image",             // "image" or "video"
    media: "assets/my-image.png",   // image OR video URL (single-item fallback)
    thumb: "assets/my-image.png",   // (optional) wall-frame thumbnail
    hero: "assets/wide.png",        // (optional) large image on the project page
    gallery: [                      // (optional) rows of images/videos
      "assets/a.png",
      { type: "video", src: "clip.mp4", thumb: "poster.png" }
    ],
    description: "What it is.",
    role: "Designer / Developer",   // (optional) your role
    client: "Client Co.",           // (optional) who it was for
    tools: ["Three.js", "Figma"],   // (optional) tools / software
    duration: "3 weeks",            // (optional) time frame
    caseStudy: [                    // (optional) multi-paragraph write-up
      "First paragraph.",
      "Second paragraph."
    ],
    tags: ["Design", "3D"],
    link: "https://..."        // (optional) external "OPEN ↗" button
  },
  // ...add as many as you like
];
```

- **`hero`** (optional) → the large image or video at the top of the project
  page. Defaults to the first gallery item. Tall artwork is shown whole; wide
  photos fill the frame.
- **`gallery`** (optional) → rows of mixed images/videos, uncropped. Each item is
  a URL string (video is auto-detected from `.mp4`/`.webm`/`.mov`/…) or an object
  `{ type, src, thumb }`. Click one to view it full screen (`Esc` to go back).
- **`embeds`** (optional) → `<iframe>` snippets. The first 3D scan or model
  (Luma, Sketchfab) opens the page and is unloaded when it closes; the rest,
  such as YouTube, load on click below the gallery.
- **`world`** (optional) → how the corridor looks around the project. Anything
  left out is picked from the cover image:
  `{ line, accent, spark, surface, fog, floor, particles }`.
  `floor`: none, flowers, hazard, lanes, disco, tiles. `particles`: none, motes,
  flowers, hex, warp, glints, paper, bubbles. The tuning editor's `worldStrength`
  fades all worlds (0 = theme colour only).
- **`role` / `client` / `tools` / `duration`** (optional) → facts beside the
  description. **`caseStudy`** lines written as `Role: names` become a credit
  list; other lines are paragraphs.
- Inside a project page, `←` / `→` or the buttons at the bottom go to the
  previous / next project.
- The name and subtitle in the top-left come from `window.ABOUT`.
- Images default their wall thumbnail to `media`; videos need a `thumb`.
- Reorder, add, or remove entries — the corridor rebuilds automatically on
  reload. Nothing else needs to change.

---

## Admin editor & drag-and-drop

- **Hidden admin mode** — press **Ctrl+Shift+E** (or **Cmd+Shift+E**) to open an
  in-browser editor. Add, edit, reorder and delete projects without touching code,
  then:
  - **APPLY** rebuilds the corridor live from your changes, and
  - **DOWNLOAD projects.js** exports the current data as a file you can drop back
    into this folder to persist it.
  Opening the site with **`#admin`** in the URL (e.g. `http://localhost:8000/#admin`)
  also opens the editor.
  - In the editor, each project's `gallery` is one item per line — a plain URL
    (`assets/a.png`) or a JSON object
    (`{"type":"video","src":"clip.mp4","thumb":"poster.png"}`).
- **Drag-and-drop JSON** — drop a `projects.json` (a JSON array with the same
  shape as `projects.js`) anywhere on the page to load a whole new portfolio
  instantly.
- **Deep links** — every project has a shareable URL: `#<id>` (e.g.
  `http://localhost:8000/#sector`). Opening it flies the corridor straight to that
  project and opens its popup. Opening any project also updates the address bar to
  that hash, so you can copy the URL to send someone directly to a project.

---

## Tuning editor (hidden)

Press **Ctrl+Shift+F** (or open `#tuning`) to open a hidden editor for the feel
knobs. It's segmented by source — **corridor.js** (movement, camera, fog, bloom,
speed FX, streaks, dust, sheen, parallax, tween) and **main.js** (picker tilt/
opacity, heading scramble) — and every change applies live. Buttons:

- **AVATAR** dropdown swaps the runner character that roams the corridor
  (idle/walk/run, faces the scroll direction, follows the pointer). A **RANDOM
  EACH VISIT** toggle next to it picks a different avatar on every refresh. The
  choice is saved in `localStorage`. Add more by dropping a GLB into
  `assets/characters/` and adding an entry to `window.CHARACTERS` in
  `projects.js` (each needs Idle/Walk/Run clips; optional `scale` for size).
- **RESET DEFAULTS** — restore the values baked into the code.
- **EXPORT tunings.js** — download the current values as `tunings.js`. Drop that
  file next to `index.html` and reload, and the site boots with those tunings.

---

## Overview

**VIEW ALL PROJECTS** (or `O`, or a link ending in `#all`) gathers every photo
into a grid. The filters come from `window.FILTERS` in `projects.js`; a filter
that matches nothing is not shown. **WHEEL** opens the older scroll-wheel list.

## Sound

On by default, though browsers keep it silent until the first click, tap or key.
The button or `M` turns it off, and that is remembered. Everything is
generated in the browser by `js/sound.js`. One tune plays throughout; `world.sound`
picks the lead instrument and drum level for each project: bright, dark, space,
disco, retro, warm, glass, paper or night. Music dips while a project page is open
and stops while a video plays.

## Playable avatar

`W A S D` run and side-step, `SPACE` jumps (twice to flip), `F` waves. On touch:
swipe sideways, tap the avatar, hold the avatar. One diamond hides near every
project; every second one unlocks an avatar and all of them unlock the gold
finish. Progress is stored in the visitor's browser.

---

## Opening sequence

The full opening plays on a visitor's first visit and any click, key or scroll
skips it. Later visits get a short light-up, and project links skip it entirely.
Open `#intro` to replay it.

---

## Themes

Three TRON color themes live in the bottom-left corner: **Neon Green**
(default), **Neon Orange**, **Neon Cyan**. The HUD, corridor grid, frame borders
and glow all switch together. The choice is remembered in `localStorage`.

To change the exact colors, edit the `THEMES` object at the top of
[`js/main.js`](js/main.js).

---

## Tuning the corridor

All the "feel" numbers are grouped under `TUNING` at the top of
[`js/corridor.js`](js/corridor.js):

| Key | What it does |
| --- | --- |
| `radius` | corridor curve radius (larger = gentler bend) |
| `width` / `height` | corridor cross-section |
| `eyeHeight` | camera height |
| `fogNear` / `fogFar` | how far you can see before the corridor fades out |
| `bloomStrength` / `bloomRadius` / `bloomThreshold` | neon glow |
| `idleDrift` | slow auto-cruise speed (set `0` to disable) |
| `scrollGain` / `dragGain` / `friction` / `maxVel` | scroll & inertia feel |

---

## Design assets

The placeholder artwork in `assets/` was generated with
[VectorCraft](https://getartcraft.com/apps/vectorcraft) (a headless Illustrator-
style CLI) as neon line compositions. FigCraft was requested for layout work but
is not installed on this machine, so the wireframe/prototype step was done
directly in code. Replace `assets/thumb-*.png` with your own project imagery
any time.

---

## Next-iteration ideas

- Mobile swipe sensitivity / haptics tuning.
- Project caption labels on the wall frames.
- Keyboard focus + screen-reader labels on frames.
- Audio-reactive or time-based frame glow.
- Per-project accent colors and tag filtering.
