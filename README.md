# Barton Ting: Portfolio

The portfolio of Barton Ting, a multimedia designer in Hong Kong. It shows one set of
projects in five different worlds, from an endless neon corridor to a shelf of game
cartridges.

**[Visit the live site →](https://comradezi.github.io/corridor-vibed-portfolio/)**

[![Barton Ting's portfolio](assets/share.jpg)](https://comradezi.github.io/corridor-vibed-portfolio/)

## Five ways in

| Version | What it is | Link |
| --- | --- | --- |
| **Corridor** | An endless 3D neon corridor with projects framed on the walls | [Open](https://comradezi.github.io/corridor-vibed-portfolio/corridor.html) |
| **Street** | A pixel art Hong Kong street where every shop is a project | [Open](https://comradezi.github.io/corridor-vibed-portfolio/street/) |
| **Signal** | Huge type in one ink, with pictures that sharpen from coarse dots into colour | [Open](https://comradezi.github.io/corridor-vibed-portfolio/signal/) |
| **Gadget** | A see-through 3D handheld with a cartridge for each project, plus a small game | [Open](https://comradezi.github.io/corridor-vibed-portfolio/gadget/) |
| **Console** | A shelf of cartridges that play on a 90s console and CRT TV | [Open](https://comradezi.github.io/corridor-vibed-portfolio/console/) |

The original Windows 95 desktop portfolio is kept at
[`/legacy/`](https://comradezi.github.io/corridor-vibed-portfolio/legacy/).

## Switching the main page

The root `index.html` is a tiny redirector. The version shown when someone visits
`bting.io` (or the GitHub Pages address above) is set by one line in it:

```js
var MAIN = "console/";
```

Change it to `"signal/"`, `"street/"`, `"gadget/"`, `"console/"` or `"corridor.html"`,
commit and push. The address bar then shows that version's own address (for example
`bting.io/signal/`); every version stays reachable at its own address either way.
Query strings and `#hash` are passed through to the chosen page.

## Things to try in the corridor

- **Travel:** scroll or swipe to move, and click a frame to open its project.
- **Run around:** `W` `A` `S` `D` moves the avatar, `Space` jumps (twice to flip) and `F`
  waves. On touch, swipe sideways, tap the avatar or hold it.
- **Collect diamonds:** one hides near every project. They unlock new avatars, and finding
  them all unlocks a gold finish.
- **See everything:** press `O` for a grid of all projects with filters.
- **Change the mood:** switch between green, orange and cyan in the bottom-left corner.
  `M` turns the sound on or off.
- **Get help:** press `?` or `H` for the full list of controls.

## Run it locally

The site is plain HTML, CSS and JavaScript, with nothing to install or build. It needs a
local server because browsers block its modules when you open the file directly. With
Python installed, run this from the project folder:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>. It redirects to the current main page (see
[Switching the main page](#switching-the-main-page)); every version is also at its own
address: `/street/`, `/signal/`, `/gadget/`, `/console/`, `/corridor.html` and
`/legacy/`.

If your copy includes `serve.py`, use `python serve.py 8000` instead. It also supports
skipping through videos and loading pictures from other sites into the 3D scene.

Three.js is included in `vendor/`, but much of the project media is hosted online, so you
need a connection to see everything.

## Updating the site

### 1. Add or edit a project

All five versions read their projects from [`projects.js`](projects.js). Add an entry to
`window.PROJECTS`:

```js
{
  id: "my-project",              // unique, no spaces; also the project's link
  title: "MY PROJECT",
  category: "Brand",
  year: "2026",
  type: "image",                 // or "video"
  thumb: "assets/cover.webp",    // picture on the corridor wall
  gallery: [
    "assets/cover.webp",
    { type: "video", src: "assets/clip.mp4", thumb: "assets/poster.webp" }
  ],
  description: "What it is.",
  tags: ["3D", "Pop-up"]
},
```

The guide at the top of `projects.js` explains every field, including credits, 3D scans
and the look of the corridor around each project. The same file holds the About text
(`window.ABOUT`) and the overview filters (`window.FILTERS`).

### 2. Prepare the pictures

After adding pictures or videos, run these from the project folder:

```bash
pip install pillow numpy
python signal/make_tones.py
python gadget/make_screens.py
python console/make_art.py
```

They also need [Node.js](https://nodejs.org), and [ffmpeg](https://ffmpeg.org) for videos.
Finished pictures are skipped, so it's safe to run them again.

### 3. Publish

Pushing to `master` publishes the whole repository to two places:

- **GitHub Pages**, at `comradezi.github.io/corridor-vibed-portfolio/`, via the workflow
  in `.github/workflows/static.yml`.
- **Cloudflare Worker `tingos`**, which serves `bting.io`. Its settings are in
  `wrangler.jsonc`; keep `"name": "tingos"` so the domain and certificate already
  attached to that Worker stay in place. `.assetsignore` keeps build helpers (Python
  scripts, this README, `wrangler.jsonc`) from being uploaded.

Include `vendor/`, since the 3D versions depend on it. Both hosts serve this one
repository, so the switching line above applies to both.

## Hidden tools

These work in the corridor version.

| Tool | Open with | What it does |
| --- | --- | --- |
| Project editor | `Ctrl+Shift+E` or `#admin` | Add, edit and reorder projects, then download `projects.js` |
| Tuning editor | `Ctrl+Shift+F` or `#tuning` | Adjust movement, camera, fog, glow and avatar live, then export `tunings.js` |
| 3D scan editor | `Ctrl+Shift+G` | Set up the 3D scan gallery, then download `gsplats.js` |

On a Mac, use `Cmd` instead of `Ctrl`. The editors don't save to the site: to keep your
changes, replace the matching file in the project folder with the one you download.

You can also drop a `.json` file containing a list of projects onto the page to preview it.

Add these to the end of the address to go straight to something:

| Link | Goes to |
| --- | --- |
| `#murakami` | A project, using its `id` |
| `#all` | The overview of all projects (`#work` in Street and Console) |
| `#about` | About and contact |
| `#intro` | The full opening sequence again |

## Customising

| To change | Edit |
| --- | --- |
| Corridor theme colours | `THEMES` in [`js/main.js`](js/main.js) |
| Corridor size, speed, fog and glow | `TUNING` in [`js/corridor.js`](js/corridor.js), or the tuning editor |
| Avatars | `window.CHARACTERS` in [`tunings.js`](tunings.js), with models in `assets/characters/` |
| Street shop names, colours and buildings | [`street/shops.js`](street/shops.js) |
| Street shop window pictures | `street/art/windows.png`: one row per project, three 64×42 pictures each |
| Signal title line breaks and inks | The top of [`signal/main.js`](signal/main.js) |
| Gadget cartridge names and colours | [`gadget/carts.js`](gadget/carts.js) |
| Console cartridge names, logos and colours | [`console/games.js`](console/games.js) |
| Mirror room videos (CASETiFY Cube) | [`assets/mirrorroom/shows.js`](assets/mirrorroom/shows.js) |
| Console playable games (shared with Gadget) | [`console/arcade.js`](console/arcade.js) |
| Console label art | The recipes in [`console/make_art.py`](console/make_art.py) |

A new project works without any of these. Street, Gadget and Console give it default
colours until you add an entry.
