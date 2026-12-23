# How to use the blog tools

One page for every tool this blog has, with copy-and-paste examples and every
option. Keep it open while you write a post.

If you want the deep detail behind a tool, each section links to it:
[`README.md`](../README.md) (full rebuild guide),
[`docs/board-pages.md`](board-pages.md) (board pages, line by line),
[`docs/code-blocks.md`](code-blocks.md) (code blocks) and
[`docs/block-diagrams.md`](block-diagrams.md) (clickable block diagrams).

---

## Contents

1. [Quick menu: "I want to…"](#1-quick-menu-i-want-to)
2. [What each folder is for](#2-what-each-folder-is-for)
3. [Write a post](#3-write-a-post)
4. [Code blocks: download button, file name, file tabs](#4-code-blocks)
5. [Code straight from a GitHub folder](#5-code-straight-from-a-github-folder)
6. [KiCad schematic or PCB in a post (KiCanvas)](#6-kicad-schematic-or-pcb-in-a-post-kicanvas)
7. [Board pages (board project template)](#7-board-pages-board-project-template)
8. [Changing colours](#8-changing-colours)
9. [Commands: preview, test, publish](#9-commands-preview-test-publish)
10. [Which files to edit, which to leave alone](#10-which-files-to-edit-which-to-leave-alone)
11. [When something goes wrong](#11-when-something-goes-wrong)
12. [What the README covers](#12-what-the-readme-covers)
13. [Read aloud: listen to a post](#13-read-aloud-listen-to-a-post)
14. [Clickable block diagrams](#14-clickable-block-diagrams)
15. [Bus animations (I2C, SPI)](#15-bus-animations-i2c-spi)

---

## 1. Quick menu: "I want to…"

| I want to… | Do this | Section |
|---|---|---|
| Know what a folder is for | See the folder table | [2](#2-what-each-folder-is-for) |
| Write a new post | Make `_posts/YYYY-MM-DD-My-Title.md` with front matter | [3](#3-write-a-post) |
| Show code with a download button | Fenced block + `{: file="name.ext" }` under it | [4.1](#41-one-code-block) |
| Show several files as tabs | Wrap the blocks in `<div class="code-tabs" markdown="1">` … `</div>` | [4.2](#42-several-files-as-tabs) |
| Show code that lives in another GitHub repo | `{% include github-code.html url="…" %}` | [5](#5-code-straight-from-a-github-folder) |
| Show a live schematic or PCB | `{% include kicanvas.html src="…" %}` | [6](#6-kicad-schematic-or-pcb-in-a-post-kicanvas) |
| Show a clickable block diagram | Copy a file in `_data/diagrams/`, then `{% include block-diagram.html name="…" %}` | [14](#14-clickable-block-diagrams) |
| Show an animated I2C or SPI transfer | `{% include bus-animation.html name="i2c-ping" %}` | [15](#15-bus-animations-i2c-spi) |
| Make a full page for a KiCad board | Copy `_template.yml`, fill it in, run `make-board.sh` | [7](#7-board-pages-board-project-template) |
| Refresh a board page after a KiCad change | Push the hardware repo, run `tools/board/make-board.sh <board> --serve` | [7.3](#73-after-you-change-the-board-in-kicad) |
| Change dark mode colours | Edit `_sass/kicad-dark.scss` | [8.1](#81-blog-dark-mode) |
| Change schematic / PCB viewer colours | Edit `assets/js/kicanvas-chirpy.js` | [8.2](#82-schematic-and-pcb-viewer-colours) |
| See the blog on my PC | `bash tools/run.sh` → <http://127.0.0.1:4000> | [9](#9-commands-preview-test-publish) |
| Check nothing is broken before pushing | `bash tools/test.sh` | [9](#9-commands-preview-test-publish) |
| Publish | `git add -A && git commit -m "…" && git push` | [9](#9-commands-preview-test-publish) |
| Let readers listen to a post | Nothing: every post has the player. Turn it off with `read_aloud: false` | [13](#13-read-aloud-listen-to-a-post) |
| Stop part of a post being read aloud | Wrap it in `<div class="tts-skip" markdown="1">` … `</div>` | [13.2](#132-what-is-read-and-what-is-skipped) |

---

## 2. What each folder is for

The blog is built by [Jekyll](https://jekyllrb.com/) with the
[Chirpy](https://github.com/cotes2020/jekyll-theme-chirpy) theme. Chirpy is installed as a Ruby
gem, so its own layouts are **not** in this repo: only the folders below are ours. Folders whose
name starts with `_` are special to Jekyll; they are read during the build and are not copied to
the site as they are.

### Folders

| Folder | What it is for | Do you touch it? |
|---|---|---|
| `_posts/` | Your published blog posts, one Markdown file each (`YYYY-MM-DD-Title.md`). `_posts/Dev/` holds old drafts whose names start with `_`, so Jekyll skips them | **Yes**, every post |
| `_drafts/` | Posts not ready yet. Never published; seen only with `bundle exec jekyll s --drafts`. Also holds the example posts for code blocks and GitHub code | Yes |
| `_tabs/` | The sidebar pages: `about.md` (About), `archives.md`, `categories.md`, `tags.md` | `about.md` only |
| `_data/` | Data files the pages read. `contact.yml` = sidebar contact icons, `share.yml` = share buttons under posts, `boards/` = board page data written by the board script, `diagrams/` = one file per clickable block diagram | `contact.yml`, `share.yml`, `diagrams/` yes; `boards/` **no** |
| `_includes/` | Reusable blocks you put in a post with `{% include … %}`: `board.html` (board page), `kicanvas.html` (schematic/PCB viewer), `github-code.html` (code from GitHub), `block-diagram.html` (clickable block diagram). `metadata-hook.html` adds the code block tools to every page and the read-aloud player to every post | Only to change how a tool looks |
| `_plugins/` | Ruby code that runs during the build: `github-code.rb` fetches code from GitHub, `posts-lastmod-hook.rb` sets "last updated" from git | Rarely |
| `_sass/` | Stylesheet parts. `kicad-dark.scss` = the dark mode colours | To change colours |
| `assets/` | Everything the browser downloads as it is (see below) | Yes, mostly `img/` |
| `assets/img/` | Post pictures (one sub-folder per post, e.g. `BEEIRON/`, `EMI_EMC/`), the avatar `bw_dp.png`, `favicons/` | **Yes**, add your pictures |
| `assets/css/` | Styles: `jekyll-theme-chirpy.scss` (site entry, loads dark mode), `board.css`, `kicanvas.css`, `code-files.css` | To change the look |
| `assets/js/` | Scripts: `board.js` (board page tabs, 3D, BOM), `kicanvas.js` (the viewer itself, don't edit), `kicanvas-chirpy.js` (viewer colours, sheet tabs), `code-files.js` (download buttons, file tabs), `read-aloud.js` (the listen player on posts), `block-diagram.js` and `block-diagram-layout.js` (clickable block diagrams) | To change behaviour or viewer colours |
| `assets/boards/` | One folder per board: renders `top.webp`/`bottom.webp`, `model.glb`, block diagrams, `components.csv`. Written by the board script | **No** |
| `assets/lib/` | A git submodule with Chirpy's libraries, only used if `self_host` is switched on. Not needed normally | No |
| `docs/` | Guides for you: this file, `board-pages.md`, `code-blocks.md`. Not part of the website | To add notes |
| `tools/` | Scripts you run on your PC: `run.sh` (preview), `test.sh` (build + link check) | Run them |
| `tools/board/` | The board page maker: `make-board.sh` (the command), `make_board.py` (reads KiCad), `blender_render.py` (renders), `add-desktop-button.sh`, and `boards/` with one settings file per board plus `_template.yml` | **Yes**, `boards/*.yml` |
| `.github/workflows/` | `pages-deploy.yml`: the GitHub Actions job that builds and publishes the site on every push to `main` | **No** |
| `.devcontainer/` | Lets VS Code open the repo in a ready-made Jekyll Docker container. Optional | No |
| `.vscode/` | VS Code settings, recommended extensions and the tasks (Ctrl+Shift+B = preview) | No |
| `_site/`, `.jekyll-cache/` | Made by the build on your PC (not in git). Safe to delete; they come back | No |

### Files at the top

| File | What it is for |
|---|---|
| `_config.yml` | Site settings: title, description, social links, comments (giscus), time zone, light/dark mode, which folders are left out of the site. Restart the preview after changing it |
| `index.html` | The home page (the list of posts). Just points at Chirpy's layout |
| `README.md` | The full rebuild guide (section 12 summarises it) |
| `Gemfile` | The Ruby gems the blog needs: Chirpy 7.2 and html-proofer |
| `.ruby-version` | Ruby version for your PC (3.4.8). The server uses 3.3 |
| `package.json` | Left over from the theme; nothing uses it |
| `.gitmodules` | Points `assets/lib` at Chirpy's static assets repo |
| `.nojekyll` | Tells GitHub Pages not to run its own Jekyll on the raw files |
| `.editorconfig`, `.gitattributes`, `.gitignore` | Editor spacing, line endings, and which files git ignores |
| `LICENSE` | MIT licence (from Chirpy) |

---

## 3. Write a post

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

## 4. Code blocks

Nothing to switch on: every page loads the code tools by itself
(`_includes/metadata-hook.html` loads `assets/js/code-files.js` and `assets/css/code-files.css`).
They follow the blog's light and dark mode.

### 4.1 One code block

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

### 4.2 Several files as tabs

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

### 4.3 Every option for code blocks

| What | How |
|---|---|
| Language (colours) | After the first three backticks: `cpp`, `c`, `python`, `bash`, `yaml`, `json`, `javascript`, `html`, `css`, `verilog`, `vhdl`, `rust`, `go`, `matlab`, `cmake`, `toml`, `ini`, `xml`, `sql`, `lua`, `powershell`, `console`, `plaintext`… |
| File name and download name | `{: file="name.ext" }` on the line under the block |
| No line numbers | `{: .nolineno }` under the block (Chirpy). With a file name too: `{: file="x.ino" .nolineno }` |
| Several files in one box with tabs | `<div class="code-tabs" markdown="1">` … `</div>` (section 4.2) |
| Code from GitHub instead of pasting | Section 5 |
| Short code inside a sentence | One backtick each side: `` `digitalWrite()` `` |
| Show three backticks inside a block | Use four backticks around it (as in this file) |

Live examples of both kinds: `_drafts/2026-12-19-Code-Blocks-Example.md`.

---

## 5. Code straight from a GitHub folder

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

## 6. KiCad schematic or PCB in a post (KiCanvas)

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

## 7. Board pages (board project template)

A board page is a post that shows one KiCad board with: photo-like Blender renders
(**Top / Bottom / 3D**), **See on GitHub** and download buttons, and tabs for **Block diagram**,
**Schematic**, **PCB**, **Stackup** and **Components list** (BOM with filters, search and CSV
download). You write one small settings file; a script reads everything else from KiCad.

Boards today:

| Board | Settings file | Post |
|---|---|---|
| BEEWATCH MK2 | `tools/board/boards/BEEWATCH-MK-Part-2.yml` | `_posts/2026-12-17-BEEWATCH-MK2-Part-2.md` |
| DRL Control | `tools/board/boards/DRL-Control.yml` | `_posts/2026-12-17-DRL-Control-Board.md` |

### 7.1 Make a page for a new board

1. Copy the template. The new file name (without `.yml`) is the board's short name:

   ```bash
   cd ~/git/krishnawa.github.io
   cp tools/board/boards/_template.yml tools/board/boards/my-board.yml
   ```

2. Fill it in (every line is in 7.2).
3. Make sure the hardware repo is **public**, **pushed**, and cloned on this PC at `local_repo`.
4. Run:

   ```bash
   tools/board/make-board.sh my-board --serve
   ```

   The first run also **creates the post** in `_posts/` with `board: my-board` and
   `{% include board.html %}`. Later runs never touch the post, so write your own text under
   the include line. It also makes a starter block diagram, `_data/diagrams/my-board.yml`:
   fill in its boxes, lines and buttons (section 14).
5. Check the preview at <http://127.0.0.1:4000>, then publish (section 9).

### 7.2 The template, line by line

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

block_diagrams:                   # [] for none
  - title: Block diagram
    diagram: my-board             # clickable: the first run makes _data/diagrams/my-board.yml
    # file: Block diagrams/MY BOARD.svg   # or a picture (SVG/PNG) from the repo

post:                             # used only on the first run, to make the post
  date: 2027-01-01 20:00:00 +0530
  categories: [Hardware, Boards]
  tags: [kicad]
```

Paths may have spaces: write them as they are, no quotes, no `%20`.

### 7.3 After you change the board in KiCad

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

### 7.4 Every option of `make-board.sh`

| Command | What it does |
|---|---|
| `tools/board/make-board.sh` | No name: lists the boards you have |
| `tools/board/make-board.sh <board>` | Refreshes that board, then builds the site to check it |
| `… <board> --serve` | Same, then opens the preview at http://127.0.0.1:4000 |
| `… --all` | Every `tools/board/boards/*.yml` (names starting with `_` are skipped) |
| `… --offline` | Skips fetching from GitHub; uses the last copy in your clone |
| `… -h` | Help |

### 7.5 What to do in KiCad so the page comes out right

- **Components list** comes from the schematic symbol fields: `MPN` (or
  `Manufacturer_Part_Number`), `Manufacturer`, `Value`, `Description`, `Datasheet`, footprint.
  *Do not populate* parts show greyed as "do not fit"; *Exclude from BOM/board* parts are left
  out. Fill `MPN` quickly with KiCad's *Tools → Edit Symbol Fields*.
- **Stackup** comes from *Board Setup → Board Stackup → Physical Stackup*. If the script says
  `No stackup`, open that window, press OK, save, push.
- **Pictures**: 3D models must be found on this PC. Keep custom models in the project folder with
  `${KIPRJMOD}/…` paths. Missing ones are listed in the terminal and left out of the picture.
- Any part larger than 15 % of the board is treated as a display and its top becomes glass.

### 7.6 Linking to one tab

Add `?tab=` to the post address: `block-diagram`, `schematic`, `pcb`, `stackup`, `bom`.
Example: `/posts/BEEWATCH-MK2-Part-2/?tab=stackup`.

### 7.7 Showing a board inside another post

```liquid
{% include board.html board="DRL-Control" %}
```

`board=` is the board's short name. Without it, the include uses `board:` from the post's front
matter.

### 7.8 Don't edit by hand

`_data/boards/<board>.yml` and everything in `assets/boards/<board>/` are rewritten on every run.
Change the settings file or the KiCad project instead.

---

## 8. Changing colours

### 8.1 Blog dark mode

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

### 8.2 Schematic and PCB viewer colours

File: `assets/js/kicanvas-chirpy.js`. Four colour sets, each a list of `rgb(…)` values:

| Set | Used for |
|---|---|
| `DARK_COLORS` | Schematics in dark mode (= the KiCad theme) |
| `LIGHT_COLORS` | Schematics in light mode |
| `DARK_BOARD` | PCB in dark mode |
| `LIGHT_BOARD` | PCB in light mode (front copper red, back copper blue, gold outline) |

Edit the `rgb(...)` of the item you want. The frame around the viewer is styled in
`assets/css/kicanvas.css`.

### 8.3 Board page colours

File: `assets/css/board.css`. The part-kind colours (ICs, resistors, capacitors…) and the stackup
layer colours are set there; everything else follows the theme. To add a new kind of part, add it
to `PART_KINDS` in `tools/board/make_board.py` and give it a colour in `board.css`.

### 8.4 Code block colours

File: `assets/css/code-files.css` (download button and file tabs). The code's own syntax colours
come from Chirpy.

### 8.5 Your own CSS for the whole site

Add it at the end of `assets/css/jekyll-theme-chirpy.scss`.

---

## 9. Commands: preview, test, publish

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

## 10. Which files to edit, which to leave alone

| File | Edit it? |
|---|---|
| `_posts/*.md`, `_drafts/*.md`, `_tabs/about.md` | **Yes**: your writing |
| `_config.yml` | Yes: site settings (restart the preview after) |
| `tools/board/boards/<board>.yml` | **Yes**: one per board |
| Board posts in `_posts/` | **Yes**: made once, then yours |
| `_sass/kicad-dark.scss` | To change dark mode colours |
| `assets/js/kicanvas-chirpy.js`, `assets/css/kicanvas.css` | To change viewer colours |
| `assets/css/code-files.css`, `assets/js/code-files.js` | To change code block look / behaviour |
| `assets/css/read-aloud.css`, `assets/js/read-aloud.js` | To change the read-aloud player's look / what it reads |
| `_data/diagrams/*.yml` | **Yes**: one per block diagram |
| `assets/css/block-diagram.css`, `assets/js/block-diagram.js`, `assets/js/block-diagram-layout.js` | To change how block diagrams look / behave |
| `_includes/board.html`, `assets/css/board.css`, `assets/js/board.js` | To change the board page design |
| `tools/board/make_board.py`, `tools/board/blender_render.py` | To change what is read from KiCad, or the render look |
| `_data/boards/*`, `assets/boards/*` | **No**: rewritten by the board script |
| `assets/js/kicanvas.js` | **No**: KiCanvas' own build |
| `.github/workflows/pages-deploy.yml` | **No**: the stock Chirpy deploy |

---

## 11. When something goes wrong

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

## 12. What the README covers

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

---

## 13. Read aloud: listen to a post

Every post has a **Listen to this post** player under its title and description. It reads the
post out loud with a natural-sounding voice and highlights the sentence being read (and the
word, when the voice supports it). Nothing to set up and nothing to pay: it uses the voices
built into the reader's browser.

### 13.1 The player

| Control | What it does |
|---|---|
| ▶ / ⏸ | Play and pause. Play again carries on from the start of the sentence it stopped in |
| Bar | Shows how far it has read. Click anywhere on it to jump there (← and → keys move one sentence) |
| ⏮ ⏭ | Previous / next sentence |
| `1×` | Speed: 1×, 1.25×, 1.5×, 1.75×, 0.75× (remembered for next time) |
| Voice list | Every English voice on the device, best first (remembered for next time) |

The page scrolls to follow the reading, but it stops following for a few seconds while the
reader scrolls by themselves.

**Which voice you get.** The player picks the most natural voice the device has:

| Browser | Voice it picks |
|---|---|
| Edge (Windows, Mac, Android) | Microsoft "Online (Natural)" voices: the most natural, and they highlight each word |
| Chrome (desktop) | "Google US English" / "Google UK English" (sentence highlight only: Google voices don't report words) |
| Safari, iPhone, iPad, Mac | Apple voices, "Premium" or "Enhanced" ones first. Download one in *Settings → Accessibility → Spoken Content → Voices* for a better sound |
| Android Chrome | The phone's Google voice |
| Firefox | The voices of the operating system |

So the voice is different from one device to another. If a browser has no speech support at
all, the player simply doesn't appear.

### 13.2 What is read and what is skipped

Only the post's own text is read: paragraphs, headings, lists and quotes, in order.

These are **skipped**: the title, description and post info (date, author, picture), code
blocks and their file names, file tabs, code from GitHub, KiCad viewers, board pages, the EMI
simulator, block diagrams, bus animations, tables, maths, image captions, footnotes, and everything outside the post (sidebar,
table of contents, tags, share buttons, comments, footer).

To skip anything else, wrap it in `tts-skip`:

```markdown
<div class="tts-skip" markdown="1">

This paragraph is shown but never read aloud.

</div>
```
{: file="_posts/2026-12-20-My-Post.md" }

### 13.3 Turn it off for one post

Add `read_aloud: false` to the post's front matter:

```yaml
---
title: My post
read_aloud: false
---
```
{: file="_posts/2026-12-20-My-Post.md" }

### 13.4 No sound?

If the browser can't speak, the player says so in a line under its controls instead of doing
nothing. The usual causes:

| What the player says | Why, and the fix |
|---|---|
| "This browser has no text-to-speech voices" | Common on **Linux**: Chrome, Chromium and Firefox speak through *speech-dispatcher*, which often isn't installed. Run `sudo apt install speech-dispatcher espeak-ng`, then close and reopen the browser. Snap builds of Firefox/Chromium on Ubuntu may still have no voices; the `.deb` builds or Edge work |
| "The browser didn't start speaking" | A speech engine is listed but makes no sound: check the system volume and that the tab isn't muted, then press play again. On Linux, run `spd-say hello` in a terminal: if that is silent too, speech-dispatcher isn't working |
| "The browser couldn't speak (…)" | The speech engine reported an error. Reload the page; if it keeps happening, try another browser |

For the most natural voices on Linux, use **Microsoft Edge** for Linux: its "Online (Natural)"
voices come from the internet, so they need no setup (eSpeak voices sound robotic).

### 13.5 Files

| File | What it is |
|---|---|
| `_includes/metadata-hook.html` | Loads the two files below on posts only (not on the home page or tabs) |
| `assets/js/read-aloud.js` | The player. The `SKIP` list at the top says what is never read; the voice ranking is in `voiceScore()` |
| `assets/css/read-aloud.css` | How the player and the highlight look. The highlight colours are the two `::highlight(...)` rules at the end |

---

## 14. Clickable block diagrams

A block diagram with buttons above it. The reader picks a mode, and the boxes and lines it uses
light up. Clicking a box shows what it does.

**With the mouse:** draw it in [BeeBlocks](https://github.com/Krishnawa/BeeBlocks), save it in
`_data/diagrams/`, and do step 3 below. Its README has a tutorial.

**By hand:**

1. Copy the example: `cp _data/diagrams/example-sensor-logger.yml _data/diagrams/my-project.yml`
2. Change the boxes, lines and buttons in the copy.
3. Put it in a post:

   ```liquid
   {% include block-diagram.html name="my-project" %}
   ```

A red box above the diagram tells you if something in the file needs fixing.

Every setting is explained in [`docs/block-diagrams.md`](block-diagrams.md). Live example:
`_drafts/2026-12-22-Block-Diagram-Example.md`.

---

## 15. Bus animations (I2C, SPI)

An animated transfer between an MCU and a device: the wires, the bits, the waveform and the
conversation. The reader can play it or go one bit at a time.

```liquid
{% include bus-animation.html name="i2c-ping" %}
```

Use it as often as you like in one post. Every name, and how to add your own transfer or a new
protocol, is in [`docs/bus-animations.md`](bus-animations.md). Live examples:
`_posts/2026-12-23-How-I2C-Works.md` and `_posts/2026-12-23-How-SPI-Works.md`.
