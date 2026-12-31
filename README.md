# Krishnawa's Blog (krishnawa.github.io)

The source of <https://krishnawa.github.io/>: an electronics blog built with
[Jekyll](https://jekyllrb.com/) and the [Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy)
theme, published by GitHub Pages through GitHub Actions.

On top of plain Chirpy this blog has its own tools for KiCad hardware:

- a **KiCanvas viewer** for schematics and PCBs inside any post, in the blog's light and dark colours
- **board pages** made from a KiCad project in one command: Blender photo renders, a 3D model,
  schematic with sheet tabs, PCB view, 3D exploded stackup and a components list (BOM)
- a **dark mode** in the colours of Krishnawa's own KiCad theme
- **code blocks** with a download button and file tabs, and code pulled straight from a GitHub
  folder ([`docs/code-blocks.md`](docs/code-blocks.md))

**Just want to use the tools?** Start with [`docs/HOW-TO-USE-THE-TOOLS.md`](docs/HOW-TO-USE-THE-TOOLS.md):
every tool and option on one page, with copy-and-paste examples.

This README is the full rebuild guide: if the PC is reinstalled, follow it from the top and
everything comes back. The deep, line-by-line guide for board pages is
[`docs/board-pages.md`](docs/board-pages.md).

---

## Contents

1. [What is where](#1-what-is-where)
2. [Setting up a new PC from zero](#2-setting-up-a-new-pc-from-zero)
3. [Previewing the blog on your PC](#3-previewing-the-blog-on-your-pc)
4. [Writing a post](#4-writing-a-post)
5. [Publishing (GitHub Actions) and the Pages setting that must stay right](#5-publishing)
6. [KiCanvas: schematics and PCBs in a post](#6-kicanvas-schematics-and-pcbs-in-a-post)
7. [Board pages: KiCad project → blog page](#7-board-pages)
8. [How the Blender renders work](#8-how-the-blender-renders-work)
9. [Theme and colours (light and dark)](#9-theme-and-colours)
10. [Every tool and script, and how to use it](#10-every-tool-and-script)
11. [Every file you might edit](#11-every-file-you-might-edit)
12. [Troubleshooting](#12-troubleshooting)
13. [History: what was done and when](#13-history)

---

## 1. What is where

```text
.
├── _config.yml                 Site settings (title, social links, comments, timezone, permalinks)
├── _posts/                     Blog posts (Markdown). _posts/Dev/ holds drafts kept out of the site (name starts with _)
├── _tabs/                      Sidebar pages: About, Archives, Categories, Tags
├── _data/
│   ├── contact.yml, share.yml  Chirpy sidebar contact icons and share buttons
│   ├── diagrams/<name>.yml     One settings file per clickable block diagram (yours to edit)
│   └── boards/<board>.yml      Board page data, WRITTEN BY tools/board/make_board.py (don't edit)
├── _includes/
│   ├── kicanvas.html           {% include kicanvas.html %}: schematic / PCB viewer
│   ├── block-diagram.html      {% include block-diagram.html %}: clickable block diagram
│   └── board.html              {% include board.html %}: a full board page
├── _plugins/posts-lastmod-hook.rb   Sets "last updated" on posts from git history
├── _sass/kicad-dark.scss       Dark mode colours (from the KiCad theme)
├── assets/
│   ├── css/jekyll-theme-chirpy.scss  Chirpy's stylesheet entry, loads kicad-dark
│   ├── css/kicanvas.css        Viewer frame styles
│   ├── css/board.css           Board page styles
│   ├── css/style.scss          Old hover style for schematic frames (not loaded by any page today)
│   ├── js/kicanvas.js          KiCanvas itself (a local copy of the kicanvas.org build)
│   ├── js/kicanvas-chirpy.js   Glue: colours, light/dark, loading message, sheet tabs
│   ├── js/board.js             Board page behaviour (tabs, 3D, BOM filters, stackup)
│   ├── boards/<board>/         Renders, model.glb, block diagrams, components.csv (WRITTEN BY the script)
│   ├── img/                    Post pictures and the avatar (bw_dp.png)
│   └── lib/                    Git submodule chirpy-static-assets (only used if self_host is on)
├── tools/
│   ├── run.sh                  Local preview server
│   ├── test.sh                 Production build + link check (same as CI)
│   └── board/                  The board page tools (section 7 and 10)
├── docs/HOW-TO-USE-THE-TOOLS.md  Every tool and option on one page (start here)
├── docs/board-pages.md         Detailed board page guide
├── docs/block-diagrams.md      Clickable block diagrams: every setting, and how the code works
├── docs/code-blocks.md         Code blocks: download button, file tabs, code from GitHub
├── docs/buddy-sim.md           Playable BeeDeskBuddy simulator
├── docs/beeduo-link.md         BeeDuo-Link device and diagrams
├── docs/front-3d.md            Interactive 3D front of the Xpulse 200 4V
├── .github/workflows/pages-deploy.yml   Build and deploy to GitHub Pages
├── Gemfile                     Ruby gems: jekyll-theme-chirpy ~> 7.2, html-proofer
├── .ruby-version               3.4.8 (local); CI uses Ruby 3.3
├── .devcontainer/, .vscode/    VS Code dev container and tasks (optional)
└── index.html, LICENSE, .nojekyll, .editorconfig, .gitattributes, .gitignore, package.json
```

The site uses Chirpy as a **gem** (the "Chirpy Starter" way): the theme's layouts live inside the
installed gem, not in this repo. Only the files above are ours. To look inside the theme:
`bundle info --path jekyll-theme-chirpy`.

---

## 2. Setting up a new PC from zero

Written for Ubuntu / Debian (the PC this was made on). Other systems: see
[Jekyll's install guide](https://jekyllrb.com/docs/installation/).

### 2.1 Git and the repo

```bash
sudo apt update
sudo apt install git
git config --global user.name  "Krishnawa"
git config --global user.email "<your GitHub email>"

mkdir -p ~/git && cd ~/git
git clone https://github.com/Krishnawa/krishnawa.github.io.git
cd krishnawa.github.io
```

To push you need to be signed in to GitHub: either an SSH key
(`ssh-keygen -t ed25519`, then add `~/.ssh/id_ed25519.pub` at GitHub → Settings → SSH keys, and
clone with `git@github.com:Krishnawa/krishnawa.github.io.git`), or the GitHub CLI
(`sudo apt install gh && gh auth login`).

The `assets/lib` submodule is **not** needed (the site loads its libraries from a CDN). Only if
you ever set `assets.self_host.enabled: true` in `_config.yml`, run `git submodule update --init`.

### 2.2 Ruby, Bundler and Jekyll

Chirpy 7.2 needs Ruby 3.1 or newer. CI builds with Ruby 3.3; this PC used 3.4.8 (`.ruby-version`).

**Simple way (system Ruby):**

```bash
sudo apt install ruby-full build-essential zlib1g-dev
# install gems in your home folder, not system-wide
echo 'export GEM_HOME="$HOME/gems"'          >> ~/.bashrc
echo 'export PATH="$HOME/gems/bin:$PATH"'    >> ~/.bashrc
source ~/.bashrc
gem install bundler jekyll
```

**Exact version way (rbenv, reads `.ruby-version`):**

```bash
sudo apt install rbenv build-essential libssl-dev libyaml-dev zlib1g-dev libffi-dev
rbenv init && exec $SHELL
git clone https://github.com/rbenv/ruby-build.git "$(rbenv root)"/plugins/ruby-build
cd ~/git/krishnawa.github.io
rbenv install 3.4.8        # picks up .ruby-version
gem install bundler
```

Then, in the repo:

```bash
bundle install             # installs jekyll-theme-chirpy, jekyll, html-proofer and friends
```

`Gemfile.lock` is not committed (it is in `.gitignore`), so this always takes the newest
Chirpy 7.x. Jekyll itself comes in through the theme gem, so `gem install jekyll` is optional.

### 2.3 Node.js

**Not needed.** `package.json` only lists `coffeescript` as a dev tool and nothing in the build
uses it. The theme's JavaScript comes ready-built inside the gem.

### 2.4 Only for board pages (section 7)

| Tool | Why | Install |
|---|---|---|
| KiCad 8 or newer (here KiCad 10) | `kicad-cli` exports the board as GLB / renders | `flatpak install flathub org.kicad.KiCad` (or the KiCad PPA) |
| Blender 4.2 or newer | Photo-like renders and the 3D model | `flatpak install flathub org.blender.Blender` |
| Python 3 with PyYAML and Pillow | Runs `make_board.py` | `sudo apt install python3 python3-yaml python3-pil` |
| Your hardware repos | The scripts read the KiCad files from them | e.g. `git clone https://github.com/Krishnawa/BEEWATCH ~/git/BEEWATCH` |

The scripts find KiCad and Blender either on the `PATH` or as Flatpaks, by themselves. Blender
uses an NVIDIA card (OptiX/CUDA) when there is one; otherwise it falls back to the CPU (slower).

Also clone every hardware repo a board page uses, at the path its settings file says
(`local_repo:` in `tools/board/boards/<board>.yml`, e.g. `~/git/BEEWATCH`).
If 3D models are in a git submodule there, run `git submodule update --init` in that repo.

Optional: `tools/board/add-desktop-button.sh` puts an **Update board pages** button in the app
menu (section 10).

### 2.5 Check that it all works

```bash
cd ~/git/krishnawa.github.io
bash tools/test.sh         # builds like the server does and checks every link
bash tools/run.sh          # preview at http://127.0.0.1:4000
```

---

## 3. Previewing the blog on your PC

```bash
cd ~/git/krishnawa.github.io
bash tools/run.sh                 # = bundle exec jekyll s -l -H 127.0.0.1  (live reload)
bash tools/run.sh -p              # same, but in production mode (as the live site)
bash tools/run.sh -H 0.0.0.0      # reachable from your phone on the same Wi-Fi
```

Open <http://127.0.0.1:4000>. Pages rebuild by themselves when you save a file
(not `_config.yml`: stop with Ctrl+C and start again after changing it).

In VS Code: *Terminal → Run Build Task* (Ctrl+Shift+B) runs **Run Jekyll Server**;
**Build Jekyll Site** runs `tools/test.sh` (from `.vscode/tasks.json`).

---

## 4. Writing a post

Create `_posts/YYYY-MM-DD-Title-with-dashes.md`:

```markdown
---
title: My new board
date: 2026-12-20 20:00:00 +0530
categories: [Hardware, Boards]
tags: [kicad, esp32]
description: One line shown in lists and search results.
image:
  path: /assets/img/my-post/cover.webp
  alt: The finished board
toc: true          # table of contents on the right (default true)
comments: true     # giscus comments (default true)
---

Text in Markdown...

![A photo](/assets/img/my-post/photo.webp){: width="700" }
_Caption in italics right under the picture_

> A tip box.
{: .prompt-tip }
```

Notes:

- The address of a post is `/posts/<title-from-file-name>/` (set in `_config.yml`).
- Times are India time (`timezone: Asia/Kolkata`). A post dated in the future is **not shown** on
  the live site until that time.
- Put pictures in `assets/img/<something>/`. WebP or compressed JPG keeps the site fast.
- Prompt boxes: `.prompt-tip`, `.prompt-info`, `.prompt-warning`, `.prompt-danger`.
- Maths (`math: true`) and diagrams (`mermaid: true`) can be switched on per post in the front matter.
- Drafts: keep them in `_posts/Dev/` with a name starting with `_` (Jekyll skips them), or in a
  `_drafts/` folder (shown only with `bundle exec jekyll s --drafts`).
- "Last updated" on a post is filled in automatically from git (`_plugins/posts-lastmod-hook.rb`)
  once the post has more than one commit.
- Comments use [giscus](https://giscus.app/) on the repo `Krishnawa/krishnawa.github.io_comments`
  (settings in `_config.yml` → `comments.giscus`).
- Sidebar pages are in `_tabs/` (`about.md` is the About page).
- Chirpy's full writing guide: <https://chirpy.cotes.page/posts/write-a-new-post/>.

---

## 5. Publishing

```bash
cd ~/git/krishnawa.github.io
git status
git add -A
git commit -m "New post: ..."
git push                         # to main
```

A push to `main` starts the **Build and Deploy** workflow (`.github/workflows/pages-deploy.yml`):

1. checks out the repo with full history (for the last-modified dates),
2. sets up Ruby 3.3 and `bundle install` (cached),
3. `JEKYLL_ENV=production bundle exec jekyll b`,
4. tests the built site with `htmlproofer` (broken internal links or missing images **fail the build**,
   and then nothing is published),
5. uploads the site and deploys it to GitHub Pages.

Watch it at <https://github.com/Krishnawa/krishnawa.github.io/actions>. It takes 1–3 minutes.
You can also start it by hand there: *Build and Deploy → Run workflow*.

Pushes that change **only** `README.md`, `LICENSE` or `.gitignore` do not start a deploy
(they don't change the site).

### ⚠️ The Pages setting that must stay right

GitHub → repo **Settings → Pages → Build and deployment → Source** must be **GitHub Actions**.

**Not** "Deploy from a branch". With "Deploy from a branch", GitHub runs its own
"pages build and deployment" on every push, which publishes the raw branch without the Chirpy
build. It races the real build, and whichever finishes last wins. On 2026-12-18 this caused a
**404 outage**: the raw branch deploy overwrote the real site. If the site ever shows 404 or
unstyled pages after a push:

1. Settings → Pages → Source → choose **GitHub Actions**.
2. Actions → **Build and Deploy** → **Run workflow** on `main`.
3. Wait for the green tick, then reload the site with Ctrl+Shift+R.

In the Actions list you should only ever see **Build and Deploy** runs, never
"pages build and deployment".

Before a big push you can run the same check as the server: `bash tools/test.sh`.

Don't change the workflow file unless you know why: it is the stock Chirpy one and works.

---

## 6. KiCanvas: schematics and PCBs in a post

Any post can show a live, zoomable KiCad file from a **public** GitHub repo:

```liquid
{% include kicanvas.html src="https://github.com/Krishnawa/BEEWATCH/blob/main/Kicad/BEEWATCH%20MK2/ESP32.kicad_sch" title="ESP32" %}
```

| Parameter | Meaning |
|---|---|
| `src` | **Required.** A GitHub "blob" link (turned into a raw link by itself), any https URL that allows CORS, or a site path like `/assets/kicad/x.kicad_sch`. Several files separated by commas load into **one** viewer (all sheets of a project) |
| `title` | Text in the bar above the viewer (default: the file name) |
| `height` | `600` (px, default) or e.g. `70vh` |
| `controls` | `none` (still picture), `basic` (default: pan, zoom, download, full screen), `full` (with side panels) |
| `controlslist` | Passed to KiCanvas, e.g. `"nodownload"` |
| `link` | `false` hides the "View source" link |

Works for `.kicad_sch` and `.kicad_pcb`. With several sheets the viewer shows **sheet tabs** under
the drawing, numbered and named like in KiCad; arrows appear when they don't all fit and the row
scrolls sideways. Avoid commas in sheet file names (`&` is fine).

How it is put together:

- `_includes/kicanvas.html` makes the frame and loads the files below once per page.
- `assets/js/kicanvas.js` is KiCanvas itself, kept as a local copy. The include loads
  `site.kicanvas.script` if you set it in `_config.yml`, otherwise `https://kicanvas.org/kicanvas/kicanvas.js`.
- `assets/js/kicanvas-chirpy.js` must load **before** KiCanvas. It:
  - sets the drawing colours: `LIGHT_COLORS` / `DARK_COLORS` for schematics
    (dark = Krishnawa's KiCad theme `My-Colour-Scheme/Kicad/Krishnawa.json`),
    `LIGHT_BOARD` / `DARK_BOARD` for PCBs (front copper red, back copper blue, gold outline,
    dark silkscreen in light mode, warm white in dark mode), so the **PCB follows light/dark too**
    (KiCanvas' own board palettes are all dark),
  - follows the blog's theme switch at once; the ◐ button on a viewer flips just that viewer,
  - shows "Loading…" / "This file couldn't be loaded.",
  - builds the sheet tabs (and hides KiCanvas' "Project" panel button).
- `assets/css/kicanvas.css` styles the frame with `--kc-*` tokens that follow Chirpy's colours.

To change a drawing colour, edit its `rgb(...)` in `kicanvas-chirpy.js`.

---

## 7. Board pages

A board page shows one KiCad board the way Antmicro's open hardware portal does. Boards so far:

| Board | Settings | Post |
|---|---|---|
| BEEWATCH MK2 | `tools/board/boards/BEEWATCH-MK-Part-2.yml` | `_posts/2026-12-17-BEEWATCH-MK2-Part-2.md` |
| DRL Control | `tools/board/boards/DRL-Control.yml` | `_posts/2026-12-17-DRL-Control-Board.md` |

What the page has:

- a **photo-like render** (Blender) with a **Top / Bottom / 3D** switch. Hover zooms in a little
  and a light shine sweeps across at 45°. **3D** is a model you turn with the mouse
  (Google's `<model-viewer>`). Tall boards are framed fully, not cut off.
- **See on GitHub** and download buttons (production zip, assembly PDF, ...)
- tabs: **Block diagram**, **Schematic** (KiCanvas with scrollable sheet tabs),
  **PCB** (User layers hidden, zoomed to the board, colours follow light/dark),
  **Stackup**, **Components list**
- **Stackup**: summary tiles, a 3D **exploded stack** that tilts with the mouse, layers in their
  real order from the top of the board down (as in KiCad's Physical Stackup), not to scale so thin
  copper still shows; pointing at a layer lifts it out. A list beside it gives thickness bars,
  material, εr and copper weight in oz
- **Components list (enhanced BOM)**: four tiles (parts, fitted parts, lines, lines with a part
  number), a coloured bar by kind of part, filter chips (ICs, transistors, diodes & LEDs, crystals,
  inductors, capacitors, resistors, connectors, other), a search box, rows grouped by kind as
  small cards, datasheet links, "do not fit" parts greyed, a **CSV** download
- full-screen button, and links straight to a tab: `/posts/BEEWATCH-MK2-Board/?tab=stackup`
  (tab names: `block-diagram`, `schematic`, `pcb`, `stackup`, `bom`)

### 7.1 Everyday routine (after changing a board in KiCad)

1. Save in KiCad, **commit and push the hardware repo**. The page is built only from what is on
   GitHub (the script fetches the branch through your local clone), never from unsaved work.
2. Refresh the page data:

   ```bash
   cd ~/git/krishnawa.github.io
   tools/board/make-board.sh beewatch-mk2 --serve     # one board, then preview
   tools/board/make-board.sh --all                    # every board, then a test build
   ```

   (or press **Update board pages** in the app menu)
3. Check <http://127.0.0.1:4000>, then publish:

   ```bash
   git add _data/boards assets/boards _posts tools/board
   git commit -m "Update BEEWATCH MK2 board page"
   git push
   ```

### 7.2 A new board

```bash
cp tools/board/boards/_template.yml tools/board/boards/my-board.yml
# fill it in (title, repo, local_repo, kicad_dir, project, downloads, block_diagrams, post date...)
tools/board/make-board.sh my-board --serve
```

The first run also **creates the post** in `_posts/` (with `board: my-board` and
`{% include board.html %}`). Later runs never touch the post, so write your own text under the
include line. Every setting is explained in
[`docs/board-pages.md` §4](docs/board-pages.md#4-the-settings-file-line-by-line).

The most used settings:

| Setting | Meaning |
|---|---|
| `repo`, `branch`, `local_repo` | GitHub `owner/name`, branch, and your clone on this PC |
| `kicad_dir`, `project` | Folder of the `.kicad_pro` inside the repo, and its name without `.kicad_pro` |
| `renders` | `blender` (recommended), `kicad` (KiCad's quick render), or your own `top:`/`bottom:` PNGs |
| `render_samples` | Blender quality: 128 quick, 256 good, 512 smoothest |
| `render_exposure` | Leave out (automatic). `0.5` brighter, `-0.5` darker |
| `model3d` | `true` adds the 3D button (needs `renders: blender`) |
| `downloads` | Buttons: `label`, `file` (inside `kicad_dir`), `icon` (Font Awesome name) |
| `block_diagrams` | `diagram:` (clickable, a name from `_data/diagrams/`) or `file:` (SVG/PNG from the top of the repo), or `[]` |
| `post` | Date, categories and tags for the post made on the first run |

### 7.3 What the script reads from KiCad

- **Components list** from the schematic symbol fields: `MPN` (or `Manufacturer_Part_Number`),
  `Manufacturer`, `Value`, `Description`, `Datasheet`, the footprint (shown as the package),
  *Do not populate* (greyed "do not fit"), *Exclude from BOM/board* (left out). Same part number
  (or same value + package) → one row. The kind comes from the reference prefix
  (`PART_KINDS` in `make_board.py`; colours in `board.css`). Tip: fill `MPN` with KiCad's
  *Tools → Edit Symbol Fields*.
- **Stackup** from *Board Setup → Board Stackup → Physical Stackup* (layers, thickness,
  material, εr, copper finish). If it's missing: open that window, press OK, save, push.
- **Schematic / PCB tabs** load the `.kicad_sch` / `.kicad_pcb` from GitHub, so the hardware repo
  must be **public**.
- **Pictures**: see section 8.

Output, all overwritten on each run (don't edit by hand):
`_data/boards/<board>.yml` and `assets/boards/<board>/` (`top.webp`, `bottom.webp`, `model.glb`,
`components.csv`, block diagrams).

---

## 8. How the Blender renders work

`make_board.py` asks `kicad-cli` to export the board with all its 3D models as a GLB, then runs
Blender in the background:

```bash
blender -b --factory-startup --python tools/board/blender_render.py -- \
    board.glb out_dir [--samples 256] [--width 2400] [--light 3.5] [--exposure EV] [--no-model]
```

(You never type this; `make-board.sh` does it.) It writes `top.png`, `bottom.png` (transparent
background, trimmed and turned into WebP by the Python script) and a Draco-compressed `model.glb`
for the 3D button.

KiCad's GLB gives every part the same flat material, so `blender_render.py` gives each material a
real finish:

**Board layers, found by their place in the stack, not their colour** (so any mask colour works):
the thick non-metal layer is **FR4**; metal layers are copper, or **ENIG** gold pads when they are
gold-coloured; the flat layer nearest the board on each side is the **solder mask** (glossy
lacquer, slightly see-through so tracks show, in the mask colour set in KiCad); the outermost is
**silkscreen** (matte ink).

**Parts, by the colour of their 3D model:**

| Model colour | Becomes |
|---|---|
| light grey (low saturation, bright) | tin / metal (leads, shields) |
| near black | black plastic |
| dark brown | ceramic (capacitor and resistor bodies) |
| yellow-orange | gold |
| anything else | plastic in its own colour |

**Displays:** any part bigger than **15 % of the board area** is treated as a display: whatever
material its top face has becomes **glass**.

**Lighting and exposure:** studio lights scaled to the board size (small and large boards look
alike); the camera frames the whole board including tall ones. Exposure is automatic: a few small
test renders, then it adjusts until the brightest parts are just below white (the terminal shows
e.g. `[board-render] exposure -1.77`). `render_exposure:` in the settings overrides it.
GPU: tries OptiX, CUDA, HIP, Metal, oneAPI, then CPU.

Parts whose 3D model is missing on this PC are left out of the picture; the terminal lists them
(`3D model not found: ...`). Keep custom models in the project folder with `${KIPRJMOD}/...` paths.

---

## 9. Theme and colours

- `assets/css/jekyll-theme-chirpy.scss` is Chirpy's stylesheet entry point. It loads Chirpy, then
  `@use 'kicad-dark'`. Add your own site-wide CSS at its end.
- `_sass/kicad-dark.scss`: **dark mode in Krishnawa's KiCad colours** (from
  `My-Colour-Scheme/Kicad/Krishnawa.json`, "schematic" part). Each line says what it colours and
  which KiCad colour it comes from. In light mode only card edges change.
- `assets/css/kicanvas.css` + `assets/js/kicanvas-chirpy.js`: viewer colours (section 6).
- `assets/css/board.css`: board page styles; colours come from the theme, plus the part-kind
  colours and stackup colours set there.
- `theme_mode:` in `_config.yml` is empty, so the site follows the reader's system light/dark
  setting and has the switch button.

---

## 10. Every tool and script

| Command | What it does |
|---|---|
| `bash tools/run.sh [-p] [-H host]` | Local preview with live reload at http://127.0.0.1:4000. `-p` production mode, `-H 0.0.0.0` to reach it from other devices. Adds `--force_polling` inside Docker |
| `bash tools/test.sh [-c config.yml]` | Deletes `_site`, builds in production mode, runs `htmlproofer` (internal links only). Same check as CI: if this passes, the deploy will |
| `tools/board/make-board.sh <board> [--serve] [--offline]` | Refreshes one board page (runs `make_board.py`), then builds the site, or with `--serve` opens the preview. No board name: lists the boards |
| `tools/board/make-board.sh --all [--serve]` | Same for every `tools/board/boards/*.yml` (files starting with `_` are skipped) |
| `python3 tools/board/make_board.py <board> [--offline]` | The worker: fetches the hardware repo branch, reads schematics (BOM), the stackup, makes renders (Blender or KiCad), copies downloads info and block diagrams, writes `_data/boards/<board>.yml` and `assets/boards/<board>/`, makes the post the first time. `--offline` skips `git fetch` |
| `tools/board/blender_render.py` | Run by `make_board.py` inside Blender: materials, lights, camera, auto exposure, 3D model export (section 8) |
| `tools/board/add-desktop-button.sh` | Run once: adds **Update board pages** to the app menu and Desktop (runs `make-board.sh --all --serve` in a terminal and opens the browser). Remove: `rm ~/.local/share/applications/board-pages.desktop ~/Desktop/board-pages.desktop` |
| `tools/board/boards/_template.yml` | Starting point for a new board's settings |
| `bundle exec jekyll s` / `jekyll b` | Plain Jekyll serve / build if you don't want the scripts |
| `bundle info --path jekyll-theme-chirpy` | Shows where the theme's own files are |
| `bundle update` | Updates Chirpy and the other gems to the newest allowed versions |

VS Code tasks (`.vscode/tasks.json`): **Run Jekyll Server** → `tools/run.sh`,
**Build Jekyll Site** → `tools/test.sh`. The `.devcontainer/` lets VS Code open the repo in a
ready-made Jekyll Docker container (optional; it also installs shell formatting helpers).

---

## 11. Every file you might edit

| File | Edit it? |
|---|---|
| `_posts/*.md`, `_tabs/about.md` | **Yes**, your writing |
| `_config.yml` | Yes, site settings (restart the preview after) |
| `tools/board/boards/<board>.yml` | **Yes**, one per board |
| Board posts `_posts/…-Board.md` | **Yes**, made once, then yours |
| `_data/boards/*.yml`, `assets/boards/*` | **No**, rewritten by `make_board.py` |
| `_sass/kicad-dark.scss` | To change dark mode colours |
| `assets/js/kicanvas-chirpy.js`, `assets/css/kicanvas.css` | To change viewer colours/look |
| `_includes/board.html`, `assets/css/board.css`, `assets/js/board.js` | To change the board page design |
| `tools/board/make_board.py` | To add part kinds (`PART_KINDS`) or change what is read |
| `tools/board/blender_render.py` | To change the render look |
| `.github/workflows/pages-deploy.yml` | Leave it alone |
| `assets/js/kicanvas.js` | No, it is KiCanvas' own build |

---

## 12. Troubleshooting

| Problem | Fix |
|---|---|
| Live site shows **404** or no styles after a push | Pages Source is on "Deploy from a branch". Set it to **GitHub Actions** and re-run **Build and Deploy** (section 5) |
| Deploy failed at **Test site** | `htmlproofer` found a broken internal link or missing image. Run `bash tools/test.sh` locally, it prints the file and link |
| `bundle: command not found` / gem permission errors | Ruby/Bundler not set up, or `GEM_HOME` not in `~/.bashrc` (section 2.2) |
| `bundle install` fails building a gem | `sudo apt install build-essential zlib1g-dev` and try again |
| New post not on the site | Date in the future, or filename not `YYYY-MM-DD-title.md` |
| Changes to `_config.yml` don't show | Restart `tools/run.sh` |
| Page didn't change in the browser | Ctrl+Shift+R (the site is a PWA and caches) |
| KiCanvas says "couldn't be loaded" | The hardware repo is private, the file isn't pushed, or the path is wrong |
| `'…' is not on GitHub` (make-board) | File not pushed, or wrong path in the settings |
| `Could not reach GitHub` (make-board) | No internet; it uses the last fetched copy. `--offline` skips the fetch |
| `No stackup in the .kicad_pcb` | KiCad → Board Setup → Physical Stackup → OK, save, push |
| `kicad-cli not found` / `Blender not found` | Install them (section 2.4) or use `renders: kicad` / your own PNGs |
| A part missing in the render or 3D view | Its 3D model isn't on this PC (section 8) |
| Render too dark / bright | `render_exposure: 0.5` or `-0.5` in the board settings |
| Blender very slow | No GPU in use: lower `render_samples` to 128 |
| Board picture cut off | Fixed 2026-12-18; run `make-board.sh` again for that board |

More board-specific cases: [`docs/board-pages.md` §8](docs/board-pages.md#8-when-something-goes-wrong).

---

## 13. History

| When | What |
|---|---|
| 2023-05 | Blog started from the Chirpy Starter (Chirpy gem, GitHub Actions deploy). First post: BEEIRON |
| 2023 – 2026 | Posts: component selection, review, volt meter, SMath Studio, phone mirror-lens mod, BEEWATCH MK2 parts 1 and 2, the RYS8830 GPS module, EMC testing in a GTEM cell, thermal calculation |
| 2026 | KiCanvas viewer added (`_includes/kicanvas.html`, `kicanvas.css`, `kicanvas-chirpy.js`, local `kicanvas.js`); BEEWATCH MK2 Part 2 shows every schematic sheet with it |
| 2026 | Dark mode in the KiCad colour theme (`_sass/kicad-dark.scss`), KiCanvas colours matched in light and dark; colours refined |
| 2026-12-17 | Board page system (`tools/board/`, `board.html`, `board.css`, `board.js`, `docs/board-pages.md`) and the **BEEWATCH MK2 board page**: Blender renders with automatic materials and exposure, 3D model, KiCanvas schematic with scrollable sheet tabs, PCB view following light/dark, 3D exploded stackup, enhanced BOM |
| 2026-12-18 | **DRL Control** board page; tall boards framed fully in renders |
| 2026-12-18 | 404 outage from a "Deploy from a branch" Pages build racing the Actions build. Fixed by setting Pages Source to **GitHub Actions** (section 5). This README rewritten as the full rebuild guide |
| 2026-12-22 | Clickable block diagrams (`_data/diagrams/`, `block-diagram.html`, `docs/block-diagrams.md`) |
| 2026-12-23 | Animated I2C and SPI posts, made with the new bus animations (`bus-animation.html`, `docs/bus-animations.md`) |

Theme: [Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy) by Cotes Chung, MIT licence
(see `LICENSE`). Viewer: [KiCanvas](https://kicanvas.org/).
