# Board pages: KiCad project → blog page in one click

A board page is a blog post that shows one KiCad board the way
[Antmicro's open hardware portal](https://openhardware.antmicro.com/boards/) does:

- a photo-like board picture made with Blender, with a **Top / Bottom / 3D**
  switch. On hover the board zooms in a little and a light shine sweeps
  across it at 45°. **3D** is a model you can turn with the mouse.
- **See on GitHub** and download buttons (production files, assembly drawing)
- tabs, in this order: **Block diagram**, **Schematic**, **PCB**, **Stackup**,
  **Components list**
- the components list has summary tiles, a coloured bar showing how many
  parts of each kind there are, filter chips per kind (ICs, resistors,
  capacitors…) and a search box. The parts are grouped by kind, each line a
  small card that lifts when you point at it. It sits in its own scroll box
- the PCB tab starts with all *User* layers hidden and zoomed to the board.
  Its colours follow light and dark mode like the schematic, and change at
  once when you switch the blog's theme
- the Schematic tab has one tab per sheet under the drawing, like KiCad's
  sheet tabs (arrows appear when they don't all fit)
- the Stackup tab shows the layers as a 3D exploded stack that tilts with
  the mouse; pointing at a layer (in the drawing or the list) lifts it out
- a full-screen button, and links that open a tab directly
  (`…/posts/BEEWATCH-MK2-Board/?tab=stackup`)

You write one small settings file per board. A script reads everything else
from the KiCad files on GitHub. The page follows the blog's light and dark
colours by itself (dark mode comes from `_sass/kicad-dark.scss`).

The first board page is BEEWATCH MK2:
`tools/board/boards/beewatch-mk2.yml` → `_posts/2026-12-17-BEEWATCH-MK2-Board.md`.

---

## 1. The everyday routine

After you change a board in KiCad:

1. **Save** in KiCad, then **commit and push** the hardware repo to GitHub.
   The page only shows what is on GitHub, never unsaved or unpushed work.
2. Press **Update board pages** in the app menu (see step 2 of *One-time setup*),
   or run in a terminal:

   ```bash
   cd ~/git/krishnawa.github.io
   tools/board/make-board.sh beewatch-mk2 --serve
   ```

   The preview opens at <http://127.0.0.1:4000>. Check the page.
3. **Commit and push the blog** (see section 6). GitHub Pages publishes it.

That's all. The components list, stackup, pictures, block diagrams and
viewer links are all refreshed from the KiCad files.

---

## 2. One-time setup (already done on this PC)

You need: KiCad 8 or newer (here KiCad 10, from Flathub), Blender 4.2 or
newer (here Blender from Flathub, `org.blender.Blender`), Python 3 with
`yaml` and `PIL` (already installed), Ruby and Bundler (already used for the blog).
Blender uses the NVIDIA card (OptiX) when it can, so a picture takes about a
minute.

1. Clone each hardware repo once, e.g. `~/git/BEEWATCH`.
2. *Optional, for the one-click button:* run once

   ```bash
   tools/board/add-desktop-button.sh
   ```

   This adds **Update board pages** to the app menu and the Desktop. It
   refreshes **every** board and opens the preview. On the Desktop icon you may
   have to right-click → *Allow Launching* the first time.

---

## 3. Making a page for a new board

1. Copy the template and give it the board's short name (lower case, dashes):

   ```bash
   cp tools/board/boards/_template.yml tools/board/boards/beeiron-v2.yml
   ```

2. Fill it in (section 4 explains every line).
3. Run:

   ```bash
   tools/board/make-board.sh beeiron-v2 --serve
   ```

   The first run also **creates the post** in `_posts/`. Later runs never touch
   the post, so anything you write in it is safe. Write your own text under the
   `{% include board.html %}` line.
4. Fill in the block diagram. The first run also makes a small starter,
   `_data/diagrams/<name>.yml`, named after the `diagram:` line in your settings.
   Change its boxes, lines and buttons ([`block-diagrams.md`](block-diagrams.md)
   explains them). Later runs never touch it.

---

## 4. The settings file, line by line

| Setting | What it is |
|---|---|
| `title` | Board name, shown in the post title |
| `description` | One or two sentences, shown under the title |
| `features` | Short facts, shown as a list. Written by hand |
| `repo` | GitHub `owner/name` of the hardware repo |
| `branch` | Branch the page is made from (usually `main`) |
| `local_repo` | Your clone of that repo on this PC. The script fetches GitHub through it |
| `kicad_dir` | Folder that holds the `.kicad_pro`, from the top of the repo |
| `project` | `.kicad_pro` file name without `.kicad_pro` |
| `revision` | Shown as a badge (`rev. A`) |
| `renders` | `blender` (photo-like, recommended), `kicad` (KiCad's own quick drawing), **or** `top:` and `bottom:` PNG paths inside `kicad_dir` |
| `render_samples` | Only for `blender`. Quality: 128 is quick, 256 is good, 512 is the smoothest |
| `render_exposure` | Only for `blender`, optional. Leave it out: brightness is set by itself. Put e.g. `-0.5` (darker) or `0.5` (brighter) to force it |
| `model3d` | `true` adds the **3D** button (needs `renders: blender`). `false` to leave it out |
| `render_quality` | `basic` (clean, ~25 s) or `high` (with shadows). Only for `renders: kicad` |
| `downloads` | Buttons. `label`, `file` (path inside `kicad_dir`), `icon` (any [Font Awesome](https://fontawesome.com/search?ic=free) name) |
| `block_diagrams` | Each has a `title` and either `diagram:` (a clickable one, the name of a file in `_data/diagrams/` without `.yml`; if that file doesn't exist, the script makes a starter) or `file:` (an SVG or PNG, path from the top of the repo). `[]` for none |
| `post` | Date, categories and tags for the post the first run makes |

Paths may have spaces. Write them as they are, without quotes or `%20`.

---

## 5. What to do in KiCad so the page comes out right

### Components list
The list is built from the schematic symbols' fields:

| Field in the symbol | Shown as |
|---|---|
| `MPN` (or `Manufacturer_Part_Number`) | Part number |
| `Manufacturer` (or `Manufacturer_Name`) | small text under the part number |
| `Value` | Value |
| `Description` | small text under the value |
| `Datasheet` (a web link) | the part number becomes a link to it |
| Footprint | Package (`0402`, `SOT-23`, …). The full name is in the CSV |
| *Do not populate* tick | row greyed out, marked **do not fit** |
| *Exclude from BOM* or *Exclude from board* tick | left out |

Parts with the same part number (or the same value and package, when
there is no part number) share one row. Power symbols are skipped. The CSV
button gives the whole list for a spreadsheet.

**Kinds of part.** Each row is sorted into a kind by the letters of its
first reference: `U` → ICs & modules, `Q` → Transistors, `D`/`LED` →
Diodes & LEDs, `Y`/`X` → Crystals, `L`/`FB` → Inductors & ferrites, `C` →
Capacitors, `R` → Resistors, `J`/`P`/`CN` → Connectors, everything else
(`SW`, `BT`, `BZ`, `AE`, `DS`, `TP`…) → Other parts. Groups appear in that
order; empty kinds are left out. To add a prefix or a kind, edit `PART_KINDS`
in `tools/board/make_board.py`, give the new kind a colour in the
*Part kind colours* part of `assets/css/board.css`, and run the script again.

On the page:
- the four tiles count parts, fitted parts, lines, and lines with a part number
- the coloured bar and the chips show one kind (press again, or **All**,
  to see everything); the search box narrows it further, by any text in
  the row (reference, value, part number, package)
- on a phone the chips scroll sideways and each line stacks into a card

**Tip:** rows without a part number show "no part number". For BEEWATCH MK2 that is 24 rows,
mostly capacitors, resistors and connectors. Filling `MPN` in those symbols
makes the page (and ordering) complete. In KiCad, *Tools → Edit Symbol
Fields* lets you fill many at once.

### Stackup
Read from **Board Setup → Board Stackup → Physical Stackup**: layers, thickness,
material, εr, and the **copper finish** (e.g. ENIG). The page shows it as
summary tiles, a 3D stack (not to scale, so thin copper still shows) and a
list with thickness bars and copper weight in oz. If the page says the
stackup is missing, open that window, press OK, save and push.

### Pictures
- **Your own renders:** export from the 3D viewer (*File → Export Current View
  as PNG*) with a transparent background and put the paths under `renders:`.
- **`renders: blender`** (recommended): KiCad exports the board with its 3D
  models, then Blender gives every part a real material (gold pads, solder
  mask, silkscreen, black plastic, ceramic, glass on displays) and draws it
  in a light studio. It works for any board without changes:
  - **Brightness is set by itself.** Blender makes a few small test pictures
    and adjusts the exposure until the brightest part of the board is just
    below white. The terminal shows the value it chose
    (`[board-render] exposure -1.77`).
  - **Any mask colour works** (green, black, blue, red, white…). The script
    finds the solder mask by its place in the stackup, not by its colour, and
    keeps the colour you set in KiCad.
  - **The light is scaled to the board size**, so small and large boards look
    alike.
  - The same run also writes the 3D model (`model.glb`, about 1 MB) for the
    **3D** button.
- **`renders: kicad`:** the script asks KiCad to draw both sides. Quicker,
  less realistic.
- **Missing parts:** in both cases a part without a 3D model on this PC comes
  out missing, and the terminal lists them (`3D model not found: …`). Keep
  custom 3D models inside the project folder (and in the repo), with paths
  like `${KIPRJMOD}/3d/part.step`. If they live in a git submodule, run
  `git submodule update --init` in the hardware repo once.

The script trims the empty edges and saves small WebP files in
`assets/boards/<board>/`.

### Downloads
Any file in the repo works. Typical ones:
- **Production files:** the zip from the *Fabrication Toolkit* plugin (`production/`)
- **Assembly drawing:** the PDF from the *Board2Pdf* plugin (`plots/`)

Make them again before pushing, so they match the board.

### Schematic and PCB tabs
These use the KiCanvas viewer (`_includes/kicanvas.html`). It loads the
`.kicad_sch` and `.kicad_pcb` files straight from GitHub, so the repo must be
public. All schematic sheets go into one viewer; the tabs under the drawing
switch between them, numbered and named as in KiCad (*page numbers* and
*sheet names* from your hierarchy). "View source" opens the sheet on screen.
The sheet tabs come from `assets/js/kicanvas-chirpy.js`, so any post with a
multi-sheet `{% include kicanvas.html %}` gets them too.

**PCB colours:** KiCanvas' own board palettes are all dark, so the PCB
used to stay black. `assets/js/kicanvas-chirpy.js` now has two board
palettes, `LIGHT_BOARD` and `DARK_BOARD`, with the same backgrounds as the
schematic. Front copper is red and back copper blue, as in KiCad; silkscreen
is dark ink in light mode and warm white in dark mode; the outline is gold.
To change a colour, edit its `rgb(...)` there. The ◐ button on the viewer
still swaps light and dark for that viewer only. (KiCanvas draws the PCB with
WebGL and only sets the background once, so the same file also re-applies
the background after each load and theme switch.)

**Sheet file names:** any name works, including `&` (as in `Battery&BMS`).
Avoid commas in sheet file names: the viewer uses commas to separate files.

---

## 6. Publishing

```bash
cd ~/git/krishnawa.github.io
git status                     # see what changed
git add _data/boards assets/boards _posts tools/board
git commit -m "Update BEEWATCH MK2 board page"
git push
```

---

## 7. What each file does

| File | Job | Edit it? |
|---|---|---|
| `tools/board/boards/<board>.yml` | Your settings for one board | **Yes** |
| `tools/board/boards/_template.yml` | Starting point for new boards | Copy it |
| `tools/board/make-board.sh` | The one command: runs the script, builds the site | No |
| `tools/board/make_board.py` | Reads KiCad files, writes the data and pictures | No |
| `tools/board/blender_render.py` | Materials, lights, camera and exposure in Blender | Only to change the look |
| `tools/board/add-desktop-button.sh` | Adds the one-click button | Run once |
| `_data/boards/<board>.yml` | Everything the page shows, made by the script | No, it is overwritten |
| `assets/boards/<board>/` | Pictures, block diagrams, components CSV | No, it is overwritten |
| `_posts/…-Board.md` | The post. Made once, then yours | **Yes** |
| `_includes/board.html` | Page layout | Only to change the design |
| `assets/css/board.css` | Page styles. Colours come from the theme; part-kind colours and stackup colours are set here | Only to change the design |
| `assets/js/board.js` | Tabs, Top/Bottom/3D switch, full screen, components chips and search, PCB layers, 3D stackup | Only to change the design |
| `assets/js/kicanvas-chirpy.js` | Schematic and PCB colours (light and dark), loading message, schematic sheet tabs | Only to change the design |

---

## 8. When something goes wrong

| Message or problem | Fix |
|---|---|
| `'…' is not on GitHub` | The file isn't pushed, or the path in the settings is wrong. Check the spelling in the GitHub web page |
| `Could not reach GitHub` | No internet; it carries on with the last fetched copy. Add `--offline` to skip fetching |
| `No stackup in the .kicad_pcb` | See *Stackup* above |
| `kicad-cli not found` | Install KiCad 8+ or use PNG renders |
| `Blender not found` | `flatpak install flathub org.blender.Blender`, or use `renders: kicad` |
| A part missing in the picture or 3D view | Its 3D model isn't on this PC: see *Pictures* |
| Picture too dark or too bright | Add `render_exposure: 0.5` (brighter) or `-0.5` (darker) to the settings |
| Blender is very slow | No NVIDIA card in use: lower `render_samples` to 128 |
| Schematic/PCB tab says "couldn't be loaded" | Repo is private, or the file isn't pushed yet |
| Block diagram text looks different | SVG text uses fonts from your PC (Ubuntu Mono). In Inkscape: *Path → Object to Path* on the text before saving, or export a PNG instead |
| Components list has no chips, one "All parts" group | The data was made by an older script: run `make-board.sh` again |
| Board picture looks zoomed in or cut off | Fixed on 2026-12-18 in `blender_render.py` (boards taller than wide were cut off). Run the script again for that board |
| Page didn't change | Run the script again and refresh the browser with Ctrl+Shift+R |
