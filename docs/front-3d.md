# Interactive 3D front (Xpulse 200 4V)

Put this line in a post to show the 3D model of the Dakar-style front:

```liquid
{% include front-3d.html %}
```

The post shows a picture with an **Open the 3D view** button. The viewer (about 1.5 MB, less when
compressed) is only downloaded when a reader presses it. It follows the blog's light and dark mode.

| File | What it does |
|------|--------------|
| `_includes/front-3d.html` | The picture, the button, and the links to the style and script |
| `assets/css/front-3d.css`, `assets/js/front-3d.js` | Looks, and opening the viewer |
| `assets/front-3d/data.json` | The 3D parts with their names, sizes and colours |
| `assets/front-3d/poster.webp` | The picture shown before the viewer opens |
| `assets/front-3d/index.html`, `app.js` | The viewer. **Written by `build.sh`, don't edit** |
| `tools/front-3d/` | The viewer's source. Edit here, then run `bash tools/front-3d/build.sh` (needs Node.js) |

The viewer is the blog version of the "Xtail 3D" phone app and uses [three.js](https://threejs.org/)
(MIT licence). A part's text is its `about` line in `data.json`; you can change that without a build.
