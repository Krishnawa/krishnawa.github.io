/*
 * Bus animations, part 1: the player.
 *
 * _includes/bus-animation.html puts an empty box on the page with the name of
 * an animation. This file fills every box with the wires, the bits, the
 * waveform, the conversation and the buttons. It knows nothing about I2C or
 * SPI: the transfers are in bus-animation-i2c.js and bus-animation-spi.js.
 *
 * An animation is a list of phases (START, a byte, an ACK ...). Each phase has
 * one or more bit slots, and a slot is 1 unit of time. Everything is drawn
 * from the same clock, so the parts can never disagree.
 * Explained in docs/bus-animations.md.
 */
(function () {
  'use strict';
  if (window.BusAnimation) return; // the page has several animations: run once

  const NS = 'http://www.w3.org/2000/svg';
  const COLOR = { mcu: 'var(--ba-mcu)', dev: 'var(--ba-dev)', idle: 'var(--ba-idle)' };
  const scenarios = {};
  const widgets = {};

  function el(tag, attrs, parent, text) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }

  function svg(tag, attrs, parent, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hex = (v, n) => '0x' + v.toString(16).toUpperCase().padStart(n || 2, '0');
  const bits = (v, n) => v.toString(2).padStart(n || 8, '0');

  /* Append a level to a signal, merging with the previous one if identical. */
  function put(sig, t, level, by) {
    const last = sig[sig.length - 1];
    if (last && last.t === t) sig.pop();
    const prev = sig[sig.length - 1];
    if (!prev || prev.level !== level || prev.by !== by) sig.push({ t, level, by });
  }

  function at(sig, t) {
    let cur = sig[0];
    for (const s of sig) {
      if (s.t > t) break;
      cur = s;
    }
    return cur;
  }

  /* Draw one signal. Open-drain lines rise slowly, push-pull lines do not. */
  function drawSignal(g, sig, end, x, yHigh, yLow, slowRise) {
    const yOf = (l) => (l === 'z' ? (yHigh + yLow) / 2 : l ? yHigh : yLow);
    sig.forEach((s, i) => {
      const x0 = x(s.t);
      const x1 = x(i + 1 < sig.length ? sig[i + 1].t : end);
      const y = yOf(s.level);
      const y0 = i ? yOf(sig[i - 1].level) : y;
      let d;
      if (slowRise && s.level === 1 && y0 !== y) {
        const w = Math.min(9, x1 - x0);
        d = `M${x0} ${y0}C${x0 + w * 0.25} ${y + (y0 - y) * 0.25} ${x0 + w * 0.5} ${y} ${x0 + w} ${y}H${x1}`;
      } else {
        d = `M${x0} ${y0}V${y}H${x1}`;
      }
      const a = { d, fill: 'none', stroke: COLOR[s.by] || COLOR.idle, 'stroke-width': 2.25, 'stroke-linejoin': 'round' };
      if (s.level === 'z') a['stroke-dasharray'] = '4 4';
      svg('path', a, g);
    });
  }

  class Player {
    constructor(root, sc) {
      this.root = root;
      this.sc = sc;
      this.t = 0;
      this.speed = 1;
      this.playing = false;
      this.end = sc.slots.length;
      this.width = 0;
      this.build();
      const ro = new ResizeObserver(() => this.layout());
      ro.observe(root);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((e) => {
          if (!e[e.length - 1].isIntersecting) this.pause();
        }).observe(root);
      }
      this.layout();
    }

    build() {
      const { root, sc } = this;
      root.textContent = '';
      root.setAttribute('role', 'group');
      root.setAttribute('aria-label', 'Animation: ' + sc.title);
      el('div', { class: 'ba-title' }, root, sc.title);
      const key = el('div', { class: 'ba-key' }, root);
      (sc.key || [['mcu', 'MCU is driving'], ['dev', 'Device is driving'], ['idle', 'Nobody is driving']]).forEach(([c, label]) => {
        const s = el('span', {}, key);
        el('i', { style: 'background:' + COLOR[c] }, s);
        s.appendChild(document.createTextNode(label));
      });

      const grid = el('div', { class: 'ba-grid' }, root);
      const left = el('div', {}, grid);
      const right = el('div', {}, grid);

      this.stage = svg('svg', { 'aria-hidden': 'true' }, left);
      this.cells = el('div', { 'aria-hidden': 'true' }, left);
      el('div', { class: 'ba-sub' }, left, 'What a logic analyser would show');
      this.wave = svg('svg', { 'aria-hidden': 'true' }, left);
      const c = el('div', { class: 'ba-controls' }, left);
      const btn = (label, cls, fn, aria) => {
        const b = el('button', { type: 'button', class: cls }, c, label);
        if (aria) b.setAttribute('aria-label', aria);
        b.addEventListener('click', fn);
        return b;
      };
      this.playBtn = btn('▶ Play', 'main', () => (this.playing ? this.pause() : this.play()));
      btn('‹', '', () => this.step(-1), 'Back one bit');
      btn('›', '', () => this.step(1), 'Forward one bit');
      this.speedBtn = btn('1×', '', () => {
        this.speed = { 0.5: 1, 1: 2, 2: 4, 4: 0.5 }[this.speed];
        this.speedBtn.textContent = this.speed + '×';
        this.speedBtn.setAttribute('aria-label', 'Speed ' + this.speed + ' times');
      }, 'Speed 1 times');
      this.range = el('input', { type: 'range', min: 0, max: this.end, step: 0.05, value: 0, 'aria-label': 'Position in the transfer' }, c);
      this.range.addEventListener('input', () => {
        this.pause();
        this.seek(+this.range.value);
      });

      this.caption = el('div', { class: 'ba-caption' }, right);
      el('div', { class: 'ba-sub' }, right, 'The conversation (tap a line to jump to it)');
      this.ladder = svg('svg', {}, right);
    }

    play() {
      if (this.t >= this.end - 0.001) this.t = 0;
      this.playing = true;
      this.playBtn.textContent = '⏸ Pause';
      this.caption.removeAttribute('aria-live');
      let last = performance.now();
      const tick = (now) => {
        if (!this.playing) return;
        const slot = this.slot();
        this.t = Math.min(this.end, this.t + (Math.min(100, now - last) / 700) * this.speed / (slot.hold || 1));
        last = now;
        this.draw();
        if (this.t >= this.end) return this.pause();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    pause() {
      this.playing = false;
      this.playBtn.textContent = this.t >= this.end - 0.001 ? '↻ Replay' : '▶ Play';
      this.caption.setAttribute('aria-live', 'polite');
    }

    /* Stepping lands late in a slot, once the bit has been sampled. */
    step(dir) {
      this.pause();
      const k = Math.floor(this.t);
      const f = this.t - k;
      let n = dir > 0 ? (f < 0.79 ? k : k + 1) : f > 0.81 ? k : k - 1;
      n = clamp(n, 0, this.end - 1);
      this.seek(n + 0.8);
    }

    seek(t) {
      this.t = clamp(t, 0, this.end);
      this.draw();
      if (!this.playing) this.playBtn.textContent = this.t >= this.end - 0.001 ? '↻ Replay' : '▶ Play';
    }

    slot() {
      return this.sc.slots[Math.min(this.end - 1, Math.floor(this.t))];
    }

    layout() {
      const w = Math.round(this.stage.getBoundingClientRect().width);
      const r = Math.round(this.ladder.getBoundingClientRect().width);
      if (!w || (w === this.width && r === this.rwidth)) return;
      this.width = w;
      this.rwidth = r;
      this.stageApi = (this.sc.layout === 'direct' ? stageDirect : stageBus)(this.stage, this.sc, w);
      this.layoutWave(w);
      this.layoutLadder(r);
      this.reserveCaption();
      this.phase = null;
      this.draw();
    }

    /* Keep room for the longest caption, so nothing jumps while playing. */
    reserveCaption() {
      const box = this.caption;
      box.style.minHeight = '0';
      let max = 0;
      this.sc.phases.forEach((p) => {
        this.fillCaption(p);
        max = Math.max(max, box.offsetHeight);
      });
      box.style.minHeight = max + 'px';
      const rows = Math.max(...this.sc.phases.map((p) => p.cells.length));
      this.cells.style.minHeight = rows * 2.9 + 'rem';
    }

    fillCaption(p) {
      this.caption.textContent = '';
      el('b', {}, this.caption, p.label);
      this.caption.appendChild(document.createTextNode(p.text));
    }

    layoutWave(w) {
      const { wave, sc } = this;
      wave.textContent = '';
      const names = Object.keys(sc.signals);
      const rowH = 40;
      const top = 8;
      const h = top + names.length * rowH + 40;
      const px = w < 420 ? 34 : 38;
      const gutter = 48;
      wave.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const id = 'ba' + Math.random().toString(36).slice(2);
      const defs = svg('defs', {}, wave);
      svg('rect', { x: gutter, y: 0, width: w - gutter, height: h }, svg('clipPath', { id }, defs));
      const pastClip = svg('clipPath', { id: id + 'p' }, defs);
      this.past = svg('rect', { x: -20, y: 0, width: 0, height: h }, pastClip);
      const view = svg('g', { 'clip-path': `url(#${id})` }, wave);
      this.scroll = svg('g', {}, view);
      const draw = (g) => {
        names.forEach((n, i) => {
          const y = top + i * rowH;
          drawSignal(g, sc.signals[n], this.end, (t) => t * px, y + 6, y + 30, sc.openDrain);
        });
        sc.samples.forEach((s) => {
          const i = names.indexOf(s.line);
          const lv = at(sc.signals[s.line], s.t).level;
          const y = top + i * rowH + (lv === 'z' ? 18 : lv ? 6 : 30);
          svg('circle', { cx: s.t * px, cy: y, r: 3.5, fill: 'var(--ba-card)', stroke: 'var(--ba-ink)', 'stroke-width': 1.5 }, g);
        });
      };
      const future = svg('g', { opacity: 0.28 }, this.scroll);
      draw(future);
      const past = svg('g', { 'clip-path': `url(#${id}p)` }, this.scroll);
      draw(past);

      const by = top + names.length * rowH + 4;
      sc.phases.forEach((p) => {
        const x0 = p.start * px + 2;
        const x1 = p.stop * px - 2;
        svg('path', { d: `M${x0} ${by}H${x1}`, stroke: COLOR[p.by] || COLOR.idle, 'stroke-width': 3 }, this.scroll);
        svg('text', { x: (x0 + x1) / 2, y: by + 16, 'text-anchor': 'middle', 'font-size': 11 }, this.scroll, p.short);
      });
      names.forEach((n, i) => {
        svg('text', { x: 0, y: top + i * rowH + 23, 'font-size': 12, 'font-weight': 700, class: 'mono' }, wave, n);
      });
      this.head = svg('path', { d: `M0 0V${by}`, stroke: 'var(--ba-ink)', 'stroke-width': 1 }, wave);
      this.px = px;
      this.gutter = gutter;
    }

    layoutLadder(w) {
      const { ladder, sc } = this;
      ladder.textContent = '';
      const rowH = 30;
      const top = 40;
      const h = top + sc.phases.length * rowH + 8;
      const xL = 26;
      const xR = w - 34;
      ladder.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg('text', { x: xL, y: 14, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700 }, ladder, 'MCU');
      svg('text', { x: w - 2, y: 14, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 700 }, ladder, sc.peer || sc.devices[0].name);
      [xL, xR].forEach((x) => svg('path', { d: `M${x} 22V${h}`, stroke: 'var(--ba-line)', 'stroke-width': 2 }, ladder));
      this.rows = sc.phases.map((p, i) => {
        const y = top + i * rowH + 12;
        const g = svg('g', { class: 'ba-row' }, ladder);
        svg('rect', { x: 0, y: y - 21, width: w, height: rowH, fill: 'transparent' }, g);
        const mid = (xL + xR) / 2;
        const color = p.bad ? 'var(--ba-bad)' : COLOR[p.by] || COLOR.idle;
        svg('text', { x: mid, y: y - 7, 'text-anchor': 'middle', 'font-size': 12.5 }, g, p.label);
        const both = p.dir === 'both';
        const from = p.dir === 'left' ? xR : xL;
        const to = p.dir === 'left' ? xL : xR;
        const line = svg('path', { stroke: color, 'stroke-width': 2, fill: 'none' }, g);
        if (p.by === 'idle') line.setAttribute('stroke-dasharray', '4 4');
        const tip = svg('path', { fill: color }, g);
        const tail = both ? svg('path', { fill: COLOR.dev }, g) : null;
        g.addEventListener('click', () => {
          this.pause();
          this.seek(p.stop - 0.2);
        });
        const set = (f) => {
          const x = from + (to - from) * f;
          const s = Math.sign(to - from);
          line.setAttribute('d', `M${from} ${y}H${x}`);
          tip.setAttribute('d', `M${x} ${y}l${-8 * s} -4.5v9z`);
          if (tail) tail.setAttribute('d', `M${from} ${y}l${8 * s} -4.5v9z`);
        };
        set(1);
        return { g, set, p };
      });
    }

    drawCells(slot) {
      const p = slot.phase;
      if (this.phase !== p) {
        this.phase = p;
        this.cells.textContent = '';
        this.cellEls = p.cells.map((row) => {
          const wrap = el('div', { class: 'ba-cells' }, this.cells);
          return row.map((c) => {
            const d = el('div', { class: 'ba-cell ' + (c.by || '') }, wrap);
            el('small', {}, d, c.name);
            return { d, b: el('b', { class: 'mono' }, d), c };
          });
        });
        this.fillCaption(p);
      }
      this.cellEls.forEach((row) =>
        row.forEach(({ d, b, c }) => {
          const seen = this.t >= c.t + 0.35;
          b.textContent = seen ? c.value : '';
          d.classList.toggle('now', Math.floor(Math.min(this.t, this.end - 0.01)) === c.t);
        })
      );
    }

    draw() {
      if (!this.width) return;
      const slot = this.slot();
      const k = this.sc.slots.indexOf(slot);
      const f = clamp(this.t - k, 0, 1);
      this.stageApi(this.t, slot, f);
      this.drawCells(slot);

      const span = this.width - this.gutter;
      const total = this.end * this.px;
      const x = this.t * this.px;
      const off = clamp(x - span * 0.6, 0, Math.max(0, total - span + 6));
      this.scroll.setAttribute('transform', `translate(${this.gutter + 2 - off} 0)`);
      this.past.setAttribute('width', x + 20);
      this.head.setAttribute('transform', `translate(${this.gutter + 2 + x - off} 0)`);

      this.rows.forEach((r) => {
        const p = r.p;
        const done = clamp((this.t - p.start) / (p.stop - p.start - 0.2), 0, 1);
        const active = p === slot.phase;
        r.g.setAttribute('opacity', this.t < p.start ? 0.35 : 1);
        r.g.setAttribute('font-weight', active ? 700 : 400);
        r.set(active ? Math.max(0.04, done) : 1);
      });
      if (document.activeElement !== this.range || this.playing) this.range.value = this.t;
      this.range.setAttribute('aria-valuetext', slot.phase.label);
    }
  }

  function chip(g, x, y, w, h, name, sub, color) {
    const box = svg('rect', { x, y, width: w, height: h, rx: 6, fill: 'var(--ba-chip)', stroke: color, 'stroke-width': 1.75 }, g);
    const cx = x + w / 2;
    const hasSub = !!sub;
    svg('text', { x: cx, y: y + 19, 'text-anchor': 'middle', 'font-size': 13.5, 'font-weight': 700 }, g, name);
    if (hasSub) svg('text', { x: cx, y: y + 35, 'text-anchor': 'middle', 'font-size': 12, class: 'mono' }, g, sub);
    const status = svg('text', { x: cx, y: y + (hasSub ? 53 : 40), 'text-anchor': 'middle', 'font-size': 12 }, g);
    return { box, status };
  }

  function dot(g, color) {
    const n = svg('g', {}, g);
    const c = svg('circle', { r: 10, fill: color }, n);
    const t = svg('text', { 'text-anchor': 'middle', y: 4.5, 'font-size': 13, 'font-weight': 700, class: 'mono', style: 'fill:var(--ba-card)' }, n);
    return { n, c, t };
  }

  /* Point at fraction f along a polyline. */
  function along(pts, f) {
    const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    let d = clamp(f, 0, 1) * len.reduce((a, b) => a + b, 0);
    for (let i = 0; i < len.length; i++) {
      if (d <= len[i] || i === len.length - 1) {
        const r = len[i] ? Math.min(1, d / len[i]) : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r];
      }
      d -= len[i];
    }
  }

  /* Shared two-wire bus with pull-ups; devices hang underneath. */
  function stageBus(s, sc, w) {
    s.textContent = '';
    const h = 212;
    s.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const cw = w < 420 ? 98 : 116;
    const names = Object.keys(sc.signals);
    const ys = [58, 94];
    const x0 = cw + 2;
    const xEnd = w - 4;
    const back = svg('g', {}, s);
    const wires = names.map((n, i) => svg('path', { d: `M${x0} ${ys[i]}H${xEnd}`, 'stroke-width': 3, fill: 'none' }, back));

    const rx = [x0 + 40, x0 + 72];
    svg('path', { d: `M${rx[0] - 10} 12H${rx[1] + 10}`, stroke: 'var(--ba-soft)', 'stroke-width': 2 }, back);
    svg('text', { x: rx[1] + 16, y: 16, 'font-size': 12, style: 'fill:var(--ba-soft)' }, back, '3.3 V pull-ups');
    rx.forEach((x, i) => {
      svg('path', { d: `M${x} 12v7l-5 3 10 5-10 5 10 5-5 3V${ys[i]}`, stroke: 'var(--ba-soft)', 'stroke-width': 1.5, fill: 'none' }, back);
      svg('circle', { cx: x, cy: ys[i], r: 3, fill: 'var(--ba-soft)' }, back);
    });

    const mcu = chip(s, 2, 38, cw, 76, 'MCU', '', COLOR.mcu);
    names.forEach((n, i) => {
      svg('text', { x: xEnd, y: ys[i] - 7, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, class: 'mono' }, s, n);
    });

    const n = sc.devices.length;
    const area = xEnd - x0 - 4;
    const dw = Math.min(n > 1 ? (area - 10) / 2 : 130, 130);
    const devs = sc.devices.map((d, i) => {
      const x = n > 1 ? x0 + 6 + i * (area - dw) : x0 + (area - dw) / 2 + 24;
      const taps = [x + dw * 0.3, x + dw * 0.7];
      const tapEls = taps.map((tx, j) => {
        svg('circle', { cx: tx, cy: ys[j], r: 3, fill: 'var(--ba-soft)' }, s);
        return svg('path', { d: `M${tx} ${ys[j]}V140`, 'stroke-width': 2, fill: 'none' }, back);
      });
      const c = chip(s, x, 140, dw, 64, d.name, hex(d.address), COLOR.dev);
      const dots = dot(s, COLOR.mcu);
      return { d, c, tapEls, dots, path: [[x0, ys[1]], [taps[1], ys[1]], [taps[1], 128]] };
    });

    return (t, slot, f) => {
      names.forEach((name, i) => {
        const v = at(sc.signals[name], t);
        const col = v.level ? COLOR.idle : COLOR[v.by] || COLOR.idle;
        wires[i].setAttribute('stroke', col);
        devs.forEach((d) => d.tapEls[i].setAttribute('stroke', col));
      });
      const say = (o) => (typeof o === 'function' ? o(slot.i, t) : o) || '';
      mcu.status.textContent = say(slot.phase.mcu);
      devs.forEach((d, i) => {
        const st = say(slot.phase.dev && slot.phase.dev[i]);
        const out = st[0] === '-';
        d.c.status.textContent = out ? st.slice(1) : st;
        d.c.box.setAttribute('opacity', out ? 0.45 : 1);
        const m = slot.move;
        const show = m && (m.by === 'mcu' || i === (slot.phase.who || 0)) && f < 0.98;
        d.dots.n.setAttribute('visibility', show ? 'visible' : 'hidden');
        if (show) {
          const g = clamp(f / 0.6, 0, 1);
          const [x, y] = along(d.path, m.by === 'mcu' ? g : 1 - g);
          d.dots.n.setAttribute('transform', `translate(${x} ${y})`);
          d.dots.c.setAttribute('fill', COLOR[m.by]);
          d.dots.t.textContent = m.value;
        }
      });
    };
  }

  /* Point-to-point wires with a fixed direction each. */
  function stageDirect(s, sc, w) {
    s.textContent = '';
    const names = Object.keys(sc.signals);
    const h = names.length * 40 + 12;
    s.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const cw = w < 420 ? 98 : 122;
    const x0 = cw + 2;
    const x1 = w - cw - 2;
    const mcu = chip(s, 2, 4, cw, h - 8, 'MCU', '', COLOR.mcu);
    const dev = chip(s, x1, 4, cw, h - 8, sc.devices[0].name, '', COLOR.dev);
    const wires = names.map((n, i) => {
      const y = 32 + i * 40;
      const p = svg('path', { d: `M${x0} ${y}H${x1}`, 'stroke-width': 3 }, s);
      const left = n === 'MISO';
      const ax = left ? x0 + 1 : x1 - 1;
      const tip = svg('path', { d: `M${ax} ${y}l${left ? 9 : -9} -5v10z` }, s);
      svg('text', { x: (x0 + x1) / 2, y: y - 7, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, class: 'mono' }, s, n);
      return { p, tip, y };
    });
    const dots = names.map(() => dot(s, COLOR.mcu));
    return (t, slot, f) => {
      const say = (o) => (typeof o === 'function' ? o(slot.i, t) : o) || '';
      mcu.status.textContent = say(slot.phase.mcu);
      dev.status.textContent = say(slot.phase.dev);
      names.forEach((n, i) => {
        const v = at(sc.signals[n], t);
        const col = COLOR[v.by] || COLOR.idle;
        wires[i].p.setAttribute('stroke', col);
        wires[i].p.setAttribute('stroke-dasharray', v.level === 'z' ? '4 5' : 'none');
        wires[i].p.setAttribute('opacity', v.level === 0 ? 0.45 : 1);
        wires[i].tip.setAttribute('fill', col);
        const m = slot.moves && slot.moves[n];
        const show = m && f > 0.1 && f < 0.98;
        dots[i].n.setAttribute('visibility', show ? 'visible' : 'hidden');
        if (show) {
          const g = clamp((f - 0.12) / 0.45, 0, 1);
          const a = m.by === 'mcu' ? g : 1 - g;
          dots[i].n.setAttribute('transform', `translate(${x0 + 10 + (x1 - x0 - 20) * a} ${wires[i].y})`);
          dots[i].c.setAttribute('fill', COLOR[m.by]);
          dots[i].t.textContent = m.value;
        }
      });
    };
  }

  window.BusAnimation = {
    scenarios, widgets, Player, el, svg, put, at, drawSignal, hex, bits, clamp, COLOR,
    init(root) {
      const name = root.dataset.busAnimation;
      if (scenarios[name]) return new Player(root, scenarios[name]());
      if (widgets[name]) return widgets[name](root);
      root.textContent = `Bus animation "${name}" not found. The names are in docs/bus-animations.md.`;
    }
  };

  function start() {
    document.querySelectorAll('[data-bus-animation]').forEach((n) => window.BusAnimation.init(n));
  }
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start);
})();
