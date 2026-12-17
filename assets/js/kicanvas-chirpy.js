/*
 * Glue between Chirpy and KiCanvas (https://urldefense.com/v3/__https://kicanvas.org__;!!HKOSU0g!COf7ehkCCWrN-5WRpDNmOHGFSLL7nYxWIx7yJI9EbMQqFC2vSlusSGNhUtLsCJDigC1N0PG-fJD71nkyWfMRSVn9Mg5bEijKwgw$  ).
 *
 * 1. Picks the KiCanvas drawing palette to match the site:
 *    light mode -> "kicad" (KiCad's own light schematic colours)
 *    dark mode  -> "witchhazel" (KiCanvas' dark palette)
 *    KiCanvas keeps this choice in localStorage under "kc:prefs:theme" and
 *    reads it once when its script starts, so this file must load first.
 *    In dark mode the drawing uses Krishnawa's own KiCad colour theme
 *    (DARK_COLORS below, copied from My-Colour-Scheme/Kicad/Krishnawa.json).
 *    In light mode it uses LIGHT_COLORS, a matching light set for the blog.
 * 2. Adds a light/dark button to every viewer. It follows the site's
 *    light/dark mode until the reader presses it.
 * 3. Shows "Loading…" or an error message until the drawing is ready.
 */
(function () {
  'use strict';

  var PALETTE = { light: 'kicad', dark: 'witchhazel' };
  var PREF_KEY = 'kc:prefs:theme';
  var override = null; /* 'light' | 'dark' once the reader presses the button */

  /* Schematic colours for dark mode, from Krishnawa.json ("schematic" part).
     KiCanvas only draws the parts listed here; the rest of that file
     (cursor, pin_name, pin_number, shadow, ...) has nothing to colour in it. */
  var DARK_COLORS = {
    background: 'rgb(29, 36, 39)', /* drawing background */
    wire: 'rgb(174, 213, 255)', /* wires */
    bus: 'rgb(114, 143, 255)', /* buses */
    junction: 'rgb(0, 150, 0)', /* junction dots */
    component_outline: 'rgb(115, 160, 255)', /* symbol outlines */
    component_body: 'rgb(19, 27, 47)', /* symbol fill */
    pin: 'rgb(142, 174, 255)', /* pins, pin names and pin numbers */
    reference: 'rgb(0, 255, 255)', /* reference text (R1, C5, U2) */
    value: 'rgb(0, 255, 255)', /* value text (10k, 100nF) */
    fields: 'rgb(132, 0, 132)', /* other symbol text (footprint etc.) */
    label_local: 'rgb(252, 252, 252)', /* local net labels */
    label_global: 'rgb(74, 132, 91)', /* global labels */
    label_hier: 'rgb(114, 86, 0)', /* hierarchical labels */
    no_connect: 'rgb(238, 225, 122)', /* no-connect crosses */
    note: 'rgb(194, 188, 188)', /* notes and drawn text */
    sheet: 'rgb(132, 0, 0)', /* sheet borders */
    sheet_background: 'rgba(255, 255, 255, 0.000)', /* sheet fill (transparent) */
    sheet_name: 'rgb(0, 255, 255)', /* sheet names */
    sheet_filename: 'rgb(114, 86, 0)', /* sheet file names */
    sheet_fields: 'rgb(132, 0, 132)', /* other sheet text */
    erc_error: 'rgba(230, 9, 13, 0.800)', /* ERC error marks */
    grid: 'rgb(56, 51, 255)', /* grid */
    grid_axes: 'rgb(0, 0, 132)', /* grid axes */
    worksheet: 'rgb(8, 114, 132)', /* page border and title block */
    netclass_flag: 'rgb(252, 252, 252)', /* net class flags */
    rule_area: 'rgb(115, 160, 255)' /* rule areas */
  };

  /* Schematic colours for light mode: a light partner to DARK_COLORS that
     matches the blog's white pages (blue wires like the blog's links, dark
     text, same colour families as the dark set).
     To change one: edit the three numbers in rgb(red, green, blue), each
     0 to 255, keep the quotes and the comma, then upload this file again. */
  var LIGHT_COLORS = {
    background: 'rgb(247, 249, 251)', /* drawing background */
    wire: 'rgb(0, 86, 178)', /* wires */
    bus: 'rgb(48, 63, 159)', /* buses */
    junction: 'rgb(0, 128, 0)', /* junction dots */
    component_outline: 'rgb(52, 52, 60)', /* symbol outlines */
    component_body: 'rgb(232, 240, 252)', /* symbol fill */
    pin: 'rgb(70, 100, 170)', /* pins, pin names and pin numbers */
    reference: 'rgb(0, 120, 135)', /* reference text (R1, C5, U2) */
    value: 'rgb(0, 120, 135)', /* value text (10k, 100nF) */
    fields: 'rgb(132, 0, 132)', /* other symbol text (footprint etc.) */
    label_local: 'rgb(30, 30, 36)', /* local net labels */
    label_global: 'rgb(46, 110, 64)', /* global labels */
    label_hier: 'rgb(140, 95, 0)', /* hierarchical labels */
    no_connect: 'rgb(185, 100, 0)', /* no-connect crosses */
    note: 'rgb(90, 90, 100)', /* notes and drawn text */
    sheet: 'rgb(150, 20, 20)', /* sheet borders */
    sheet_background: 'rgba(255, 255, 255, 0.000)', /* sheet fill (transparent) */
    sheet_name: 'rgb(0, 120, 135)', /* sheet names */
    sheet_filename: 'rgb(140, 95, 0)', /* sheet file names */
    sheet_fields: 'rgb(132, 0, 132)', /* other sheet text */
    erc_error: 'rgba(220, 20, 30, 0.800)', /* ERC error marks */
    grid: 'rgb(190, 200, 215)', /* grid */
    grid_axes: 'rgb(0, 0, 132)', /* grid axes */
    worksheet: 'rgb(110, 125, 145)', /* page border and title block */
    netclass_flag: 'rgb(30, 30, 36)', /* net class flags */
    rule_area: 'rgb(52, 52, 60)' /* rule areas */
  };

  /* The site's light/dark mode. Chirpy 7.6 keeps it in data-bs-theme on
     <html>; older Chirpy used data-mode. */
  function siteMode() {
    var root = document.documentElement;
    var mode = root.getAttribute('data-bs-theme') || root.getAttribute('data-mode');
    if (mode === 'light' || mode === 'dark') {
      return mode;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function viewerMode() {
    return override || siteMode();
  }

  function writePref(mode) {
    try {
      window.localStorage.setItem(PREF_KEY, JSON.stringify({ val: PALETTE[mode] }));
    } catch (e) {
      /* storage blocked: KiCanvas falls back to its default palette */
    }
  }

  /* Find KiCanvas' shared Preferences object through the open shadow roots. */
  function findPrefs(root, depth) {
    if (!root || depth > 6) {
      return null;
    }
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var prefs = null;
      try {
        prefs = el.preferences;
      } catch (e) {
        prefs = null;
      }
      if (prefs && typeof prefs.load === 'function' && typeof prefs.save === 'function') {
        return prefs;
      }
      if (el.shadowRoot) {
        var found = findPrefs(el.shadowRoot, depth + 1);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  function paintFrames(mode) {
    var frames = document.querySelectorAll('.kicanvas-frame');
    for (var i = 0; i < frames.length; i++) {
      frames[i].setAttribute('data-kc-mode', mode);
      var btn = frames[i].querySelector('.kicanvas-mode');
      if (btn) {
        var next = mode === 'dark' ? 'light' : 'dark';
        btn.setAttribute('aria-label', 'Switch the schematic to ' + next + ' colours');
        btn.setAttribute('title', 'Switch to ' + next + ' colours');
        btn.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
      }
    }
  }

  /* KiCanvas' shared settings object. A spare, unattached viewer element
     hands it over; the search through the page is a fallback. */
  var spareViewer = null;
  function getPrefs() {
    try {
      if (!spareViewer && window.customElements.get('kc-schematic-viewer')) {
        spareViewer = document.createElement('kc-schematic-viewer');
      }
      var prefs = spareViewer && spareViewer.preferences;
      if (prefs && typeof prefs.load === 'function' && typeof prefs.save === 'function') {
        return prefs;
      }
    } catch (e) {
      /* fall through to the search */
    }
    var embeds = document.querySelectorAll('kicanvas-embed');
    for (var i = 0; i < embeds.length; i++) {
      var found = findPrefs(embeds[i].shadowRoot, 0);
      if (found) {
        return found;
      }
    }
    return null;
  }

  /* A KiCanvas palette with its schematic colours replaced by ours. */
  function customTheme(base, colors, name) {
    var Color = base.schematic.background.constructor;
    if (!Color || typeof Color.from_css !== 'function') {
      return base;
    }
    var schematic = {};
    var key;
    for (key in base.schematic) {
      schematic[key] = base.schematic[key];
    }
    for (key in colors) {
      schematic[key] = Color.from_css(colors[key]);
    }
    var theme = {};
    for (key in base) {
      theme[key] = base[key];
    }
    theme.name = name;
    theme.friendly_name = name;
    theme.schematic = schematic;
    return theme;
  }

  /* Apply a mode now, to the frames and to drawings already on screen. */
  function apply() {
    var mode = viewerMode();
    writePref(mode);
    paintFrames(mode);

    var prefs = getPrefs();
    if (!prefs) {
      return;
    }
    /* load() re-reads localStorage, save() tells every viewer to repaint */
    prefs.load();
    try {
      if (mode === 'dark') {
        prefs.theme = customTheme(prefs.theme, DARK_COLORS, 'krishnawa-dark');
      } else {
        prefs.theme = customTheme(prefs.theme, LIGHT_COLORS, 'krishnawa-light');
      }
    } catch (e) {
      /* keep KiCanvas' own palette */
    }
    prefs.save();
  }

  /* Before KiCanvas starts: set the palette it will read. */
  writePref(viewerMode());

  /* As soon as KiCanvas is ready, and before any file has loaded, put in
     our colours. */
  if (window.customElements && window.customElements.whenDefined) {
    window.customElements.whenDefined('kc-schematic-viewer').then(apply);
  }

  /* Site light/dark switch and system changes. Chirpy 7.6 posts the message
     "theme-updated"; older Chirpy posted "theme-mode". */
  window.addEventListener('message', function (event) {
    var id = event.data && event.data.id;
    if (event.source === window && (id === 'theme-updated' || id === 'theme-mode')) {
      override = null;
      /* let Chirpy finish switching before reading the new mode */
      window.setTimeout(apply, 0);
    }
  });
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var onMedia = function () {
    var root = document.documentElement;
    /* only when the reader has not picked light or dark on the site */
    if (!root.hasAttribute('data-theme-persisted') && !root.hasAttribute('data-mode')) {
      override = null;
      window.setTimeout(apply, 0);
    }
  };
  if (media.addEventListener) {
    media.addEventListener('change', onMedia);
  } else if (media.addListener) {
    media.addListener(onMedia);
  }

  /* The viewer's own light/dark button. */
  document.addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('.kicanvas-mode') : null;
    if (!btn) {
      return;
    }
    override = viewerMode() === 'dark' ? 'light' : 'dark';
    apply();
  });

  /* Loading and error states, from the attributes KiCanvas sets. */
  function updateState(embed) {
    var frame = embed.closest('.kicanvas-frame');
    if (!frame) {
      return;
    }
    if (embed.hasAttribute('loaded')) {
      frame.setAttribute('data-state', 'ready');
    } else if (embed.hasAttribute('loading')) {
      embed.setAttribute('data-kc-started', '');
      frame.setAttribute('data-state', 'loading');
    } else if (embed.hasAttribute('data-kc-started')) {
      frame.setAttribute('data-state', 'error');
    }
  }

  new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      if (records[i].target.localName === 'kicanvas-embed') {
        updateState(records[i].target);
      }
    }
  }).observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['loading', 'loaded']
  });

  document.addEventListener('DOMContentLoaded', function () {
    paintFrames(viewerMode());
    var embeds = document.querySelectorAll('kicanvas-embed');
    for (var i = 0; i < embeds.length; i++) {
      updateState(embeds[i]);
    }
  });
})();
