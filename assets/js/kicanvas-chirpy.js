/*
 * Glue between Chirpy and KiCanvas (https://kicanvas.org).
 *
 * 1. Picks the KiCanvas drawing palette to match the site:
 *    light mode -> "kicad" (KiCad's own light schematic colours)
 *    dark mode  -> "witchhazel" (KiCanvas' dark palette)
 *    KiCanvas keeps this choice in localStorage under "kc:prefs:theme" and
 *    reads it once when its script starts, so this file must load first.
 * 2. Adds a light/dark button to every viewer. It follows the site's
 *    light/dark mode until the reader presses it.
 * 3. Shows "Loading…" or an error message until the drawing is ready.
 */
(function () {
  'use strict';

  var PALETTE = { light: 'kicad', dark: 'witchhazel' };
  var PREF_KEY = 'kc:prefs:theme';
  var override = null; /* 'light' | 'dark' once the reader presses the button */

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

  /* Apply a mode now, to the frames and to drawings already on screen. */
  function apply() {
    var mode = viewerMode();
    writePref(mode);
    paintFrames(mode);

    var embeds = document.querySelectorAll('kicanvas-embed');
    for (var i = 0; i < embeds.length; i++) {
      var prefs = findPrefs(embeds[i].shadowRoot, 0);
      if (prefs) {
        /* load() re-reads localStorage, save() tells every viewer to repaint */
        prefs.load();
        prefs.save();
        return;
      }
    }
  }

  /* Before KiCanvas starts: set the palette it will read. */
  writePref(viewerMode());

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
