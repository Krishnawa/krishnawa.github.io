/*
 * KiCanvas viewer styled for Chirpy. Used by _includes/kicanvas.html.
 *
 * The frame (border, title bar) follows the site's light/dark mode through
 * Chirpy's own colour variables. The viewer inside follows the site too, until
 * the reader presses its light/dark button (data-kc-mode is then set by
 * assets/js/kicanvas-chirpy.js).
 *
 * To restyle, change the --kc-* tokens below. They feed KiCanvas' own
 * CSS variables (--bg, --button-bg, --panel-bg, ...) further down.
 */

/* ---------- Tokens: light (default) ---------- */
.kicanvas-frame {
  --kc-canvas: #f5f4ef; /* matches KiCad's light schematic background */
  --kc-surface: #ffffff;
  --kc-surface-2: #eef1f4;
  --kc-fg: #34343c;
  --kc-muted: #8a8a8a;
  --kc-accent: #0056b2;
  --kc-accent-fg: #ffffff;
  --kc-border: #e3e5e8;
  --kc-overlay: rgba(245, 244, 239, 0.72);
}

/* ---------- Tokens: dark ---------- */
.kicanvas-frame[data-kc-mode='dark'],
html[data-mode='dark'] .kicanvas-frame:not([data-kc-mode]) {
  --kc-canvas: #131218; /* matches KiCanvas' Witch Hazel background */
  --kc-surface: #1e1e1e;
  --kc-surface-2: #2a2a2e;
  --kc-fg: #d3d3d3;
  --kc-muted: #868686;
  --kc-accent: #8ab4f8;
  --kc-accent-fg: #131218;
  --kc-border: #2c2d2d;
  --kc-overlay: rgba(19, 18, 24, 0.72);
}

@media (prefers-color-scheme: dark) {
  html:not([data-mode]) .kicanvas-frame:not([data-kc-mode]) {
    --kc-canvas: #131218;
    --kc-surface: #1e1e1e;
    --kc-surface-2: #2a2a2e;
    --kc-fg: #d3d3d3;
    --kc-muted: #868686;
    --kc-accent: #8ab4f8;
    --kc-accent-fg: #131218;
    --kc-border: #2c2d2d;
    --kc-overlay: rgba(19, 18, 24, 0.72);
  }
}

/* ---------- Frame ---------- */
.kicanvas-frame {
  --kc-height: 600px;
  margin: 1.25rem 0 1.75rem;
  border: 1px solid var(--main-border-color, #e3e5e8);
  border-radius: 12px;
  overflow: hidden;
  background: var(--card-bg, #fff);
  box-shadow: var(--card-shadow, 0 2px 6px rgba(0, 0, 0, 0.08));
}

.kicanvas-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.45rem 0.6rem 0.45rem 1rem;
  border-bottom: 1px solid var(--main-border-color, #e3e5e8);
  font-size: 0.85rem;
  color: var(--text-muted-color, #757575);
}

.kicanvas-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 600;
  color: var(--heading-color, #2a2a2a);
}

.kicanvas-link {
  white-space: nowrap;
}

.kicanvas-mode {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  padding: 0;
  border: 1px solid var(--btn-border-color, #e9ecef);
  border-radius: 50%;
  background: transparent;
  color: var(--text-muted-color, #757575);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.kicanvas-mode:hover,
.kicanvas-mode:focus-visible {
  color: var(--link-color, #0056b2);
  border-color: var(--link-color, #0056b2);
}

/* ---------- Drawing area ---------- */
.kicanvas-stage {
  position: relative;
  height: min(var(--kc-height), 80vh);
  background: var(--kc-canvas);
  transition: background-color 0.3s;
}

.kicanvas-status {
  position: absolute;
  inset: 0;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  text-align: center;
  font-size: 0.9rem;
  color: var(--kc-muted);
}

.kicanvas-frame[data-state='loading'] .kicanvas-status-loading,
.kicanvas-frame[data-state='error'] .kicanvas-status-error {
  display: flex;
}

/* KiCanvas sets a fixed aspect ratio and an aqua background on itself;
   page styles win over its :host rules, so these take over. */
.kicanvas-frame kicanvas-embed {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  max-height: none;
  aspect-ratio: auto;
  background: transparent;
  font-family: inherit;

  /* KiCanvas interface colours, mapped to the tokens above */
  --bg: var(--kc-canvas);
  --fg: var(--kc-fg);

  --tooltip-bg: var(--kc-fg);
  --tooltip-fg: var(--kc-surface);
  --tooltip-border: 1px solid var(--kc-border);

  --scrollbar-bg: var(--kc-surface);
  --scrollbar-fg: var(--kc-border);
  --scrollbar-hover-fg: var(--kc-muted);
  --scrollbar-active-fg: var(--kc-accent);
  --scrollbar-hover-bg: var(--kc-muted);

  --activity-bar-bg: var(--kc-surface);
  --activity-bar-fg: var(--kc-fg);
  --activity-bar-active-bg: var(--kc-surface-2);
  --activity-bar-active-fg: var(--kc-accent);

  --resizer-bg: var(--kc-border);
  --resizer-active-bg: var(--kc-accent);

  --panel-bg: var(--kc-surface);
  --panel-fg: var(--kc-fg);
  --panel-border: 1px solid var(--kc-border);
  --panel-title-bg: var(--kc-surface-2);
  --panel-title-fg: var(--kc-fg);
  --panel-title-border: 1px solid var(--kc-border);
  --panel-title-button-bg: transparent;
  --panel-title-button-fg: var(--kc-muted);
  --panel-title-button-hover-bg: var(--kc-accent);
  --panel-title-button-hover-fg: var(--kc-accent-fg);
  --panel-subtitle-bg: var(--kc-surface-2);
  --panel-subtitle-fg: var(--kc-fg);

  --dropdown-bg: var(--kc-surface);
  --dropdown-fg: var(--kc-fg);
  --dropdown-hover-bg: var(--kc-surface-2);
  --dropdown-hover-fg: var(--kc-accent);
  --dropdown-active-bg: var(--kc-surface-2);
  --dropdown-active-fg: var(--kc-fg);

  --button-bg: var(--kc-accent);
  --button-fg: var(--kc-accent-fg);
  --button-hover-bg: var(--kc-accent);
  --button-hover-fg: var(--kc-accent-fg);
  --button-focus-outline: 1px solid var(--kc-accent);
  --button-selected-bg: var(--kc-accent);
  --button-selected-fg: var(--kc-accent-fg);
  --button-disabled-bg: var(--kc-surface);
  --button-disabled-fg: var(--kc-muted);

  --button-outline-bg: var(--kc-surface);
  --button-outline-fg: var(--kc-fg);
  --button-outline-hover-bg: var(--kc-surface-2);
  --button-outline-hover-fg: var(--kc-accent);

  --button-toolbar-bg: var(--kc-surface);
  --button-toolbar-fg: var(--kc-fg);
  --button-toolbar-hover-bg: var(--kc-surface-2);
  --button-toolbar-hover-fg: var(--kc-accent);
  --button-toolbar-disabled-bg: var(--kc-surface);
  --button-toolbar-disabled-fg: var(--kc-muted);
  --button-toolbar-alt-bg: var(--kc-surface-2);
  --button-toolbar-alt-hover-bg: var(--kc-accent);
  --button-toolbar-alt-hover-fg: var(--kc-accent-fg);
  --button-toolbar-alt-disabled-bg: var(--kc-surface);

  --button-menu-bg: transparent;
  --button-menu-fg: var(--kc-fg);
  --button-menu-hover-bg: transparent;
  --button-menu-hover-fg: var(--kc-accent);

  --input-bg: var(--kc-surface);
  --input-fg: var(--kc-fg);
  --input-border: 1px solid var(--kc-border);
  --input-accent: var(--kc-accent);
  --input-focus-outline: 1px solid var(--kc-accent);
  --input-placeholder: var(--kc-muted);
  --input-range-bg: var(--kc-border);
  --input-range-fg: var(--kc-fg);
  --input-range-hover-bg: var(--kc-accent);

  --list-item-bg: var(--kc-surface);
  --list-item-fg: var(--kc-fg);
  --list-item-active-bg: var(--kc-surface-2);
  --list-item-active-fg: var(--kc-accent);
  --list-item-hover-bg: var(--kc-surface-2);
  --list-item-hover-fg: var(--kc-fg);

  --grid-outline: var(--kc-border);

  --focus-overlay-bg: var(--kc-overlay);
  --focus-overlay-opacity: 1;
  --focus-overlay-fg: var(--kc-fg);
}

/* Hide the drawing until it is ready, so the status text shows through. */
.kicanvas-frame[data-state='error'] kicanvas-embed {
  visibility: hidden;
}

@media (max-width: 576px) {
  .kicanvas-frame {
    border-radius: 8px;
  }

  .kicanvas-stage {
    height: min(var(--kc-height), 65vh);
  }
}
