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
