/*
 * Glue between Chirpy and KiCanvas (https://kicanvas.org ).
 *
 * 1. Picks the KiCanvas drawing palette to match the site:
 *    light mode -> "kicad" (KiCad's own light schematic colours)
 *    dark mode  -> "witchhazel" (KiCanvas' dark palette)
 *    KiCanvas keeps this choice in localStorage under "kc:prefs:theme" and
 *    reads it once when its script starts, so this file must load first.
 *    In dark mode the drawing uses Krishnawa's own KiCad colour theme
 *    (DARK_COLORS below, copied from My-Colour-Scheme/Kicad/Krishnawa.json).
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
    background: 'rgb(29, 36, 39)',
    wire: 'rgb(174, 213, 255)',
    bus: 'rgb(114, 143, 255)',
    junction: 'rgb(0, 150, 0)',
    component_outline: 'rgb(115, 160, 255)',
    component_body: 'rgb(19, 27, 47)',
    pin: 'rgb(142, 174, 255)',
    reference: 'rgb(0, 255, 255)',
    value: 'rgb(0, 255, 255)',
    fields: 'rgb(132, 0, 132)',
    label_local: 'rgb(252, 252, 252)',
    label_global: 'rgb(74, 132, 91)',
    label_hier: 'rgb(114, 86, 0)',
    no_connect: 'rgb(238, 225, 122)',
    note: 'rgb(194, 188, 188)',
    sheet: 'rgb(132, 0, 0)',
    sheet_background: 'rgba(255, 255, 255, 0.000)',
    sheet_name: 'rgb(0, 255, 255)',
    sheet_filename: 'rgb(114, 86, 0)',
    sheet_fields: 'rgb(132, 0, 132)',
    erc_error: 'rgba(230, 9, 13, 0.800)',
    grid: 'rgb(56, 51, 255)',
    grid_axes: 'rgb(0, 0, 132)',
    worksheet: 'rgb(8, 114, 132)',
    netclass_flag: 'rgb(252, 252, 252)', /* not in KiCad's file: uses your local label colour */
    rule_area: 'rgb(115, 160, 255)' /* not in KiCad's file: uses your component outline colour */
  };

  function siteMode() {
    var mode = document.documentElement.getAttribute('data-mode');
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

  /* KiCanvas' dark palette with the schematic colours replaced by DARK_COLORS. */
  function darkTheme(base) {
    var Color = base.schematic.background.constructor;
    if (!Color || typeof Color.from_css !== 'function') {
      return base;
    }
    var schematic = {};
    var key;
    for (key in base.schematic) {
      schematic[key] = base.schematic[key];
    }
    for (key in DARK_COLORS) {
      schematic[key] = Color.from_css(DARK_COLORS[key]);
    }
    var theme = {};
    for (key in base) {
      theme[key] = base[key];
    }
    theme.name = 'krishnawa';
    theme.friendly_name = 'Krishnawa';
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
    if (mode === 'dark') {
      try {
        prefs.theme = darkTheme(prefs.theme);
      } catch (e) {
        /* keep KiCanvas' own dark palette */
      }
    }
    prefs.save();
  }

  /* Before KiCanvas starts: set the palette it will read. */
  writePref(viewerMode());

  /* As soon as KiCanvas is ready, and before any file has loaded, put in
     the dark colours. */
  if (window.customElements && window.customElements.whenDefined) {
    window.customElements.whenDefined('kc-schematic-viewer').then(apply);
  }

  /* Site light/dark switch (Chirpy posts this message) and system changes. */
  window.addEventListener('message', function (event) {
    if (event.source === window && event.data && event.data.id === 'theme-mode') {
      override = null;
      apply();
    }
  });
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var onMedia = function () {
    if (!document.documentElement.hasAttribute('data-mode')) {
      override = null;
      apply();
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
