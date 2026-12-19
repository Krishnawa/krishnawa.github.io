# How to use the blog tools

One page for every tool this blog has, with copy-and-paste examples and every
option. Keep it open while you write a post.

If you want the deep detail behind a tool, each section links to it:
[`README.md`](../README.md) (full rebuild guide),
[`docs/board-pages.md`](board-pages.md) (board pages, line by line) and
[`docs/code-blocks.md`](code-blocks.md) (code blocks).

---

## Contents

1. [Quick menu: "I want to…"](#1-quick-menu-i-want-to)
2. [Write a post](#2-write-a-post)
3. [Code blocks: download button, file name, file tabs](#3-code-blocks)
4. [Code straight from a GitHub folder](#4-code-straight-from-a-github-folder)
5. [KiCad schematic or PCB in a post (KiCanvas)](#5-kicad-schematic-or-pcb-in-a-post-kicanvas)
6. [Board pages (board project template)](#6-board-pages-board-project-template)
7. [Changing colours](#7-changing-colours)
8. [Commands: preview, test, publish](#8-commands-preview-test-publish)
9. [Which files to edit, which to leave alone](#9-which-files-to-edit-which-to-leave-alone)
10. [When something goes wrong](#10-when-something-goes-wrong)
11. [What the README covers](#11-what-the-readme-covers)

---

## 1. Quick menu: "I want to…"

| I want to… | Do this | Section |
|---|---|---|
| Write a new post | Make `_posts/YYYY-MM-DD-My-Title.md` with front matter | [2](#2-write-a-post) |
| Show code with a download button | Fenced block + `{: file="name.ext" }` under it | [3.1](#31-one-code-block) |
| Show several files as tabs | Wrap the blocks in `<div class="code-tabs" markdown="1">` … `</div>` | [3.2](#32-several-files-as-tabs) |
| Show code that lives in another GitHub repo | `{% include github-code.html url="…" %}` | [4](#4-code-straight-from-a-github-folder) |
| Show a live schematic or PCB | `{% include kicanvas.html src="…" %}` | [5](#5-kicad-schematic-or-pcb-in-a-post-kicanvas) |
| Make a full page for a KiCad board | Copy `_template.yml`, fill it in, run `make-board.sh` | [6](#6-board-pages-board-project-template) |
| Refresh a board page after a KiCad change | Push the hardware repo, run `tools/board/make-board.sh <board> --serve` | [6.3](#63-after-you-change-the-board-in-kicad) |
| Change dark mode colours | Edit `_sass/kicad-dark.scss` | [7.1](#71-blog-dark-mode) |
| Change schematic / PCB viewer colours | Edit `assets/js/kicanvas-chirpy.js` | [7.2](#72-schematic-and-pcb-viewer-colours) |
| See the blog on my PC | `bash tools/run.sh` → <http://127.0.0.1:4000> | [8](#8-commands-preview-test-publish) |
| Check nothing is broken before pushing | `bash tools/test.sh` | [8](#8-commands-preview-test-publish) |
| Publish | `git add -A && git commit -m "…" && git push` | [8](#8-commands-preview-test-publish) |

---

## 2. Write a post

Make a file in `_posts/` named `YYYY-MM-DD-Title-with-dashes.md`:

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
math: false        # true to write maths
mermaid: false     # true to draw mermaid diagrams
---

Text in Markdown...

![A photo](/assets/img/my-post/photo.webp){: width="700" }
_Caption in italics right under the picture_

> A tip box.
{: .prompt-tip }
```

Good to know:

- The post's address is `/posts/<title-from-file-name>/`.
- Times are India time. A post with a **future date is hidden** until that time.
- Put pictures in `assets/img/<something>/`. WebP or compressed JPG keeps the site fast.
- Note boxes: `{: .prompt-tip }`, `{: .prompt-info }`, `{: .prompt-warning }`, `{: .prompt-danger }`
  on the line right under a `>` quote.
- **Drafts:** put them in `_drafts/` (seen only with `bundle exec jekyll s --drafts`), or in
  `_posts/Dev/` with a name starting with `_`. Drafts are never published.
- "Last updated" fills in by itself from git once the post has more than one commit.
- Sidebar pages (About, Archives…) are in `_tabs/`.

---

## 3. Code blocks

Nothing to switch on: every page loads the code tools by itself
(`_includes/metadata-hook.html` loads `assets/js/code-files.js` and `assets/css/code-files.css`).
They follow the blog's light and dark mode.

### 3.1 One code block

Three backticks, the language, the code, three backticks. The line **right under** the block
gives the file name:

````markdown
```cpp
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}
```
{: file="blink.ino" }
````

What you get:

- the file name in the block's title bar
- a **copy** button (Chirpy's own) and a **download** button (ours), which saves the code as
  `blink.ino`

Without the `{: file="…" }` line the block still gets a download button. The file is then named
after the language: `code.cpp`, `code.py`, `code.sh`, and so on. If the language is not known,
it is `code.txt`.

### 3.2 Several files as tabs

Wrap the blocks in `<div class="code-tabs" markdown="1">` and `</div>`. Two rules:

1. Leave an **empty line** after `<div …>` and before `</div>`.
2. Give **every** block a `{: file="…" }` line: that name is the tab's label.

````markdown
<div class="code-tabs" markdown="1">

```cpp
#include "gps.h"
void setup() { gps.begin(115200); }
```
{: file="main.ino" }

```cpp
#pragma once
class Gps { public: void begin(uint32_t baud); };
```
{: file="gps.h" }

</div>
````

You get one box with a tab per file **under** the code. Click a tab to switch files; each file
keeps its own download button.

### 3.3 Every option for code blocks

| What | How |
|---|---|
| Language (colours) | After the first three backticks: `cpp`, `c`, `python`, `bash`, `yaml`, `json`, `javascript`, `html`, `css`, `verilog`, `vhdl`, `rust`, `go`, `matlab`, `cmake`, `toml`, `ini`, `xml`, `sql`, `lua`, `powershell`, `console`, `plaintext`… |
| File name and download name | `{: file="name.ext" }` on the line under the block |
| No line numbers | `{: .nolineno }` under the block (Chirpy). With a file name too: `{: file="x.ino" .nolineno }` |
| Several files in one box with tabs | `<div class="code-tabs" markdown="1">` … `</div>` (section 3.2) |
| Code from GitHub instead of pasting | Section 4 |
| Short code inside a sentence | One backtick each side: `` `digitalWrite()` `` |
| Show three backticks inside a block | Use four backticks around it (as in this file) |

Live examples of both kinds: `_drafts/2026-12-19-Code-Blocks-Example.md`.

---

## 4. Code straight from a GitHub folder

Instead of pasting code, point at a folder (or one file) on GitHub. Copy the link from the
browser's address bar:

```liquid
{% include github-code.html url="https://github.com/Krishnawa/Falcon-Indicator/tree/main/Code/Hayabusa_Indicator" %}
```

One file only:

```liquid
{% include github-code.html url="https://github.com/Krishnawa/Falcon-Indicator/blob/main/Code/Hayabusa_Indicator/main.ino" %}
```

Only some files, in your order:

```liquid
{% include github-code.html url="https://github.com/Krishnawa/Falcon-Indicator/tree/main/Code/Hayabusa_Indicator" files="main.ino, config.h" %}
```

| Option | Meaning |
|---|---|
| `url` | **Required.** A github.com folder link (`…/tree/<branch>/<folder>`) or file link (`…/blob/<branch>/<file>`) |
| `files` | Optional. Comma-separated file names: only these, in this order |

What you get: every file in the folder as a tab (one file → no tabs), each with a download
button, and a **See this code on GitHub** link under the box.

Good to know:

- Sub-folders and binary files (like `.hex`) are left out. Files bigger than 300 KB are skipped.
- `.ino`, `.pde`, `.h`, `.hpp` are coloured as C++.
- The code is fetched **when the blog is built**, not when someone opens the page. After you
  change the code in the other repo, rebuild the blog: GitHub → this repo → **Actions** →
  **Build and Deploy** → **Run workflow**.
- The repo must be **public**.
- If GitHub can't be reached during the build, the post shows a plain link to the folder.

Live example: `_drafts/2026-12-19-GitHub-Code-Example.md`.

---

## 5. KiCad schematic or PCB in a post (KiCanvas)

A live, zoomable KiCad file from a **public** GitHub repo:

```liquid
{% include kicanvas.html src="https://github.com/Krishnawa/BEEWATCH/blob/main/Kicad/BEEWATCH%20MK2/ESP32.kicad_sch" title="ESP32" %}
```

All sheets of a project in **one** viewer, with sheet tabs under the drawing (separate the files
with commas):

```liquid
{% include kicanvas.html src="https://github.com/Krishnawa/BEEWATCH/blob/main/Kicad/BEEWATCH%20MK2/BEEWATCH%20MK2.kicad_sch,https://github.com/Krishnawa/BEEWATCH/blob/main/Kicad/BEEWATCH%20MK2/ESP32.kicad_sch" title="BEEWATCH MK2 schematic" height="70vh" %}
```

A PCB:

```liquid
{% include kicanvas.html src="https://github.com/Krishnawa/BEEWATCH/blob/main/Kicad/BEEWATCH%20MK2/BEEWATCH%20MK2.kicad_pcb" title="PCB" %}
```

| Option | Meaning |
|---|---|
| `src` | **Required.** GitHub "blob" link, any https link, or a site path like `/assets/kicad/x.kicad_sch`. Several files separated by commas → one viewer with sheet tabs |
| `title` | Text in the bar above the viewer (default: the file name) |
| `height` | `600` (pixels, default) or e.g. `70vh` (70 % of the screen) |
| `controls` | `none` (still picture), `basic` (default: pan, zoom, download, full screen), `full` (with side panels) |
| `controlslist` | Passed to KiCanvas, e.g. `controlslist="nodownload"` |
| `link` | `link=false` hides the "View source" link |

Good to know:

- Works for `.kicad_sch` and `.kicad_pcb`.
- Colours follow the blog's light/dark switch at once. The ◐ button on a viewer flips only that viewer.
- Spaces in GitHub links are `%20`. Avoid commas in sheet file names (`&` is fine).
- "This file couldn't be loaded." means the repo is private, the file isn't pushed, or the path is wrong.

---

## 6. Board pages (board project template)

A board page is a post that shows one KiCad board with: photo-like Blender renders
(**Top / Bottom / 3D**), **See on GitHub** and download buttons, and tabs for **Block diagram**,
**Schematic**, **PCB**, **Stackup** and **Components list** (BOM with filters, search and CSV
download). You write one small settings file; a script reads everything else from KiCad.

Boards today:

| Board | Settings file | Post |
|---|---|---|
| BEEWATCH MK2 | `tools/board/boards/BEEWATCH-MK-Part-2.yml` | `_posts/2026-12-17-BEEWATCH-MK2-Part-2.md` |
| DRL Control | `tools/board/boards/DRL-Control.yml` | `_posts/2026-12-17-DRL-Control-Board.md` |

### 6.1 Make a page for a new board

1. Copy the template. The new file name (without `.yml`) is the board's short name:

   ```bash
   cd ~/git/krishnawa.github.io
   cp tools/board/boards/_template.yml tools/board/boards/my-board.yml
   ```

2. Fill it in (every line is in 6.2).
3. Make sure the hardware repo is **public**, **pushed**, and cloned on this PC at `local_repo`.
4. Run:

   ```bash
   tools/board/make-board.sh my-board --serve
   ```

   The first run also **creates the post** in `_posts/` with `board: my-board` and
   `{% include board.html %}`. Later runs never touch the post, so write your own text under
   the include line.
5. Check the preview at <http://127.0.0.1:4000>, then publish (section 8).

### 6.2 The template, line by line

```yaml
title: MY BOARD                   # board name in the post title
description: >-
  One or two sentences: what the board is and what is on it.

features:                         # short facts, shown as a list
  - Main chip
  - Power
  - Connectors

repo: Krishnawa/MY-REPO           # GitHub owner/name of the hardware repo
branch: main                      # branch the page is made from
local_repo: ~/git/MY-REPO         # your clone of that repo on this PC
kicad_dir: Kicad/MY BOARD         # folder of the .kicad_pro, from the top of the repo
project: MY BOARD                 # .kicad_pro file name without .kicad_pro
revision: A                       # shown as a "rev. A" badge

renders: blender                  # blender | kicad | your own PNGs (below)
render_samples: 256               # blender quality: 128 quick, 256 good, 512 smoothest
model3d: true                     # adds the 3D button (needs renders: blender)
# render_exposure: 0.5            # leave out = automatic; 0.5 brighter, -0.5 darker
# renders: kicad                  # KiCad's own quick drawing instead of Blender
# render_quality: basic           # only for renders: kicad. basic or high (shadows)
# renders:                        # or your own pictures, paths inside kicad_dir
#   top: Render_photos/TOP.png
#   bottom: Render_photos/BOTTOM.png

downloads:                        # buttons; paths inside kicad_dir; delete what you don't have
  - label: Production files
    file: production/MY_BOARD.zip
    icon: fas fa-file-zipper      # any Font Awesome free icon name
  - label: Assembly drawing
    file: plots/MY BOARD__Assembly.pdf
    icon: fas fa-file-pdf

block_diagrams:                   # SVG/PNG, paths from the top of the repo; [] for none
  - title: Block diagram
    file: Block diagrams/MY BOARD.svg

post:                             # used only on the first run, to make the post
  date: 2027-01-01 20:00:00 +0530
  categories: [Hardware, Boards]
  tags: [kicad]
```

Paths may have spaces: write them as they are, no quotes, no `%20`.

### 6.3 After you change the board in KiCad

1. Save in KiCad, then **commit and push the hardware repo**. The page is built only from what
   is on GitHub.
2. Refresh the page:

   ```bash
   tools/board/make-board.sh my-board --serve    # one board, then preview
   tools/board/make-board.sh --all               # every board, then a test build
   ```

   Or press **Update board pages** in the app menu (set up once with
   `tools/board/add-desktop-button.sh`).
3. Publish:

   ```bash
   git add _data/boards assets/boards _posts tools/board
   git commit -m "Update my-board page"
   git push
   ```

### 6.4 Every option of `make-board.sh`

| Command | What it does |
|---|---|
| `tools/board/make-board.sh` | No name: lists the boards you have |
| `tools/board/make-board.sh <board>` | Refreshes that board, then builds the site to check it |
| `… <board> --serve` | Same, then opens the preview at http://127.0.0.1:4000 |
| `… --all` | Every `tools/board/boards/*.yml` (names starting with `_` are skipped) |
| `… --offline` | Skips fetching from GitHub; uses the last copy in your clone |
| `… -h` | Help |

### 6.5 What to do in KiCad so the page comes out right

- **Components list** comes from the schematic symbol fields: `MPN` (or
  `Manufacturer_Part_Number`), `Manufacturer`, `Value`, `Description`, `Datasheet`, footprint.
  *Do not populate* parts show greyed as "do not fit"; *Exclude from BOM/board* parts are left
  out. Fill `MPN` quickly with KiCad's *Tools → Edit Symbol Fields*.
- **Stackup** comes from *Board Setup → Board Stackup → Physical Stackup*. If the script says
  `No stackup`, open that window, press OK, save, push.
- **Pictures**: 3D models must be found on this PC. Keep custom models in the project folder with
  `${KIPRJMOD}/…` paths. Missing ones are listed in the terminal and left out of the picture.
- Any part larger than 15 % of the board is treated as a display and its top becomes glass.

### 6.6 Linking to one tab

Add `?tab=` to the post address: `block-diagram`, `schematic`, `pcb`, `stackup`, `bom`.
Example: `/posts/BEEWATCH-MK2-Part-2/?tab=stackup`.

### 6.7 Showing a board inside another post

```liquid
{% include board.html board="DRL-Control" %}
```

`board=` is the board's short name. Without it, the include uses `board:` from the post's front
matter.

### 6.8 Don't edit by hand

`_data/boards/<board>.yml` and everything in `assets/boards/<board>/` are rewritten on every run.
Change the settings file or the KiCad project instead.

---

## 7. Changing colours

### 7.1 Blog dark mode

File: `_sass/kicad-dark.scss`. Dark mode uses the colours of Krishnawa's KiCad theme
(`My-Colour-Scheme/Kicad/Krishnawa.json`). Every line says what it colours and which KiCad
colour it came from:

```scss
--main-bg: #1d2427;        /* page background [background] */
--text-color: #c2bcbc;     /* body text [note] */
--heading-color: #d1d6d6;  /* headings [aux_items] */
--link-color: #aed5ff;     /* links [wire] */
```

To change one: edit the value, keep the `;`, save. The preview updates by itself.
`rgb(r g b / 40%)` means that colour at 40 % strength. In light mode only card edges change
(end of the file). Anything not listed keeps Chirpy's own colour.

`theme_mode:` in `_config.yml` is empty, so the site follows the reader's system setting and has
the light/dark switch. Set `theme_mode: dark` or `light` to force one.

### 7.2 Schematic and PCB viewer colours

File: `assets/js/kicanvas-chirpy.js`. Four colour sets, each a list of `rgb(…)` values:

| Set | Used for |
|---|---|
| `DARK_COLORS` | Schematics in dark mode (= the KiCad theme) |
| `LIGHT_COLORS` | Schematics in light mode |
| `DARK_BOARD` | PCB in dark mode |
| `LIGHT_BOARD` | PCB in light mode (front copper red, back copper blue, gold outline) |

Edit the `rgb(...)` of the item you want. The frame around the viewer is styled in
`assets/css/kicanvas.css`.

### 7.3 Board page colours

File: `assets/css/board.css`. The part-kind colours (ICs, resistors, capacitors…) and the stackup
layer colours are set there; everything else follows the theme. To add a new kind of part, add it
to `PART_KINDS` in `tools/board/make_board.py` and give it a colour in `board.css`.

### 7.4 Code block colours

File: `assets/css/code-files.css` (download button and file tabs). The code's own syntax colours
come from Chirpy.

### 7.5 Your own CSS for the whole site

Add it at the end of `assets/css/jekyll-theme-chirpy.scss`.

---

## 8. Commands: preview, test, publish

| Command | What it does |
|---|---|
| `bash tools/run.sh` | Preview at http://127.0.0.1:4000 with live reload |
| `bash tools/run.sh -p` | Preview in production mode (like the live site) |
| `bash tools/run.sh -H 0.0.0.0` | Preview you can open from your phone on the same Wi-Fi |
| `bundle exec jekyll s --drafts` | Preview including `_drafts/` |
| `bash tools/test.sh` | Builds like the server and checks every link. If this passes, the deploy will |
| `bundle update` | Update Chirpy and the other gems |
| `bundle info --path jekyll-theme-chirpy` | Where the theme's own files are |

VS Code: **Ctrl+Shift+B** runs **Run Jekyll Server**; the **Build Jekyll Site** task runs `tools/test.sh`.

After changing `_config.yml`, stop the preview (Ctrl+C) and start it again.

**Publish:**

```bash
cd ~/git/krishnawa.github.io
git add -A
git commit -m "New post: ..."
git push
```

A push to `main` starts **Build and Deploy** on GitHub Actions (1–3 minutes):
<https://github.com/Krishnawa/krishnawa.github.io/actions>. A broken internal link or missing
image stops the deploy, so run `bash tools/test.sh` first.

> **Settings → Pages → Source must stay on "GitHub Actions".** "Deploy from a branch" caused a
> 404 outage on 2026-12-18. README section 5 has the fix.
{: .prompt-warning }

---

## 9. Which files to edit, which to leave alone

| File | Edit it? |
|---|---|
| `_posts/*.md`, `_drafts/*.md`, `_tabs/about.md` | **Yes**: your writing |
| `_config.yml` | Yes: site settings (restart the preview after) |
| `tools/board/boards/<board>.yml` | **Yes**: one per board |
| Board posts in `_posts/` | **Yes**: made once, then yours |
| `_sass/kicad-dark.scss` | To change dark mode colours |
| `assets/js/kicanvas-chirpy.js`, `assets/css/kicanvas.css` | To change viewer colours |
| `assets/css/code-files.css`, `assets/js/code-files.js` | To change code block look / behaviour |
| `_includes/board.html`, `assets/css/board.css`, `assets/js/board.js` | To change the board page design |
| `tools/board/make_board.py`, `tools/board/blender_render.py` | To change what is read from KiCad, or the render look |
| `_data/boards/*`, `assets/boards/*` | **No**: rewritten by the board script |
| `assets/js/kicanvas.js` | **No**: KiCanvas' own build |
| `.github/workflows/pages-deploy.yml` | **No**: the stock Chirpy deploy |

---

## 10. When something goes wrong

| Problem | Fix |
|---|---|
| Code block has no download button | The page didn't reload: Ctrl+Shift+R. Check the block uses three backticks and a language |
| Tabs don't appear, code shows as plain text | Missing empty line after `<div class="code-tabs" markdown="1">` or before `</div>`, or `markdown="1"` left out |
| Tab says `code.cpp` instead of the name | Missing `{: file="…" }` line right under that block |
| GitHub code shows only a link | GitHub couldn't be reached during the build, the repo is private, or the link is wrong. Re-run **Build and Deploy** |
| GitHub code is old | Rebuild the blog (Actions → Build and Deploy → Run workflow) |
| KiCanvas: "couldn't be loaded" | Repo private, file not pushed, or wrong path |
| Board page: `Board data "…" not found` | Run `tools/board/make-board.sh <board>` |
| make-board: `'…' is not on GitHub` | File not pushed, or wrong path in the settings |
| make-board: `No stackup in the .kicad_pcb` | KiCad → Board Setup → Physical Stackup → OK, save, push |
| Render too dark / bright | `render_exposure: 0.5` or `-0.5` |
| Blender very slow | `render_samples: 128` |
| New post not on the site | Date in the future, or file name not `YYYY-MM-DD-title.md` |
| Live site shows 404 / no styles | Pages Source → **GitHub Actions**, then re-run Build and Deploy |
| Deploy failed at "Test site" | Run `bash tools/test.sh`; it prints the broken link |
| Browser shows the old page | Ctrl+Shift+R (the site caches) |

More: README section 12 and `docs/board-pages.md` section 8.

---

## 11. What the README covers

[`README.md`](../README.md) is the full rebuild guide: follow it from the top on a fresh PC and
everything comes back.

| README section | What's in it |
|---|---|
| 1. What is where | Every folder and file in the repo |
| 2. Setting up a new PC | Git, Ruby/Bundler/Jekyll (system Ruby or rbenv 3.4.8), and for board pages: KiCad, Blender, Python with PyYAML and Pillow, your hardware repos |
| 3. Previewing | `tools/run.sh` and its options, VS Code tasks |
| 4. Writing a post | Front matter, pictures, prompt boxes, drafts, comments (giscus) |
| 5. Publishing | The GitHub Actions deploy steps and the Pages setting that must stay on GitHub Actions |
| 6. KiCanvas | The viewer include and how its colours work |
| 7. Board pages | Routine, new board, settings, what is read from KiCad |
| 8. Blender renders | How materials, lights, displays and exposure are chosen |
| 9. Theme and colours | Where each colour lives |
| 10. Every tool and script | All commands in one table |
| 11. Every file you might edit | Edit / don't edit list |
| 12. Troubleshooting | Common problems and fixes |
| 13. History | What was built and when |
