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
 *    In light mode it uses LIGHT_COLORS, a matching light set for the blog.
 *    The PCB viewer gets its own pair, DARK_BOARD and LIGHT_BOARD, so it
 *    follows light/dark mode too (KiCanvas' board palettes are all dark).
 * 2. Adds a light/dark button to every viewer. It follows the site's
 *    light/dark mode until the reader presses it.
 * 3. Shows "Loading…" or an error message until the drawing is ready.
 * 4. Sheet tabs: a schematic with several sheets gets one tab per sheet
 *    under the drawing (like the sheet tabs in KiCad), instead of KiCanvas'
 *    "Project" side panel, whose button is hidden. When the tabs don't fit,
 *    arrow buttons appear and the row can be scrolled sideways.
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
    component_body: 'rgb(23, 29, 32)', /* symbol fill (#171d20; Krishnawa.json has rgb(19, 27, 47)) */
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

  /* PCB colours. KiCanvas' own board palettes are always dark, so the PCB
     viewer used to stay black in light mode. These two sets follow the site
     like the schematic colours above, with the same backgrounds.
     Copper keeps KiCad's habit (front red, back blue) so the board reads
     the same as in KiCad; everything else is tuned for its background.
     Holes in pads always take the background colour (KiCanvas does that). */
  var DARK_BOARD = {
    background: 'rgb(29, 36, 39)', /* same as the dark schematic */
    copper: {
      f: 'rgb(216, 88, 84)', /* F.Cu: warm coral red */
      b: 'rgb(84, 160, 240)', /* B.Cu: clear blue */
      in1: 'rgb(110, 205, 140)', /* inner layers, for 4+ layer boards */
      in2: 'rgb(232, 178, 82)',
      in3: 'rgb(180, 140, 235)',
      in4: 'rgb(80, 205, 210)'
    },
    f_silks: 'rgb(240, 236, 220)', /* front silkscreen: warm white ink */
    b_silks: 'rgb(196, 168, 240)', /* back silkscreen: lilac */
    f_mask: 'rgba(214, 96, 150, 0.40)', /* solder mask openings */
    b_mask: 'rgba(70, 176, 196, 0.40)',
    f_paste: 'rgba(214, 220, 228, 0.55)', /* paste */
    b_paste: 'rgba(130, 205, 235, 0.55)',
    f_fab: 'rgb(150, 142, 196)', /* fabrication drawings */
    b_fab: 'rgb(112, 126, 176)',
    f_crtyd: 'rgb(255, 128, 204)', /* courtyards */
    b_crtyd: 'rgb(86, 220, 240)',
    f_adhes: 'rgb(170, 90, 170)',
    b_adhes: 'rgb(90, 90, 190)',
    edge_cuts: 'rgb(246, 212, 92)', /* board outline: gold */
    margin: 'rgb(110, 170, 140)',
    pad_through_hole: 'rgb(230, 196, 84)', /* through-hole pad rings */
    pad_plated_hole: 'rgb(200, 170, 60)',
    non_plated_hole: 'rgb(246, 212, 92)',
    via_through: 'rgb(206, 212, 218)', /* vias: silver ring, dark hole */
    via_blind_buried: 'rgb(210, 200, 110)',
    via_micro: 'rgb(255, 160, 60)',
    via_hole: 'rgb(29, 36, 39)',
    ratsnest: 'rgba(200, 220, 230, 0.55)',
    footprint_text_invisible: 'rgb(74, 86, 92)',
    dwgs_user: 'rgb(200, 204, 208)',
    cmts_user: 'rgb(120, 172, 232)',
    eco1_user: 'rgb(130, 220, 200)',
    eco2_user: 'rgb(230, 150, 190)',
    aux_items: 'rgb(209, 214, 214)',
    anchor: 'rgb(255, 120, 220)',
    cursor: 'rgb(230, 236, 240)',
    grid: 'rgb(64, 78, 84)',
    grid_axes: 'rgb(110, 130, 140)',
    worksheet: 'rgb(8, 114, 132)', /* page border, as in the dark schematic */
    no_connect: 'rgb(255, 160, 60)'
  };

  var LIGHT_BOARD = {
    background: 'rgb(247, 249, 251)', /* same as the light schematic */
    copper: {
      f: 'rgb(206, 52, 52)', /* F.Cu: red, deep enough to read on white */
      b: 'rgb(32, 100, 206)', /* B.Cu: blue */
      in1: 'rgb(30, 140, 72)',
      in2: 'rgb(196, 124, 16)',
      in3: 'rgb(124, 72, 196)',
      in4: 'rgb(0, 140, 150)'
    },
    f_silks: 'rgb(36, 40, 48)', /* front silkscreen: ink black, like a print */
    b_silks: 'rgb(112, 70, 176)', /* back silkscreen: violet */
    f_mask: 'rgba(196, 64, 128, 0.28)',
    b_mask: 'rgba(20, 140, 164, 0.28)',
    f_paste: 'rgba(120, 128, 140, 0.45)',
    b_paste: 'rgba(40, 130, 170, 0.45)',
    f_fab: 'rgb(118, 106, 170)',
    b_fab: 'rgb(78, 98, 150)',
    f_crtyd: 'rgb(200, 50, 150)',
    b_crtyd: 'rgb(0, 140, 170)',
    f_adhes: 'rgb(150, 60, 150)',
    b_adhes: 'rgb(60, 60, 170)',
    edge_cuts: 'rgb(176, 128, 0)', /* board outline: dark gold */
    margin: 'rgb(60, 130, 100)',
    pad_through_hole: 'rgb(184, 140, 20)',
    pad_plated_hole: 'rgb(160, 124, 20)',
    non_plated_hole: 'rgb(120, 110, 90)',
    via_through: 'rgb(116, 126, 140)', /* vias: steel ring, light hole */
    via_blind_buried: 'rgb(150, 140, 40)',
    via_micro: 'rgb(200, 110, 20)',
    via_hole: 'rgb(247, 249, 251)',
    ratsnest: 'rgba(50, 60, 80, 0.55)',
    footprint_text_invisible: 'rgb(196, 202, 210)',
    dwgs_user: 'rgb(90, 96, 106)',
    cmts_user: 'rgb(40, 100, 180)',
    eco1_user: 'rgb(20, 130, 110)',
    eco2_user: 'rgb(180, 70, 120)',
    aux_items: 'rgb(52, 52, 60)',
    anchor: 'rgb(200, 40, 170)',
    cursor: 'rgb(30, 30, 36)',
    grid: 'rgb(200, 208, 218)',
    grid_axes: 'rgb(130, 140, 160)',
    worksheet: 'rgb(110, 125, 145)', /* as in the light schematic */
    no_connect: 'rgb(185, 100, 0)'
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
        btn.setAttribute('aria-label', 'Switch the drawing to ' + next + ' colours');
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

  /* Copy of a KiCanvas colour group with some colours replaced by ours.
     Nested groups (the board's "copper") are merged the same way. */
  function mergeColors(Color, base, colors) {
    var out = {};
    var key;
    for (key in base) {
      out[key] = base[key];
    }
    for (key in colors) {
      if (typeof colors[key] === 'string') {
        out[key] = Color.from_css(colors[key]);
      } else {
        out[key] = mergeColors(Color, base[key] || {}, colors[key]);
      }
    }
    return out;
  }

  /* A KiCanvas palette with its schematic and board colours replaced by ours. */
  function customTheme(base, schColors, boardColors, name) {
    var Color = base.schematic.background.constructor;
    if (!Color || typeof Color.from_css !== 'function') {
      return base;
    }
    var theme = {};
    for (var key in base) {
      theme[key] = base[key];
    }
    theme.name = name;
    theme.friendly_name = name;
    theme.schematic = mergeColors(Color, base.schematic, schColors);
    theme.board = mergeColors(Color, base.board, boardColors);
    return theme;
  }

  /* The PCB viewer draws with WebGL, and KiCanvas only tells WebGL the
     background colour once, when the viewer is made, before any colours
     are known: so it stayed black whatever the palette said. This finds
     every WebGL viewer on the page, hands it the background of the current
     palette and redraws it. Run after a palette change and after a load. */
  function findGlViewers(root, depth, out) {
    if (!root || depth > 6) {
      return out;
    }
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var v = null;
      try {
        v = nodes[i].viewer;
      } catch (e) {
        v = null;
      }
      if (v && v.renderer && v.renderer.gl && out.indexOf(v) === -1) {
        out.push(v);
      }
      if (nodes[i].shadowRoot) {
        findGlViewers(nodes[i].shadowRoot, depth + 1, out);
      }
    }
    return out;
  }

  function syncGlBackgrounds() {
    var embeds = document.querySelectorAll('kicanvas-embed');
    var viewers = [];
    for (var i = 0; i < embeds.length; i++) {
      findGlViewers(embeds[i].shadowRoot, 0, viewers);
    }
    viewers.forEach(function (v) {
      try {
        var bg = v.renderer.background_color;
        v.renderer.gl.clearColor.apply(v.renderer.gl, bg.to_array());
        v.draw();
      } catch (e) {
        /* viewer not ready yet: the next load or switch will catch it */
      }
    });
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
        prefs.theme = customTheme(prefs.theme, DARK_COLORS, DARK_BOARD, 'krishnawa-dark');
      } else {
        prefs.theme = customTheme(prefs.theme, LIGHT_COLORS, LIGHT_BOARD, 'krishnawa-light');
      }
    } catch (e) {
      /* keep KiCanvas' own palette */
    }
    prefs.save();
    syncGlBackgrounds();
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
      setupSheets(embed, 0);
      /* the board paints itself a moment after "loaded" */
      window.setTimeout(syncGlBackgrounds, 0);
      window.setTimeout(syncGlBackgrounds, 400);
    } else if (embed.hasAttribute('loading')) {
      embed.setAttribute('data-kc-started', '');
      frame.setAttribute('data-state', 'loading');
    } else if (embed.hasAttribute('data-kc-started')) {
      frame.setAttribute('data-state', 'error');
    }
  }

  /* ---------- Sheet tabs ---------- */

  /* KiCanvas' app element (schematic or board). It holds the "project":
     the list of sheets and which one is shown. */
  function findApp(root, depth) {
    if (!root || depth > 4) {
      return null;
    }
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (/^kc-(schematic|board)-app$/.test(el.localName) && el.project) {
        return el;
      }
      if (el.shadowRoot) {
        var found = findApp(el.shadowRoot, depth + 1);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  /* The text on a tab: the sheet name from the schematic. KiCanvas calls the
     top sheet "Root"; show its file name instead (the project name). */
  function sheetName(page) {
    var name = page.name && page.name !== 'Root' ? page.name : page.filename;
    try {
      name = decodeURIComponent(name);
    } catch (e) {
      /* keep it as it is */
    }
    return name.replace(/\.kicad_sch$/, '');
  }

  /* Hide the "Project" button in KiCanvas' side bar: the tabs replace it. */
  function hideProjectButton(app) {
    var bar = app.shadowRoot && app.shadowRoot.querySelector('kc-ui-activity-side-bar');
    if (!bar || !bar.shadowRoot) {
      return;
    }
    try {
      var sheet = new CSSStyleSheet();
      sheet.replaceSync('kc-ui-button[name="project"] { display: none !important; }');
      bar.shadowRoot.adoptedStyleSheets = bar.shadowRoot.adoptedStyleSheets.concat([sheet]);
    } catch (e) {
      var btn = bar.shadowRoot.querySelector('kc-ui-button[name="project"]');
      if (btn) {
        btn.style.display = 'none';
      }
    }
  }

  function setupSheets(embed, tries) {
    var frame = embed.closest('.kicanvas-frame');
    if (!frame || frame.querySelector('.kicanvas-sheets')) {
      return;
    }
    var app = findApp(embed.shadowRoot, 0);
    var pages = [];
    try {
      pages = app ? Array.from(app.project.pages()) : [];
    } catch (e) {
      pages = [];
    }
    if (!pages.length) {
      /* the viewer builds itself a moment after "loaded": try again */
      if (tries < 20) {
        window.setTimeout(function () { setupSheets(embed, tries + 1); }, 250);
      }
      return;
    }
    if (pages.length < 2 || pages[0].type !== 'schematic') {
      return; /* one sheet, or a PCB: nothing to switch */
    }
    var project = app.project;
    hideProjectButton(app);

    var nav = document.createElement('nav');
    nav.className = 'kicanvas-sheets';
    nav.setAttribute('aria-label', 'Schematic sheets');
    nav.innerHTML =
      '<button type="button" class="kicanvas-sheets-arrow" data-dir="-1" aria-label="Earlier sheets" tabindex="-1">' +
      '<i class="fas fa-chevron-left" aria-hidden="true"></i></button>' +
      '<div class="kicanvas-sheets-track" role="tablist"></div>' +
      '<button type="button" class="kicanvas-sheets-arrow" data-dir="1" aria-label="Later sheets" tabindex="-1">' +
      '<i class="fas fa-chevron-right" aria-hidden="true"></i></button>';
    var track = nav.querySelector('.kicanvas-sheets-track');
    var tabs = pages.map(function (page) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'kicanvas-sheet';
      tab.setAttribute('role', 'tab');
      tab.title = decodeURIComponent(page.filename);
      tab.innerHTML = (page.page ? '<span class="kicanvas-sheet-num"></span>' : '') +
        '<span class="kicanvas-sheet-name"></span>';
      if (page.page) {
        tab.querySelector('.kicanvas-sheet-num').textContent = page.page;
      }
      tab.querySelector('.kicanvas-sheet-name').textContent = sheetName(page);
      tab.addEventListener('click', function () {
        project.set_active_page(page);
      });
      track.appendChild(tab);
      return tab;
    });
    frame.appendChild(nav);

    /* "View source" follows the sheet on screen. */
    var link = frame.querySelector('.kicanvas-link');
    var linkBase = link ? link.href.replace(/[^/]*$/, '') : '';

    function showActive() {
      var active = project.active_page;
      for (var i = 0; i < tabs.length; i++) {
        var on = pages[i] === active ||
          (active && pages[i].project_path === active.project_path);
        tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
        tabs[i].tabIndex = on ? 0 : -1;
        if (on) {
          /* bring the tab into view without moving the page */
          var left = tabs[i].offsetLeft - track.offsetLeft;
          if (left < track.scrollLeft || left + tabs[i].offsetWidth > track.scrollLeft + track.clientWidth) {
            track.scrollTo({ left: left - 24, behavior: 'smooth' });
          }
          if (link && /\.kicad_sch$/.test(link.href)) {
            link.href = linkBase + pages[i].filename;
          }
        }
      }
    }

    /* Arrows only when the tabs don't fit; greyed out at either end. */
    var arrows = nav.querySelectorAll('.kicanvas-sheets-arrow');
    function updateArrows() {
      var overflow = track.scrollWidth > track.clientWidth + 1;
      nav.classList.toggle('is-overflow', overflow);
      arrows[0].disabled = track.scrollLeft <= 0;
      arrows[1].disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
    }
    for (var a = 0; a < arrows.length; a++) {
      arrows[a].addEventListener('click', function () {
        var dir = Number(this.getAttribute('data-dir'));
        track.scrollBy({ left: dir * track.clientWidth * 0.7, behavior: 'smooth' });
      });
    }
    track.addEventListener('scroll', updateArrows, { passive: true });
    /* a mouse wheel scrolls the row sideways */
    track.addEventListener('wheel', function (event) {
      if (nav.classList.contains('is-overflow') && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        track.scrollLeft += event.deltaY;
        event.preventDefault();
      }
    }, { passive: false });
    if (window.ResizeObserver) {
      new ResizeObserver(updateArrows).observe(track);
    }

    /* Left/Right/Home/End move between sheets, as in other tab rows. */
    track.addEventListener('keydown', function (event) {
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) {
        return;
      }
      var next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) {
        return;
      }
      next = Math.max(0, Math.min(tabs.length - 1, next));
      event.preventDefault();
      tabs[next].focus();
      tabs[next].click();
    });

    project.addEventListener('change', showActive);
    showActive();
    updateArrows();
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
