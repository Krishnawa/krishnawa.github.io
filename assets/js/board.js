/*
 * Board pages (_includes/board.html): Top/Bottom switch, tabs, full screen,
 * the components list (kind chips and search) and the 3D stackup.
 *
 * Links can open a tab directly, like Antmicro's board pages:
 *   /posts/BEEWATCH-MK2-Board/?tab=stackup
 *   /posts/BEEWATCH-MK2-Board/?tab=schematic&tab-fullscreen=true
 * Tab names: block-diagram, schematic, pcb, stackup, bom.
 */
(function () {
  'use strict';

  function setParam(name, value) {
    try {
      var url = new URL(window.location.href);
      if (value === null) {
        url.searchParams.delete(name);
      } else {
        url.searchParams.set(name, value);
      }
      window.history.replaceState(window.history.state, '', url);
    } catch (e) {
      /* old browser: the page still works, the address just does not change */
    }
  }

  function getParam(name) {
    try {
      return new URL(window.location.href).searchParams.get(name);
    } catch (e) {
      return null;
    }
  }

  /* KiCanvas measures itself when it is drawn; a viewer that was in a hidden
     tab needs a nudge once it can be seen. */
  function nudgeViewers() {
    window.requestAnimationFrame(function () {
      window.dispatchEvent(new Event('resize'));
    });
  }

  /* The 3D view uses Google's <model-viewer>. It and the model are only
     downloaded when the reader presses "3D", so the page stays light. */
  var MODEL_VIEWER = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';

  function show3d(box) {
    if (box.querySelector('model-viewer')) {
      return;
    }
    if (!document.querySelector('script[data-board-mv]')) {
      var script = document.createElement('script');
      script.type = 'module';
      script.src = MODEL_VIEWER;
      script.setAttribute('data-board-mv', '');
      document.head.appendChild(script);
    }
    var mv = document.createElement('model-viewer');
    mv.setAttribute('src', box.getAttribute('data-model'));
    mv.setAttribute('alt', 'Interactive 3D model of the board');
    mv.setAttribute('camera-controls', '');
    mv.setAttribute('touch-action', 'pan-y');
    mv.setAttribute('auto-rotate', '');
    mv.setAttribute('auto-rotate-delay', '1500');
    mv.setAttribute('rotation-per-second', '18deg');
    mv.setAttribute('interaction-prompt', 'none');
    mv.setAttribute('camera-orbit', '-20deg 50deg auto');
    mv.setAttribute('environment-image', 'neutral');
    mv.setAttribute('shadow-intensity', '0.8');
    mv.setAttribute('shadow-softness', '0.9');
    mv.setAttribute('exposure', '1.1');
    box.insertBefore(mv, box.firstChild);
  }

  function setupSwitch(page) {
    var view = page.querySelector('.board-view');
    if (!view) {
      return;
    }
    var buttons = view.querySelectorAll('[data-show]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        var side = this.getAttribute('data-show');
        view.setAttribute('data-side', side);
        for (var j = 0; j < buttons.length; j++) {
          buttons[j].setAttribute('aria-pressed', buttons[j] === this ? 'true' : 'false');
        }
        if (side === '3d') {
          show3d(view.querySelector('.board-3d'));
        }
      });
    }
  }

  /* PCB viewer: start with the User layers (drawings, comments, User.1-9)
     switched off and the view zoomed to the board, not the whole sheet.
     The layers can still be switched on in the viewer's layer panel. */
  var USER_LAYER = /(^|\.)User(\.|$)/;

  function findViewer(root, depth) {
    if (!root || depth > 6) {
      return null;
    }
    var nodes = root.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var v = null;
      try {
        v = nodes[i].viewer;
      } catch (e) {
        v = null;
      }
      if (v && v.layers && typeof v.layers.in_ui_order === 'function') {
        return v;
      }
      if (nodes[i].shadowRoot) {
        var found = findViewer(nodes[i].shadowRoot, depth + 1);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  function tidyPcb(embed, tries) {
    var viewer = findViewer(embed.shadowRoot, 0);
    if (!viewer) {
      if (tries < 40) {
        window.setTimeout(function () {
          tidyPcb(embed, tries + 1);
        }, 250);
      }
      return;
    }
    var layers = Array.from(viewer.layers.in_ui_order()); // an iterator, not a list
    for (var i = 0; i < layers.length; i++) {
      if (USER_LAYER.test(layers[i].name)) {
        layers[i].visible = false;
      }
    }
    if (typeof viewer.zoom_to_board === 'function') {
      viewer.zoom_to_board();
    }
    viewer.draw();
  }

  function setupPcb(page) {
    var embed = page.querySelector('[data-panel="pcb"] kicanvas-embed');
    if (!embed) {
      return;
    }
    if (embed.hasAttribute('loaded')) {
      tidyPcb(embed, 0);
      return;
    }
    var watch = new MutationObserver(function () {
      if (embed.hasAttribute('loaded')) {
        watch.disconnect();
        tidyPcb(embed, 0);
      }
    });
    watch.observe(embed, { attributes: true, attributeFilter: ['loaded'] });
  }

  function setupTabs(page, first) {
    var wrap = page.querySelector('.board-tabs-wrap');
    var tabs = Array.prototype.slice.call(page.querySelectorAll('[role="tab"]'));
    var panels = page.querySelectorAll('[role="tabpanel"]');
    var fullBtn = page.querySelector('.board-full');
    if (!wrap || !tabs.length) {
      return;
    }

    function show(name, focus) {
      var found = false;
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-tab') === name;
        found = found || on;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        if (on && focus) {
          tab.focus();
        }
      });
      if (!found) {
        return false;
      }
      for (var i = 0; i < panels.length; i++) {
        panels[i].hidden = panels[i].getAttribute('data-panel') !== name;
      }
      nudgeViewers();
      if (name === 'pcb') {
        var embed = page.querySelector('[data-panel="pcb"] kicanvas-embed');
        if (embed && embed.hasAttribute('loaded') && !embed.hasAttribute('data-board-zoomed')) {
          embed.setAttribute('data-board-zoomed', '');
          /* KiCanvas fits the whole sheet on its first resize after it
             becomes visible; zoom to the board after that, and once more
             later for slow computers. */
          [150, 900].forEach(function (ms) {
            window.setTimeout(function () {
              tidyPcb(embed, 0);
            }, ms);
          });
        }
      }
      return true;
    }

    function setFull(on) {
      wrap.classList.toggle('is-full', on);
      document.body.classList.toggle('board-no-scroll', on);
      fullBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      fullBtn.setAttribute('title', on ? 'Leave full screen' : 'Full screen');
      var icon = fullBtn.querySelector('i');
      if (icon) {
        icon.className = on ? 'fas fa-compress' : 'fas fa-expand';
      }
      nudgeViewers();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        show(name, false);
        if (first) {
          setParam('tab', name);
        }
      });
      /* arrow keys move between tabs, as screen readers expect */
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight') {
          next = tabs[(index + 1) % tabs.length];
        } else if (event.key === 'ArrowLeft') {
          next = tabs[(index - 1 + tabs.length) % tabs.length];
        } else if (event.key === 'Home') {
          next = tabs[0];
        } else if (event.key === 'End') {
          next = tabs[tabs.length - 1];
        }
        if (next) {
          event.preventDefault();
          next.click();
          next.focus();
        }
      });
    });

    if (fullBtn) {
      fullBtn.addEventListener('click', function () {
        var on = !wrap.classList.contains('is-full');
        setFull(on);
        if (first) {
          setParam('tab-fullscreen', on ? 'true' : null);
        }
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && wrap.classList.contains('is-full')) {
          setFull(false);
          if (first) {
            setParam('tab-fullscreen', null);
          }
        }
      });
    }

    /* Only the first board on a page follows the address bar. */
    if (first) {
      var wanted = getParam('tab');
      if (wanted && show(wanted, false)) {
        if (getParam('tab-fullscreen') === 'true' && fullBtn) {
          setFull(true);
        } else if (window.location.hash === '') {
          wrap.scrollIntoView({ block: 'start' });
        }
      }
    }
  }

  /* Components list: the kind chips (and the coloured mix bar above them)
     show one kind of part; the search box narrows it down further. A group
     with nothing left to show hides with its heading. */
  function setupBom(page) {
    var panel = page.querySelector('[data-panel="bom"]');
    if (!panel) {
      return;
    }
    var input = panel.querySelector('.board-filter');
    var chips = panel.querySelectorAll('.board-chip');
    var bars = panel.querySelectorAll('.board-bom-mix [data-kind]');
    var groups = panel.querySelectorAll('.board-bom-group');
    var empty = panel.querySelector('.board-empty');
    var shownText = panel.querySelector('.board-bom-shown');
    var scroll = panel.querySelector('.board-bom-scroll');
    var kind = '';
    var total = panel.querySelectorAll('.board-bom-part').length;

    function update() {
      var words = input ? input.value.toLowerCase().split(/\s+/).filter(Boolean) : [];
      var shown = 0;
      for (var g = 0; g < groups.length; g++) {
        var group = groups[g];
        var inKind = !kind || group.getAttribute('data-kind') === kind;
        var rows = group.querySelectorAll('.board-bom-part');
        var left = 0;
        for (var i = 0; i < rows.length; i++) {
          var text = rows[i].textContent.toLowerCase();
          var match = inKind && words.every(function (w) {
            return text.indexOf(w) !== -1;
          });
          rows[i].hidden = !match;
          left += match ? 1 : 0;
        }
        group.hidden = left === 0;
        shown += left;
      }
      for (var c = 0; c < chips.length; c++) {
        chips[c].setAttribute('aria-pressed', chips[c].getAttribute('data-kind') === kind ? 'true' : 'false');
      }
      for (var b = 0; b < bars.length; b++) {
        bars[b].classList.toggle('is-dim', !!kind && bars[b].getAttribute('data-kind') !== kind);
      }
      if (empty) {
        empty.hidden = shown !== 0;
      }
      if (scroll) {
        scroll.hidden = shown === 0;
      }
      if (shownText) {
        shownText.textContent = shown + ' of ' + total + ' lines';
      }
    }

    function pick(name) {
      /* pressing the chip that is already on goes back to all parts */
      kind = name === kind ? '' : name;
      update();
    }

    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener('click', function () {
        pick(chip.getAttribute('data-kind'));
      });
    });
    Array.prototype.forEach.call(bars, function (bar) {
      bar.addEventListener('click', function () {
        pick(bar.getAttribute('data-kind'));
      });
    });
    if (input) {
      input.addEventListener('input', update);
    }
    var clear = panel.querySelector('.board-clear');
    if (clear) {
      clear.addEventListener('click', function () {
        kind = '';
        if (input) {
          input.value = '';
        }
        update();
      });
    }
  }

  /* Stackup: the 3D stack tilts a little with the mouse. Pointing at a
     layer (in the drawing or in the list) lifts that layer, fades the
     others and writes its details under the drawing. */
  function setupStack(page) {
    var box = page.querySelector('[data-board-stack]');
    if (!box) {
      return;
    }
    var art = box.querySelector('.board-stack-art');
    var model = box.querySelector('.board-stack-model');
    var slabs = box.querySelectorAll('.board-slab');
    var rows = box.querySelectorAll('.board-stack-row');
    var capName = box.querySelector('.board-stack-caption-name');
    var capInfo = box.querySelector('.board-stack-caption-info');
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function setActive(name) {
      var info = '';
      for (var i = 0; i < rows.length; i++) {
        var on = rows[i].getAttribute('data-layer') === name;
        rows[i].toggleAttribute('data-active', on);
        if (on) {
          info = rows[i].getAttribute('data-info');
        }
      }
      /* slabs go from the bottom up, so the ones after it lie above it */
      var above = false;
      for (var j = 0; j < slabs.length; j++) {
        var hit = slabs[j].getAttribute('data-layer') === name;
        slabs[j].toggleAttribute('data-active', hit);
        slabs[j].toggleAttribute('data-above', above);
        if (hit) {
          above = true;
        }
      }
      model.classList.toggle('has-active', !!name);
      capName.textContent = name || 'Point at a layer';
      capInfo.textContent = name ? info : 'Not to scale';
    }

    Array.prototype.forEach.call(slabs, function (slab) {
      slab.addEventListener('mouseenter', function () {
        setActive(slab.getAttribute('data-layer'));
      });
    });
    Array.prototype.forEach.call(rows, function (row) {
      row.addEventListener('mouseenter', function () {
        setActive(row.getAttribute('data-layer'));
      });
      row.addEventListener('focus', function () {
        setActive(row.getAttribute('data-layer'));
      });
      /* tap on a phone */
      row.addEventListener('click', function () {
        setActive(row.getAttribute('data-layer'));
      });
    });
    box.querySelector('.board-stack-list').addEventListener('mouseleave', function () {
      setActive(null);
    });

    art.addEventListener('mousemove', function (event) {
      if (still) {
        return;
      }
      var r = art.getBoundingClientRect();
      var x = (event.clientX - r.left) / r.width * 2 - 1; /* -1 left … 1 right */
      var y = (event.clientY - r.top) / r.height * 2 - 1; /* -1 top … 1 bottom */
      model.style.setProperty('--rz', (-36 + x * 14).toFixed(1) + 'deg');
      model.style.setProperty('--rx', (58 - y * 8).toFixed(1) + 'deg');
    });
    art.addEventListener('mouseleave', function () {
      model.style.removeProperty('--rz');
      model.style.removeProperty('--rx');
      setActive(null);
    });
  }

  function init() {
    var pages = document.querySelectorAll('.board-page');
    for (var i = 0; i < pages.length; i++) {
      setupSwitch(pages[i]);
      setupTabs(pages[i], i === 0);
      setupBom(pages[i]);
      setupPcb(pages[i]);
      setupStack(pages[i]);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
