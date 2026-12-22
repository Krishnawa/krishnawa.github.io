# Clickable block diagrams

A block diagram for a post, with buttons above it. The reader picks a mode, and the boxes and
lines that mode uses light up. Clicking a box shows what it does.

There is one settings file per diagram. You can make it in two ways:

- **Draw it** in the [BeeBlocks](https://github.com/Krishnawa/BeeBlocks) app and save it in
  `_data/diagrams/`. You decide exactly where every box and line goes.
- **Write it** by hand, as explained below. The boxes size themselves and the lines find their own way.

## Make one by hand

1. Copy the example and give the copy a new name. Use small letters and dashes, no spaces:

   ```bash
   cp _data/diagrams/example-sensor-logger.yml _data/diagrams/my-project.yml
   ```

2. Open the copy and change it (each part is explained below).
3. Put this line in your post, with the file's name but without `.yml`:

   ```liquid
   {% include block-diagram.html name="my-project" %}
   ```

4. Look at it with `bash tools/run.sh`. If something in the file is wrong, a red box above the
   diagram says what to fix.

To see the example, run `bundle exec jekyll s --drafts` and open **Block diagram example**.

### On a board page

A board page has a **Block diagram** tab. New boards get one by themselves: the board template has a
`diagram:` line, and the first run of `make-board.sh` makes a small starter file in
`_data/diagrams/` for you to fill in. KiCad files don't say what the blocks are, so the diagram
can't be drawn from them. See [`board-pages.md`](board-pages.md), section 3.

## The settings file

It has four parts: the title, the boxes, the lines and the buttons. The spaces at the start of a
line matter, so keep them the same as in the example.

### Boxes

Sketch your diagram on paper first and think of it as a table. Column 1 is on the left and row 1
is at the top. Leave a column or row empty wherever you want a space.

```yaml
blocks:
  - id: mcu
    name: Microcontroller
    note: runs everything
    column: 2
    row: 3
    tall: 3
    info: Reads the sensors and sends the readings out.
```

| Line | What it is | Needed? |
|---|---|---|
| `name` | The bold text in the box | Yes |
| `column`, `row` | Where the box goes | Yes |
| `id` | A short name that the lines and paths use. Two boxes can share a `name` but not an `id` | Only if you want one. Without it, use the `name` |
| `note` | The small text under the name | No |
| `info` | The text shown when the box is clicked | No |
| `tall` | How many rows high the box is. Good for the main chip | No, usually 1 |
| `wide` | How many columns wide the box is | No, usually 1 |

### Lines

```yaml
lines:
  - connect: soil > mcu
    label: analog
```

| Write | You get |
|---|---|
| `a > b` | An arrow from a to b |
| `a <> b` | An arrow at both ends |
| `a - b` | A plain line. Keep the spaces around the dash |

`label` is optional. It is the small text beside the line.

### Buttons

Each switch is one row of buttons, and one mode in each row is always chosen. In each mode, `path`
lists the boxes the data goes through, in order. Those boxes light up, and so do the lines between
them.

```yaml
switches:
  - name: Send readings by
    start: LoRa
    modes:
      - name: LoRa
        path:
          - soil > mcu > lora > gateway
          - air > mcu
        screen:
          - LoRa 868 MHz
      - name: "Off"
```

| Line | What it is | Needed? |
|---|---|---|
| `name` | The text above the row, or on the button | Yes |
| `modes` | The buttons in this row | Yes |
| `path` | One path, or a list with one path per line. Always use `>` here | No. Without it nothing lights up, which is right for "Off" |
| `start` | The mode chosen when the page opens | No. Without it, the first one |
| `screen` | Lines of text for the little display beside the buttons | No. If no mode has it, there is no display |

For a diagram with nothing to choose, leave out `switches`.

### Files saved by BeeBlocks

These files say exactly where everything goes, so they have other lines than the ones above. You
don't write these yourself. Texts, labels and buttons you can still change by hand.

| Line | What it is |
|---|---|
| `x`, `y`, `width`, `height` | The place and size of a box, in pixels. They replace `column`, `row`, `wide` and `tall` |
| `points` | The route of a line: every corner, as `[x, y]` |
| `label_at` | Where the label of a line goes |
| `by_hand` | You bent this line yourself, so BeeBlocks keeps its shape |

A file uses one way or the other. If one box has an `x`, all boxes need `x`, `y`, `width` and `height`,
and all lines need `points`.

### When to use quotes

Put a text in `"quotes"` if it contains a colon followed by a space (`"Power: USB"`), contains a `#`,
or is only `"On"`, `"Off"`, `"Yes"` or `"No"`.

## When something goes wrong

| What you see | Fix |
|---|---|
| `Block diagram "…" not found` | The name in the post and the file name in `_data/diagrams/` are different |
| A red box above the diagram | It lists what to fix, using the names from your file |
| "passes behind" in the red box | A box is in the way of a line. Move one of them to another row or column |
| "needs a number for" or "has no route yet" | A BeeBlocks file was changed by hand and something is missing. Open it in BeeBlocks and save it again |
| The preview stops with a YAML error | The spaces at the start of a line are uneven, or a text needs quotes. The error gives the line number |
| The diagram is too wide for the post | It scrolls sideways and has a **Full screen** button (not on iPhone). Fewer columns and shorter labels make it narrower |

## How the code works

You only need this to change how the tool itself behaves.

| File | What it does |
|---|---|
| `_data/diagrams/*.yml` | One settings file per diagram |
| `_includes/block-diagram.html` | Finds the settings file and puts its contents on the page for the browser |
| `assets/js/block-diagram.js` | Reads the settings, lists mistakes, draws everything, and lights up the right parts after each click |
| `assets/js/block-diagram-layout.js` | Turns columns and rows into real positions, and picks a route for every line. For a BeeBlocks file it only finds how big the drawing is |
| `assets/css/block-diagram.css` | Colours and sizes. They all come from the blog's theme: a lit path (`--bd-on`) is the blog's link blue, in light and dark mode |

What happens when a page opens:

1. The include puts the settings on the page.
2. `block-diagram.js` turns them into three lists: boxes, lines and switches. For each mode it
   follows the paths and remembers which boxes and lines belong to it.
3. `block-diagram-layout.js` measures the text to size each column, then routes the lines. A line
   goes straight if it can. If not, it turns in the empty strip between two columns. A file from
   BeeBlocks skips this step, because its places and routes are already in the file.
4. The page is drawn once. After that, a click only changes which parts have the `bd-on` label,
   and the CSS file colours those blue.
