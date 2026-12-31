# BeeDuo-Link device and diagrams

The interactive parts of the post `_posts/2026-12-31-BeeDuo-Link-Concept.md`:

```liquid
{% include beeduo-link.html part="device" %}
```

| Part | What it shows |
| --- | --- |
| `device` | The device you can try. Also loads the styles and scripts |
| `screens` | Pictures of every screen |
| `diagram` | The hardware block diagram, with a mode for each port |
| `exploded` | The 3D view that comes apart |
| `decoder` | The engine speed slider |
| `system`, `software`, `packet` | Block diagrams without scripts |

The first five work together, so a post needs all of them, once each. The other three only need `device` for the styles.

| File | What it does |
| --- | --- |
| `_includes/beeduo-link.html` | The HTML of each part |
| `assets/js/beeduo-link.js` | The slider, and loads the 3D view when the reader gets near it |
| `assets/js/beeduo-link/` | The simulator from the BeeDuo-Link repository, and three.js with its licence |
| `assets/css/beeduo-link.css` | Looks, light and dark mode from Chirpy's variables |

## Update it

Copy the simulator's `.js` files over the ones in `assets/js/beeduo-link/`. Then put back the one change made for the
blog, in the `keydown` part of `main.js`. It is marked "Blog only", and keeps the arrow keys scrolling the page.
