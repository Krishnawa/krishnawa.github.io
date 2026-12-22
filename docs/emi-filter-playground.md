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

- Start values: `BASE` in the script. Slider ranges: `ctl`. Lessons: `LS`. Sweeps: `SW`.
- Use it once per page, because it has fixed `ep-` ids.
