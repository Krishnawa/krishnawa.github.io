# Code blocks: download button and file tabs

You paste code straight into the post's `.md` file. Nothing else to set up:
`_includes/metadata-hook.html` loads the script and styles on every page.

## One code block

Paste the code between three backticks, with the language after the first
ones. The line under the block gives the file name. Every code block gets a
**download** button next to the copy button, and it downloads with this name:

````markdown
```cpp
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}
```
{: file="blink.ino" }
````

Without the `{: file="..." }` line the block still gets a download button.
The file is then named from the language, like `code.cpp` or `code.py`.

## Several files with tabs under the code

Wrap the blocks in `<div class="code-tabs" markdown="1">` and `</div>`. Leave
an empty line after the opening line and before the closing one. You get one
box, with a tab per file under the code:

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

The `{: file="..." }` names show on the tabs, so give each block one here.

`_drafts/2026-12-19-Code-Blocks-Example.md` has both kinds. See it with
`bundle exec jekyll serve --drafts`. Drafts are not published.

## Where things live

| File | What it does |
|------|--------------|
| `_includes/metadata-hook.html` | Loads the two files below on every page (a Chirpy hook) |
| `assets/js/code-files.js` | Adds the download buttons and builds the tabs |
| `assets/css/code-files.css` | Looks; follows the blog's light and dark mode |

## Code straight from a GitHub folder

Instead of pasting, put the GitHub link of a folder (or of one file) in the
post. Copy the link from the browser's address bar:

```liquid
{% include github-code.html url="https://github.com/Krishnawa/Falcon-Indicator/tree/main/Code/Hayabusa_Indicator" %}
```

Every file in that folder shows with a download button, with a tab per file
when there is more than one, and a **See this code on GitHub** link under it.
Sub-folders and binary files (like `.hex`) are left out. To show only some
files, in your order, add `files="main.ino, config.h"`.

The code is fetched from GitHub **when the blog is built**. After you change
the code in the other repository, rebuild the blog to show the new code:
GitHub → this repository → **Actions** → **Build and Deploy** → **Run workflow**.

| File | What it does |
|------|--------------|
| `_includes/github-code.html` | The markup |
| `_plugins/github-code.rb` | Fetches the files from GitHub during the build |

The deploy workflow passes `GITHUB_TOKEN` to the build so GitHub doesn't
rate-limit it. If GitHub can't be reached, the post shows a link to the
folder instead of the code.
