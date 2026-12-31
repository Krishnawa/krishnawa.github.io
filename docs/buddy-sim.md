# BeeDeskBuddy simulator

A playable version of the desk buddy, used in the post `_posts/2026-12-31-BeeDeskBuddy-Concept.md`:

```liquid
{% include buddy-sim.html %}
```

The screen is the project's own display code, compiled to WebAssembly. The PC around it is made up: the music, the
weather and the load are sample data, and "Shut down" only turns off the pretend PC.

| File | What it does |
| --- | --- |
| `_includes/buddy-sim.html` | Loads the files and places the simulator |
| `assets/js/buddy-core.js` | The display code. **Compiled, don't edit** |
| `assets/js/buddy-core.LICENSES.txt` | Licences of the font, icons and library inside it |
| `assets/js/buddy-sim.js` | Knob, buttons, sound and the pretend PC |
| `assets/css/buddy-sim.css` | Looks, light and dark mode from Chirpy's variables |

## Update it

The sources are in the BeeDeskBuddy repository, in `sim/web`. With [Emscripten](https://emscripten.org) installed, run
`sim/web/build.sh path/to/ArduinoJson/src out` there. Then copy the two `.js` files from `out` to `assets/js` and the
`.css` file to `assets/css`.

The sample songs are in `TRACKS` at the top of `buddy-sim.js`.
