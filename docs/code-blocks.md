# Code blocks with download buttons and file tabs

Show code from real files in a post. Each block has the file name, a
**download** button and Chirpy's copy button in its header. Point it at a
folder with several files and a row of **file tabs** appears under the code,
one tab per file (like KiCad's sheet tabs on the board pages).

## 1. Put the files in `assets/code/`

Make one folder per project or example:

```
assets/code/
└── example-gps/
    ├── example-gps.ino
    ├── gps.cpp
    └── gps.h
```

Jekyll copies these to the site, so the download buttons point at the real
files. The language for the colours comes from the file extension
(`.ino` and `.h` are shown as C++).

## 2. Add one line to the post

In any post under `_posts/`, where the code should appear:

```liquid
{% include code.html folder="assets/code/example-gps" %}
```

More ways to use it:

```liquid
<!-- a heading above the block -->
{% include code.html folder="assets/code/example-gps" title="GPS test firmware" %}

<!-- only some files, in this order -->
{% include code.html folder="assets/code/example-gps" files="gps.h, gps.cpp" %}

<!-- one file: no tabs -->
{% include code.html file="assets/code/example-gps/gps.h" %}

<!-- a "Download all" button, if you also put a zip of the folder in assets/code/ -->
{% include code.html folder="assets/code/example-gps" zip="assets/code/example-gps.zip" %}
```

| Option   | What it does |
|----------|--------------|
| `folder` | Every file in the folder, one tab each, sorted by name |
| `files`  | With `folder`: only these files, in this order, comma separated |
| `file`   | One file, no tabs |
| `title`  | Text shown above the block |
| `zip`    | A `.zip` to link from a **Download all** button |

`_drafts/2026-12-19-Code-Blocks-Example.md` shows all of these. See it with
`bundle exec jekyll serve --drafts`.

## Where things live

| File | What it does |
|------|--------------|
| `_includes/code.html` | The markup: blocks and tabs |
| `_plugins/code-files.rb` | Reads the files and picks the language |
| `assets/js/code-files.js` | Adds the download buttons and switches tabs |
| `assets/css/code-files.css` | Looks; follows the blog's light and dark mode |

The plugin runs because the site is built by GitHub Actions
(`.github/workflows/pages-deploy.yml`), not by GitHub's built-in Pages build.
