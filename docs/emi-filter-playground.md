# EMI filter playground

An animated explainer of an input EMI filter, used in the post
`_posts/2026-12-22-How-an-EMI-Filter-Works.md`.

```liquid
{% include emi-filter-playground.html %}
```

| File | What it does |
| --- | --- |
| `_includes/emi-filter-playground.html` | Loads the CSS and JS and places the playground |
| `assets/js/emi-filter-playground.js` | Markup, circuit model, animation, lessons and graphs |
| `assets/css/emi-filter-playground.css` | Styles, light and dark mode from Chirpy's variables |

## Change it

All in `assets/js/emi-filter-playground.js`:

| Name | What it holds |
| --- | --- |
| `O0` | Default converter: frequency, voltages, current, stray capacitance, target margin |
| `BASE`, `SETS` | Default part values and the five designs A to E |
| `PARTS`, `OPS` | Field labels, slider range and the standard values in each list |
| `LIM5`, `setLim(c)`, `LIM` | CISPR 25 Class 5 average limits, the step per class, and the limits of the class in use (`O.cls`) |
| `cmp` | Designs A–E shown (saved with the designs); off hides every `.ds` element |
| `auto()` | Auto design. It tries standard values from small to large until the margin is met at the lowest, middle and highest input voltage |
| `LESSONS`, `SWEEPS`, `GR` | Lessons, sweeps, and the graphs with their reading notes |

- Use it once per page, because it has fixed `ep-` ids.
- Designs are kept in `localStorage` under `emi-play:v2`. Reset clears them.
