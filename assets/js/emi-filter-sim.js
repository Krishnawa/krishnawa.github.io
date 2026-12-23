/*
 * EMI filter simulator: the page (schematic, parameters, plots, checks).
 * The circuit maths is in assets/js/emi-filter-engine.js, run in a Web Worker.
 * Markup: _includes/emi-filter-sim.html. Styles: assets/css/emi-filter-sim.css.
 * Explained in docs/emi-filter-sim.md.
 */
(function () {
  'use strict';

  var E = window.EmiEngine;
  var STORE = 'emi-filter-sim:v1';

  /* ------------------------------------------------------------------ */
  /* Numbers                                                             */
  /* ------------------------------------------------------------------ */

  var PREFIX = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
  function eng(v, unit, digits) {
    unit = unit || '';
    if (v === null || v === undefined || isNaN(v)) return '–';
    if (!isFinite(v)) return (v > 0 ? '∞' : '−∞') + (unit ? ' ' + unit : '');
    if (v === 0 || Math.abs(v) < 1e-13) return '0' + (unit ? ' ' + unit : '');
    if (unit === '%' || unit === 'dB' || unit === '') return fix(v, digits) + (unit ? ' ' + unit : '');
    var a = Math.abs(v);
    for (var i = 0; i < PREFIX.length; i++) {
      if (a >= PREFIX[i][0] * 0.9995) return fix(v / PREFIX[i][0], digits) + ' ' + PREFIX[i][1] + unit;
    }
    return v.toExponential(2) + ' ' + unit;
  }
  function fix(v, digits) {
    digits = digits || 3;
    var s = Number(v).toPrecision(digits);
    if (s.indexOf('e') >= 0) s = String(Number(s));
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s.replace('-', '−');
  }
  // "4.7u", "4u7", "10 nF", "2.2k", "1meg", "470µ", "1e-6"
  function parseSI(str) {
    if (typeof str !== 'string') return Number(str);
    var s = str.trim().replace(/−/g, '-').replace(/\s+/g, '').replace(/,/g, '.');
    var m = s.match(/^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)(meg|[GMkKmuµnpf])?(\d*)[a-zA-ZΩ%]*$/i);
    if (!m) { var n = Number(s); return isNaN(n) ? NaN : n; }
    var mult = { G: 1e9, M: 1e6, meg: 1e6, MEG: 1e6, Meg: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 };
    var base = m[1];
    if (m[3] && m[2]) base = m[1] + '.' + m[3]; // 4u7
    var k = m[2] ? (mult[m[2]] !== undefined ? mult[m[2]] : mult[m[2].toLowerCase()]) : 1;
    return parseFloat(base) * k;
  }
  function db(x) { return 20 * Math.log10(Math.max(x, 1e-30)); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ------------------------------------------------------------------ */
  /* Theme                                                               */
  /* ------------------------------------------------------------------ */

  function isDark() {
    var h = document.documentElement;
    var m = h.getAttribute('data-bs-theme') || h.getAttribute('data-mode');
    if (m) return m === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  // Categorical slots, fixed order (validated palette), light / dark steps.
  var SERIES = {
    light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
  };
  function theme() {
    var d = isDark(), cs = getComputedStyle(document.querySelector('.emi-sim') || document.body);
    function v(name, fb) { var x = cs.getPropertyValue(name).trim(); return x || fb; }
    return {
      dark: d,
      s: d ? SERIES.dark : SERIES.light,
      text: v('--emi-text', d ? '#e6e6e6' : '#222'),
      muted: v('--emi-muted', d ? '#9c9c9c' : '#666'),
      grid: d ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
      axis: d ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.3)',
      surface: v('--emi-surface', d ? '#1e1e1e' : '#fff'),
      limit: d ? '#efefef' : '#191919',
      fail: d ? 'rgba(235,98,99,0.16)' : 'rgba(236,70,71,0.10)',
      band: d ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)'
    };
  }

  /* ------------------------------------------------------------------ */
  /* Plot: canvas, log/lin axes, lines, stems, min/max bands, hover      */
  /* ------------------------------------------------------------------ */

  function niceTicks(a, b, n) {
    var span = b - a, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = n / span * step;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var t = [], s = Math.ceil(a / step) * step;
    for (var x = s; x <= b + step * 1e-9; x += step) t.push(Math.abs(x) < step * 1e-9 ? 0 : x);
    return t;
  }

  function Plot(host, o) {
    this.o = Object.assign({ xlog: true, ylog: false, height: 300, xunit: 'Hz', yunit: '', ylabel: '', xlabel: 'Frequency' }, o || {});
    this.host = host;
    this.legend = el('div', { class: 'emi-legend' });
    this.wrap = el('div', { class: 'emi-plot-canvas' });
    this.canvas = el('canvas', { role: 'img', 'aria-label': this.o.title || 'plot' });
    this.tip = el('div', { class: 'emi-tip', hidden: '' });
    this.wrap.appendChild(this.canvas); this.wrap.appendChild(this.tip);
    host.appendChild(this.legend); host.appendChild(this.wrap);
    this.hidden = {};
    this.data = null;
    var self = this;
    this.canvas.addEventListener('mousemove', function (e) { self.hover(e); });
    this.canvas.addEventListener('mouseleave', function () { self.hoverX = null; self.tip.hidden = true; self.draw(); });
    var touch = function (e) { if (e.touches[0]) { self.hover(e.touches[0]); } };
    this.canvas.addEventListener('touchstart', touch, { passive: true });
    this.canvas.addEventListener('touchmove', touch, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(function () { self.draw(); }).observe(this.wrap);
  }
  Plot.prototype.set = function (d) { this.data = d; this.renderLegend(); this.draw(); };
  Plot.prototype.renderLegend = function () {
    var self = this, d = this.data;
    this.legend.innerHTML = '';
    if (!d) return;
    d.series.forEach(function (s) {
      if (s.nolegend) return;
      var b = el('button', { type: 'button', class: 'emi-leg' + (self.hidden[s.name] ? ' off' : ''), 'aria-pressed': self.hidden[s.name] ? 'false' : 'true', title: 'Show or hide' });
      var sw = el('span', { class: 'emi-sw' + (s.dash ? ' dash' : '') + (s.type === 'stem' ? ' stem' : '') });
      sw.style.setProperty('--c', s.color);
      b.appendChild(sw); b.appendChild(document.createTextNode(s.name));
      b.addEventListener('click', function () { self.hidden[s.name] = !self.hidden[s.name]; self.renderLegend(); self.draw(); });
      self.legend.appendChild(b);
    });
    (d.legendExtra || []).forEach(function (x) {
      var sp = el('span', { class: 'emi-leg static' });
      var sw = el('span', { class: 'emi-sw' + (x.dash ? ' dash' : '') + (x.box ? ' box' : '') }); sw.style.setProperty('--c', x.color);
      sp.appendChild(sw); sp.appendChild(document.createTextNode(x.name));
      self.legend.appendChild(sp);
    });
  };
  Plot.prototype.ranges = function () {
    var d = this.data, o = this.o, self = this;
    var xr = d.xr ? d.xr.slice() : null, yr = d.yr ? d.yr.slice() : null;
    if (!xr || !yr) {
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      d.series.forEach(function (s) {
        if (self.hidden[s.name]) return;
        var ys = s.y || s.max, yl = s.y || s.min;
        for (var i = 0; i < s.x.length; i++) {
          var x = s.x[i]; if (o.xlog && !(x > 0)) continue;
          if (xr && (x < xr[0] || x > xr[1])) continue;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x);
          var a = ys[i], b = yl[i];
          if (isFinite(a) && (!o.ylog || a > 0)) { y1 = Math.max(y1, a); y0 = Math.min(y0, a); }
          if (isFinite(b) && (!o.ylog || b > 0)) { y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
        }
      });
      (d.hlines || []).forEach(function (h) { if (d.yIncludeLines) { y0 = Math.min(y0, h.y); y1 = Math.max(y1, h.y); } });
      if (!xr) xr = [x0, x1];
      if (!yr) {
        if (!isFinite(y0)) { y0 = 0; y1 = 1; }
        if (o.ylog) { y0 = Math.pow(10, Math.floor(Math.log10(y0))); y1 = Math.pow(10, Math.ceil(Math.log10(y1))); }
        else {
          var pad = (y1 - y0) * 0.08 || Math.abs(y1) * 0.1 || 1;
          y0 -= pad; y1 += pad;
          if (d.yMin !== undefined) y0 = Math.max(y0, d.yMin);
          if (d.yZero && y0 > 0) y0 = 0;
        }
        yr = [y0, y1];
      }
    }
    return { xr: xr, yr: yr };
  };
  Plot.prototype.draw = function () {
    var d = this.data, o = this.o;
    var w = this.wrap.clientWidth; if (!w || !d) return;
    var h = o.height, dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.height = h + 'px';
    var c = this.canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var th = theme(); this.th = th;
    c.clearRect(0, 0, w, h);
    var L = 58, R = 14, T = 10, B = 40, pw = w - L - R, ph = h - T - B;
    var rg = this.ranges(), xr = rg.xr, yr = rg.yr;
    var lx0 = o.xlog ? Math.log10(xr[0]) : xr[0], lx1 = o.xlog ? Math.log10(xr[1]) : xr[1];
    var ly0 = o.ylog ? Math.log10(yr[0]) : yr[0], ly1 = o.ylog ? Math.log10(yr[1]) : yr[1];
    function X(x) { return L + ((o.xlog ? Math.log10(x) : x) - lx0) / (lx1 - lx0) * pw; }
    function Y(y) { return T + ph - ((o.ylog ? Math.log10(Math.max(y, 1e-300)) : y) - ly0) / (ly1 - ly0) * ph; }
    this.geo = { L: L, R: R, T: T, B: B, pw: pw, ph: ph, X: X, Y: Y, xr: xr, yr: yr, lx0: lx0, lx1: lx1 };
    c.font = '11px system-ui, -apple-system, Segoe UI, sans-serif';

    // shaded rectangles (bands) behind everything
    (d.rects || []).forEach(function (r) {
      var xa = X(Math.max(r.x0, xr[0])), xb = X(Math.min(r.x1, xr[1]));
      if (xb <= xa) return;
      var ya = r.y1 === undefined ? T : Y(Math.min(r.y1, yr[1])), yb = r.y0 === undefined ? T + ph : Y(Math.max(r.y0, yr[0]));
      c.fillStyle = r.color || th.band; c.fillRect(xa, ya, xb - xa, yb - ya);
      if (r.label) { c.fillStyle = th.muted; c.textAlign = 'center'; c.fillText(r.label, (xa + xb) / 2, T + 11); }
    });

    // grid + ticks
    c.strokeStyle = th.grid; c.lineWidth = 1; c.fillStyle = th.muted; c.textAlign = 'center';
    var xt = [];
    if (o.xlog) {
      for (var e = Math.floor(lx0); e <= Math.ceil(lx1); e++) {
        [1, 2, 5].forEach(function (m) { var v = m * Math.pow(10, e); if (v >= xr[0] * 0.999 && v <= xr[1] * 1.001) xt.push([v, m === 1]); });
      }
    } else niceTicks(xr[0], xr[1], Math.max(3, Math.floor(pw / 90))).forEach(function (v) { xt.push([v, true]); });
    var lastLab = -1e9;
    xt.forEach(function (t) {
      var px = Math.round(X(t[0])) + 0.5;
      c.strokeStyle = th.grid; c.beginPath(); c.moveTo(px, T); c.lineTo(px, T + ph); c.stroke();
      if (t[1] || pw > 520) {
        var lab = eng(t[0], o.xunit, 2).replace(' ', '\u2009'), tw = c.measureText(lab).width;
        if (px - tw / 2 > lastLab + 6) { c.fillStyle = th.muted; c.fillText(lab, px, T + ph + 15); lastLab = px + tw / 2; }
      }
    });
    var yt = [];
    if (o.ylog) { for (var ey = Math.floor(ly0); ey <= Math.ceil(ly1); ey++) { var vy = Math.pow(10, ey); if (vy >= yr[0] * 0.999 && vy <= yr[1] * 1.001) yt.push(vy); } }
    else yt = niceTicks(yr[0], yr[1], Math.max(3, Math.floor(ph / 45)));
    c.textAlign = 'right';
    yt.forEach(function (v) {
      var py = Math.round(Y(v)) + 0.5;
      c.strokeStyle = th.grid; c.beginPath(); c.moveTo(L, py); c.lineTo(L + pw, py); c.stroke();
      c.fillStyle = th.muted; c.fillText(o.ylog ? eng(v, o.yunit, 2) : fix(v, 3), L - 6, py + 4);
    });
    // axis lines
    c.strokeStyle = th.axis; c.beginPath(); c.moveTo(L + 0.5, T); c.lineTo(L + 0.5, T + ph); c.lineTo(L + pw, T + ph + 0.5); c.stroke();
    c.fillStyle = th.muted; c.textAlign = 'center'; c.fillText(o.xlabel + (o.xunit && o.xlabel ? '' : ''), L + pw / 2, h - 6);
    c.save(); c.translate(13, T + ph / 2); c.rotate(-Math.PI / 2); c.fillText(o.ylabel, 0, 0); c.restore();

    c.save(); c.beginPath(); c.rect(L, T, pw, ph); c.clip();
    // vertical markers
    (d.vlines || []).forEach(function (v) {
      if (v.x < xr[0] || v.x > xr[1]) return;
      var px = Math.round(X(v.x)) + 0.5;
      c.strokeStyle = v.color || th.muted; c.setLineDash([3, 3]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(px, T); c.lineTo(px, T + ph); c.stroke(); c.setLineDash([]);
      if (v.label) {
        var right = px + c.measureText(v.label).width + 6 > L + pw;
        c.fillStyle = v.color || th.muted; c.textAlign = right ? 'right' : 'left';
        c.fillText(v.label, right ? px - 3 : px + 3, T + ph - 6 - (v.row || 0) * 13);
      }
    });
    // series
    var self = this;
    d.series.forEach(function (s) {
      if (self.hidden[s.name]) return;
      c.strokeStyle = s.color; c.fillStyle = s.color; c.lineWidth = s.width || 2; c.setLineDash(s.dash ? [6, 4] : []);
      var n = s.x.length, i;
      if (s.type === 'stem') {
        // keep the highest line in each pixel column
        var base = Y(Math.max(yr[0], s.floor === undefined ? yr[0] : s.floor)), col = {}, keys = [];
        for (i = 0; i < n; i++) {
          if (s.x[i] < xr[0] || s.x[i] > xr[1]) continue;
          var px2 = Math.round(X(s.x[i]));
          if (col[px2] === undefined) { col[px2] = s.y[i]; keys.push(px2); } else if (s.y[i] > col[px2]) col[px2] = s.y[i];
        }
        c.lineWidth = keys.length < pw / 5 ? 2 : 1; c.globalAlpha = s.alpha || 1; c.beginPath();
        keys.forEach(function (k) { c.moveTo(k + 0.5, base); c.lineTo(k + 0.5, Y(col[k])); });
        c.stroke(); c.globalAlpha = 1;
      } else if (s.type === 'band') {
        c.globalAlpha = 0.25; c.beginPath();
        for (i = 0; i < n; i++) { var yy = Y(s.max[i]); if (i === 0) c.moveTo(X(s.x[i]), yy); else c.lineTo(X(s.x[i]), yy); }
        for (i = n - 1; i >= 0; i--) c.lineTo(X(s.x[i]), Y(s.min[i]));
        c.closePath(); c.fill(); c.globalAlpha = 1;
        c.lineWidth = 1.5; c.beginPath();
        // the min/max envelope edges show spikes; draw the max edge and the min edge
        for (i = 0; i < n; i++) { var y2 = Y(s.max[i]); if (i === 0) c.moveTo(X(s.x[i]), y2); else c.lineTo(X(s.x[i]), y2); }
        c.stroke(); c.beginPath();
        for (i = 0; i < n; i++) { var y3 = Y(s.min[i]); if (i === 0) c.moveTo(X(s.x[i]), y3); else c.lineTo(X(s.x[i]), y3); }
        c.stroke();
      } else if (s.type === 'seg') {
        // horizontal segments [{x0,x1,y}]
        s.segs.forEach(function (g) {
          if (g.y === null || g.y === undefined) return;
          c.beginPath(); c.moveTo(X(Math.max(g.x0, xr[0])), Y(g.y)); c.lineTo(X(Math.min(g.x1, xr[1])), Y(g.y)); c.stroke();
        });
      } else if (s.type === 'dots') {
        for (i = 0; i < n; i++) { if (!isFinite(s.y[i])) continue; c.beginPath(); c.arc(X(s.x[i]), Y(s.y[i]), 2.2, 0, 2 * Math.PI); c.fill(); }
      } else {
        c.beginPath(); var pen = false;
        for (i = 0; i < n; i++) {
          var yv = s.y[i]; if (!isFinite(yv) || (o.ylog && yv <= 0)) { pen = false; continue; }
          var px3 = X(s.x[i]), py3 = Y(yv);
          if (!pen) { c.moveTo(px3, py3); pen = true; } else c.lineTo(px3, py3);
        }
        c.stroke();
      }
      c.setLineDash([]);
    });
    // horizontal lines
    (d.hlines || []).forEach(function (hl) {
      if (hl.y < yr[0] || hl.y > yr[1]) return;
      var py = Math.round(Y(hl.y)) + 0.5;
      c.strokeStyle = hl.color || th.limit; c.lineWidth = hl.width || 1.5; c.setLineDash(hl.dash ? [6, 4] : []);
      c.beginPath(); c.moveTo(L, py); c.lineTo(L + pw, py); c.stroke(); c.setLineDash([]);
      if (hl.label) { c.fillStyle = th.text; c.textAlign = 'right'; c.fillText(hl.label, L + pw - 4, py - 5); }
    });
    // crosshair
    if (this.hoverX !== null && this.hoverX !== undefined) {
      c.strokeStyle = th.axis; c.lineWidth = 1;
      c.beginPath(); c.moveTo(this.hoverX + 0.5, T); c.lineTo(this.hoverX + 0.5, T + ph); c.stroke();
      (this.hoverPts || []).forEach(function (p) {
        c.fillStyle = p.color; c.strokeStyle = th.surface; c.lineWidth = 2;
        c.beginPath(); c.arc(p.px, p.py, 4, 0, 2 * Math.PI); c.fill(); c.stroke();
      });
    }
    c.restore();
  };
  function nearest(xs, x) {
    var lo = 0, hi = xs.length - 1;
    if (hi < 0) return -1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (xs[m] < x) lo = m; else hi = m; }
    return Math.abs(xs[lo] - x) <= Math.abs(xs[hi] - x) ? lo : hi;
  }
  Plot.prototype.hover = function (e) {
    var g = this.geo, d = this.data, o = this.o, self = this;
    if (!g || !d) return;
    var r = this.canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (mx < g.L || mx > g.L + g.pw) { this.hoverX = null; this.tip.hidden = true; this.draw(); return; }
    var lx = g.lx0 + (mx - g.L) / g.pw * (g.lx1 - g.lx0), x = o.xlog ? Math.pow(10, lx) : lx;
    var rows = [], pts = [];
    d.series.forEach(function (s) {
      if (self.hidden[s.name] || s.type === 'seg' || s.nohover) return;
      var i;
      if (s.type === 'stem') {
        // the highest line within ±3 px
        var lo = o.xlog ? Math.pow(10, g.lx0 + (mx - 3 - g.L) / g.pw * (g.lx1 - g.lx0)) : x, hi = o.xlog ? Math.pow(10, g.lx0 + (mx + 3 - g.L) / g.pw * (g.lx1 - g.lx0)) : x;
        var a = nearest(s.x, lo), b = nearest(s.x, hi); i = a;
        for (var k = a; k <= b; k++) if (s.y[k] > s.y[i]) i = k;
      } else i = nearest(s.x, x);
      if (i < 0) return;
      var yv = s.type === 'band' ? s.max[i] : s.y[i];
      if (!isFinite(yv)) return;
      var txt = s.type === 'band' ? (s.min[i] === s.max[i] ? s.fmt(yv) : s.fmt(s.min[i]) + ' … ' + s.fmt(s.max[i])) : (s.fmt ? s.fmt(yv) : fix(yv, 4));
      rows.push('<div><span class="emi-sw" style="--c:' + s.color + '"></span>' + esc(s.name) + ': <b>' + esc(txt) + '</b>' + (s.type === 'stem' ? ' <span class="emi-muted">@ ' + esc(eng(s.x[i], o.xunit, 4)) + '</span>' : '') + '</div>');
      pts.push({ px: g.X(s.x[i]), py: g.Y(yv), color: s.color });
    });
    if (d.hoverExtra) { var ex = d.hoverExtra(x); if (ex) rows.push('<div class="emi-muted">' + ex + '</div>'); }
    this.hoverX = mx; this.hoverPts = pts;
    this.tip.innerHTML = '<div class="emi-tip-x">' + esc(eng(x, o.xunit, 4)) + '</div>' + rows.join('');
    this.tip.hidden = false;
    var tw = this.tip.offsetWidth, left = mx + 14;
    if (left + tw > this.wrap.clientWidth) left = mx - tw - 14;
    this.tip.style.left = Math.max(0, left) + 'px';
    this.tip.style.top = Math.max(0, Math.min(my - 20, o.height - this.tip.offsetHeight)) + 'px';
    this.draw();
  };

  /* ------------------------------------------------------------------ */
  /* Parameter panel                                                     */
  /* ------------------------------------------------------------------ */

  var BLOCKS = [
    { id: 'src', name: 'Supply', title: 'DC input (battery)' },
    { id: 'lisn', name: 'LISN', title: 'CISPR 25 artificial network (LISN)' },
    { id: 'cab', name: 'Cable', title: 'Harness between the LISN and the EUT' },
    { id: 'tvs', name: 'TVS', title: 'TVS diode across the input' },
    { id: 'cmc', name: 'CMC', title: 'Common mode choke' },
    { id: 'cx', name: 'X cap', title: 'X capacitor (line to line)' },
    { id: 'cy', name: 'Y caps', title: 'Y capacitors (each line to chassis)' },
    { id: 'pi', name: 'Pi', title: 'Pi filter' },
    { id: 'c1', name: 'C1', title: 'Pi filter input capacitor' },
    { id: 'l1', name: 'L+', title: 'Pi filter inductor, + line' },
    { id: 'l2', name: 'L−', title: 'Pi filter inductor, return line' },
    { id: 'c2', name: 'C2', title: 'Pi filter output capacitor' },
    { id: 'cd', name: 'Cd', title: 'Damping bulk capacitor' },
    { id: 'ld', name: 'Load', title: 'Switching converter load' },
    { id: 'ts', name: 'Test', title: 'Limits and transient tests' }
  ];

  function sliderPos(p, v) {
    var lo = p.min, hi = p.max;
    if (p.log && lo > 0) return Math.round(1000 * (Math.log(Math.max(v, lo)) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)));
    return Math.round(1000 * (v - lo) / (hi - lo));
  }
  function sliderVal(p, s) {
    var lo = p.min, hi = p.max, v;
    if (p.log && lo > 0) v = Math.exp(Math.log(lo) + (Math.log(hi) - Math.log(lo)) * s / 1000);
    else v = lo + (hi - lo) * s / 1000;
    // round to 3 significant digits so values stay readable
    if (v !== 0) { var m = Math.pow(10, Math.floor(Math.log10(Math.abs(v))) - 2); v = Math.round(v / m) * m; }
    return +v.toPrecision(12);
  }
  function fmtParam(p, v) {
    if (p.unit === '%' || p.unit === 'dB' || p.unit === '' || p.unit === 'V' && Math.abs(v) >= 1 || p.unit === 'A' && Math.abs(v) >= 1) return fix(v, 4);
    var s = eng(v, '#', 4);
    return s.replace(' ', '').replace('#', '');
  }

  /* ------------------------------------------------------------------ */
  /* App                                                                 */
  /* ------------------------------------------------------------------ */

  function App(root) {
    this.root = root;
    this.P = E.defaults();
    try {
      var saved = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (saved) Object.keys(saved).forEach(function (k) { if (E.PARAM_BY_ID[k]) this.P[k] = saved[k]; }, this);
      // designs saved before the output-voltage mode keep the current and duty they had
      if (saved && saved['ld.mode'] === undefined && (saved['ld.i'] !== undefined || saved['ld.d'] !== undefined)) this.P['ld.mode'] = 'in';
    } catch (e) { /* private mode */ }
    E.resolveLoad(this.P);
    this.block = 'cmc';
    this.tab = 'spectrum';
    this.ac = null; this.tr = null;
    this.inputs = {};
    this.build();
    this.startWorker();
    this.changed(true);
  }

  App.prototype.build = function () {
    var self = this, r = this.root;
    r.innerHTML = '';
    // toolbar
    this.status = el('span', { class: 'emi-status', role: 'status', 'aria-live': 'polite' });
    var bar = el('div', { class: 'emi-bar' }, [
      el('div', { class: 'emi-bar-title' }, [el('strong', { text: 'EMI filter simulator' }), this.status]),
      el('div', { class: 'emi-bar-btns' }, [
        el('button', { type: 'button', class: 'emi-btn', text: 'Reset', title: 'Back to the default design', onclick: function () { self.reset(); } }),
        el('button', { type: 'button', class: 'emi-btn', text: 'SPICE netlist', onclick: function () { self.showTab('spice'); self.scrollToPlots(); } }),
        (this.fsBtn = el('button', { type: 'button', class: 'emi-btn', text: 'Full screen', 'aria-pressed': 'false', onclick: function () { self.fullscreen(); } }))
      ])
    ]);
    r.appendChild(bar);

    // schematic + enable chips
    this.sch = el('div', { class: 'emi-sch', 'aria-label': 'Schematic. Click a part to edit it.' });
    r.appendChild(this.sch);
    r.appendChild(el('details', { class: 'emi-schhelp' }, [
      el('summary', { text: 'What is RX 50 Ω?' }),
      el('p', { html: 'RX is the EMI receiver (or spectrum analyser). In a CISPR 25 test each supply wire goes through an artificial network (AN, also called a LISN) to the ground plane. The network gives the wire a fixed impedance of 50 Ω ∥ 5 µH, and the receiver’s 50 Ω input sits on its measurement port. The noise is the voltage across that 50 Ω, in dBµV, and that is what every spectrum and CISPR 25 plot here shows. RX+ is the positive wire, RX− the return.' })
    ]));
    this.chips = el('div', { class: 'emi-chips', role: 'group', 'aria-label': 'Enable or disable parts' });
    r.appendChild(this.chips);

    // verdict row
    this.verdict = el('div', { class: 'emi-verdict' });
    r.appendChild(this.verdict);

    var grid = el('div', { class: 'emi-grid' });
    r.appendChild(grid);

    // parameters
    var side = el('div', { class: 'emi-side' });
    this.blkTabs = el('div', { class: 'emi-blk-tabs', role: 'tablist', 'aria-label': 'Part' });
    BLOCKS.forEach(function (b) {
      var t = el('button', { type: 'button', role: 'tab', class: 'emi-blk-tab', 'data-blk': b.id, text: b.name, title: b.title, onclick: function () { self.selectBlock(b.id); } });
      self.blkTabs.appendChild(t);
    });
    side.appendChild(this.blkTabs);
    this.panel = el('div', { class: 'emi-panel', role: 'tabpanel' });
    side.appendChild(this.panel);
    grid.appendChild(side);

    // plots
    var main = el('div', { class: 'emi-main' });
    this.mainEl = main;
    var TABS = [
      ['spectrum', 'Spectrum (FFT)'], ['cispr', 'CISPR 25'], ['atten', 'Attenuation'], ['comp', 'Components'],
      ['tran', 'Transients'], ['stab', 'Stability'], ['ripple', 'Ripple'], ['check', 'Design check'], ['spice', 'SPICE']
    ];
    this.plotTabs = el('div', { class: 'emi-plot-tabs', role: 'tablist', 'aria-label': 'Results' });
    this.pages = {};
    TABS.forEach(function (t) {
      var b = el('button', { type: 'button', role: 'tab', class: 'emi-plot-tab', 'data-tab': t[0], text: t[1], onclick: function () { self.showTab(t[0]); } });
      self.plotTabs.appendChild(b);
      var pg = el('div', { class: 'emi-page', 'data-page': t[0], role: 'tabpanel', hidden: '' });
      self.pages[t[0]] = pg;
      main.appendChild(pg);
    });
    main.insertBefore(this.plotTabs, main.firstChild);
    grid.appendChild(main);

    this.buildPages();
    this.selectBlock(this.block);
    this.showTab(this.tab);
    this.drawSchematic();
    this.renderChips();

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && self.root.classList.contains('emi-full')) self.fullscreen(); });
    // Series colours are picked per mode, so a mode switch re-renders the data.
    function retheme() { if (self.ac) self.renderAC(); if (self.tr) self.renderTran(); self.redrawAll(); }
    var mo = new MutationObserver(retheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode', 'data-bs-theme'] });
    if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', retheme); }
  };

  App.prototype.scrollToPlots = function () { if (!this.root.classList.contains('emi-full')) this.mainEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  App.prototype.fullscreen = function () {
    var on = !this.root.classList.contains('emi-full');
    this.root.classList.toggle('emi-full', on);
    document.documentElement.classList.toggle('emi-noscroll', on);
    this.fsBtn.textContent = on ? 'Exit full screen' : 'Full screen';
    this.fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    this.redrawAll();
  };

  App.prototype.reset = function () {
    this.P = E.defaults();
    try { localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
    this.selectBlock(this.block);
    this.changed(true);
  };

  /* ---------- blocks and parameter rows ---------- */

  App.prototype.selectBlock = function (id) {
    var self = this;
    this.block = id;
    Array.prototype.forEach.call(this.blkTabs.children, function (b) {
      var on = b.getAttribute('data-blk') === id;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
    var blk = BLOCKS.filter(function (b) { return b.id === id; })[0];
    this.panel.innerHTML = '';
    this.inputs = {};
    this.panel.appendChild(el('div', { class: 'emi-panel-title', text: blk.title }));
    E.PARAMS.filter(function (p) { return p.blk === id; }).forEach(function (p) { self.panel.appendChild(self.paramRow(p)); });
    this.derivedEl = el('div', { class: 'emi-derived' });
    this.panel.appendChild(this.derivedEl);
    this.renderDerived();
    this.drawSchematic();
  };

  App.prototype.paramRow = function (p) {
    var self = this, v = this.P[p.id], row = el('div', { class: 'emi-row' + (p.type === 'bool' ? ' emi-row-bool' : '') });
    var lid = 'emi-' + p.id.replace('.', '-');
    var lab = el('label', { for: lid, class: 'emi-lab' }, [p.label]);
    if (p.help) { lab.appendChild(el('span', { class: 'emi-help', title: p.help, 'aria-label': p.help, text: '?' })); }
    if (p.type === 'bool') {
      var cb = el('input', { type: 'checkbox', id: lid, class: 'emi-switch', role: 'switch' });
      cb.checked = !!v;
      cb.addEventListener('change', function () { self.set(p.id, cb.checked); });
      row.appendChild(cb); row.appendChild(lab);
      this.inputs[p.id] = { cb: cb };
      return row;
    }
    if (p.type === 'select') {
      var sel = el('select', { id: lid, class: 'emi-select' });
      p.options.forEach(function (o) { var op = el('option', { value: o[0], text: o[1] }); if (String(v) === o[0]) op.selected = true; sel.appendChild(op); });
      sel.addEventListener('change', function () { self.set(p.id, sel.value); });
      row.appendChild(lab); row.appendChild(sel);
      this.inputs[p.id] = { sel: sel };
      return row;
    }
    var txt = el('input', { type: 'text', id: lid, class: 'emi-num', inputmode: 'decimal', spellcheck: 'false', autocomplete: 'off', value: fmtParam(p, v) });
    // in output mode the input current and duty are worked out; in input mode Vout, Iout and η are unused
    var out = this.P['ld.mode'] === 'out', locked = (out && (p.id === 'ld.i' || p.id === 'ld.d')) || (!out && /^ld\.(vo|io|eff)$/.test(p.id));
    if (locked) { row.classList.add('emi-row-locked'); lab.appendChild(el('span', { class: 'emi-lock', text: out ? ' (worked out)' : ' (not used)' })); }
    var unit = el('span', { class: 'emi-unit', text: p.unit === 'Ω' || p.unit ? p.unit : '' });
    var rng = el('input', { type: 'range', min: '0', max: '1000', step: '1', class: 'emi-range', 'aria-label': p.label, value: String(sliderPos(p, v)) });
    function commit() {
      var x = parseSI(txt.value);
      if (!isFinite(x)) { txt.classList.add('bad'); return; }
      txt.classList.remove('bad');
      x = Math.min(Math.max(x, p.min), p.max);
      txt.value = fmtParam(p, x);
      rng.value = String(sliderPos(p, x));
      self.set(p.id, x);
    }
    txt.addEventListener('change', commit);
    txt.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') commit();
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        var s = Math.min(1000, Math.max(0, sliderPos(p, self.P[p.id]) + (e.key === 'ArrowUp' ? 10 : -10)));
        var y = sliderVal(p, s); txt.value = fmtParam(p, y); rng.value = String(s); self.set(p.id, y);
      }
    });
    rng.addEventListener('input', function () {
      var y = sliderVal(p, +rng.value);
      txt.value = fmtParam(p, y); txt.classList.remove('bad');
      self.set(p.id, y);
    });
    row.appendChild(lab);
    row.appendChild(el('div', { class: 'emi-inp' }, [txt, unit]));
    row.appendChild(rng);
    if (locked) { txt.disabled = true; rng.disabled = true; }
    this.inputs[p.id] = { txt: txt, rng: rng };
    return row;
  };

  App.prototype.set = function (id, v) {
    this.P[id] = v;
    E.resolveLoad(this.P);
    if (id === 'ld.mode') this.selectBlock(this.block);
    var self0 = this;
    ['ld.i', 'ld.d'].forEach(function (k) { var q = self0.inputs[k]; if (q && q.txt && q.txt.disabled) { q.txt.value = fmtParam(E.PARAM_BY_ID[k], self0.P[k]); q.rng.value = String(sliderPos(E.PARAM_BY_ID[k], self0.P[k])); } });
    try {
      var d = E.defaults(), diff = {}, P = this.P;
      Object.keys(P).forEach(function (k) { if (P[k] !== d[k]) diff[k] = P[k]; });
      localStorage.setItem(STORE, JSON.stringify(diff));
    } catch (e) { /* ignore */ }
    if (/\.en$|cx\.pos|lisn\.ret|tvs\.dir/.test(id)) { this.drawSchematic(); this.renderChips(); }
    this.changed(false);
  };

  // Sets many values at once (used by the playground's "Open in the detailed simulator").
  App.prototype.applyMany = function (map) {
    var P = this.P;
    Object.keys(map).forEach(function (k) {
      var p = E.PARAM_BY_ID[k], v = map[k];
      if (!p) return;
      if (typeof v === 'number' && p.min !== undefined) v = Math.min(Math.max(v, p.min), p.max);
      P[k] = v;
    });
    E.resolveLoad(P);
    try {
      var d = E.defaults(), diff = {};
      Object.keys(P).forEach(function (k) { if (P[k] !== d[k]) diff[k] = P[k]; });
      localStorage.setItem(STORE, JSON.stringify(diff));
    } catch (e) { /* ignore */ }
    this.selectBlock(this.block);
    this.renderChips();
    this.changed(true);
  };

  /* ---------- enable chips ---------- */

  var CHIPS = [['cab.en', 'Cable'], ['tvs.en', 'TVS'], ['cmc.en', 'CMC filter'], ['cx.en', 'X cap'], ['cy.en', 'Y caps'], ['pi.en', 'Pi filter'], ['c1.en', 'C1'], ['l1.en', 'L+'], ['l2.en', 'L−'], ['c2.en', 'C2'], ['cd.en', 'Cd']];
  App.prototype.renderChips = function () {
    var self = this, P = this.P;
    this.chips.innerHTML = '';
    CHIPS.forEach(function (c) {
      var on = !!P[c[0]], parentOff = (/^c[xy]\./.test(c[0]) && !P['cmc.en']) || (/^(c1|l1|l2|c2|cd)\./.test(c[0]) && !P['pi.en']);
      var b = el('button', { type: 'button', class: 'emi-chip' + (on ? ' on' : '') + (parentOff ? ' parent-off' : ''), 'aria-pressed': on ? 'true' : 'false', title: parentOff ? 'Its block is off, so this part is bypassed too' : (on ? 'Click to remove' : 'Click to add') }, [el('span', { class: 'emi-chip-dot' }), c[1]]);
      b.addEventListener('click', function () {
        self.set(c[0], !self.P[c[0]]);
        if (self.inputs[c[0]] && self.inputs[c[0]].cb) self.inputs[c[0]].cb.checked = self.P[c[0]];
      });
      self.chips.appendChild(b);
    });
  };

  /* ---------- schematic ---------- */

  App.prototype.drawSchematic = function () {
    var P = this.P, sel = this.block, self = this;
    var cmcOn = P['cmc.en'], piOn = P['pi.en'];
    var on = {
      cab: P['cab.en'], tvs: P['tvs.en'], cmc: cmcOn, cx: cmcOn && P['cx.en'], cy: cmcOn && P['cy.en'],
      pi: piOn, c1: piOn && P['c1.en'], l1: piOn && P['l1.en'], l2: piOn && P['l2.en'], c2: piOn && P['c2.en'], cd: piOn && P['cd.en']
    };
    var TY = 52, BY = 188;
    function g(id, inner, title) {
      var cls = 'emi-part' + (on[id] === false ? ' off' : '') + (sel === id ? ' sel' : '');
      return '<g class="' + cls + '" data-blk="' + id + '" tabindex="0" role="button" aria-label="' + esc(title) + (on[id] === false ? ' (off)' : '') + '"><title>' + esc(title) + '</title>' + inner + '</g>';
    }
    function capV(x, y0, y1, label, elec) {
      var m = (y0 + y1) / 2;
      var s = '<line x1="' + x + '" y1="' + y0 + '" x2="' + x + '" y2="' + (m - 5) + '"/><line x1="' + x + '" y1="' + (m + 5) + '" x2="' + x + '" y2="' + y1 + '"/>';
      s += '<line class="pl" x1="' + (x - 13) + '" y1="' + (m - 5) + '" x2="' + (x + 13) + '" y2="' + (m - 5) + '"/>';
      if (elec) s += '<path class="pl" d="M' + (x - 13) + ' ' + (m + 8) + ' Q' + x + ' ' + (m + 1) + ' ' + (x + 13) + ' ' + (m + 8) + '" fill="none"/><text class="sm" x="' + (x - 20) + '" y="' + (m - 8) + '">+</text>';
      else s += '<line class="pl" x1="' + (x - 13) + '" y1="' + (m + 5) + '" x2="' + (x + 13) + '" y2="' + (m + 5) + '"/>';
      s += '<rect class="hit" x="' + (x - 18) + '" y="' + y0 + '" width="36" height="' + (y1 - y0) + '"/>';
      s += '<text class="lbl" x="' + (x + 16) + '" y="' + (m + 4) + '">' + label + '</text>';
      return s;
    }
    function coil(x0, x1, y, up) {
      var n = 4, w = (x1 - x0) / n, d = 'M' + x0 + ' ' + y;
      for (var i = 0; i < n; i++) d += ' a' + (w / 2) + ' ' + (w / 2) + ' 0 0 ' + (up ? 1 : 0) + ' ' + w + ' 0';
      return '<rect class="mask" x="' + (x0 + 1) + '" y="' + (y - 3) + '" width="' + (x1 - x0 - 2) + '" height="6"/><path class="pl" d="' + d + '" fill="none"/>';
    }
    function gnd(x, y) { return '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + 8) + '"/><line x1="' + (x - 10) + '" y1="' + (y + 8) + '" x2="' + (x + 10) + '" y2="' + (y + 8) + '"/><line x1="' + (x - 6) + '" y1="' + (y + 12) + '" x2="' + (x + 6) + '" y2="' + (y + 12) + '"/><line x1="' + (x - 2) + '" y1="' + (y + 16) + '" x2="' + (x + 2) + '" y2="' + (y + 16) + '"/>'; }

    var s = '<svg viewBox="0 0 920 250" class="emi-svg" xmlns="http://www.w3.org/2000/svg">';
    // rails
    s += '<line class="rail" x1="40" y1="' + TY + '" x2="830" y2="' + TY + '"/><line class="rail" x1="40" y1="' + BY + '" x2="830" y2="' + BY + '"/>';
    s += '<text class="rl" x="4" y="' + (TY + 4) + '">+</text><text class="rl" x="6" y="' + (BY + 4) + '">−</text>';
    // battery
    s += g('src', '<line x1="40" y1="' + TY + '" x2="40" y2="108"/><line class="pl" x1="26" y1="108" x2="54" y2="108"/><line class="pl" x1="33" y1="118" x2="47" y2="118"/><line class="pl" x1="26" y1="128" x2="54" y2="128"/><line class="pl" x1="33" y1="138" x2="47" y2="138"/><line x1="40" y1="138" x2="40" y2="' + BY + '"/>' + gnd(40, BY) + '<rect class="hit" x="18" y="' + TY + '" width="44" height="' + (BY - TY) + '"/><text class="lbl" x="58" y="126">' + esc(eng(P['src.vin'], 'V', 3)) + '</text>', 'DC input');
    // LISN
    var lisn = '<rect class="mask box" x="98" y="' + (TY - 16) + '" width="66" height="32" rx="4"/><text class="bx" x="131" y="' + (TY + 4) + '">AN ' + esc(eng(P['lisn.l'], 'H', 2)) + '</text>';
    lisn += '<line x1="131" y1="' + (TY + 16) + '" x2="131" y2="' + (TY + 34) + '"/><text class="sm" x="137" y="' + (TY + 32) + '">RX+ 50 Ω</text>';
    if (P['lisn.ret'] !== 'local') {
      lisn += '<rect class="mask box" x="98" y="' + (BY - 16) + '" width="66" height="32" rx="4"/><text class="bx" x="131" y="' + (BY + 4) + '">AN</text>';
      lisn += '<line x1="131" y1="' + (BY - 16) + '" x2="131" y2="' + (BY - 34) + '"/><text class="sm" x="137" y="' + (BY - 26) + '">RX− 50 Ω</text>';
    } else lisn += '<text class="sm" x="104" y="' + (BY + 22) + '">return grounded at EUT</text>';
    lisn += '<rect class="hit" x="94" y="' + (TY - 20) + '" width="74" height="' + (BY - TY + 40) + '"/>';
    s += g('lisn', lisn, 'LISN (CISPR 25 artificial network)');
    // cable
    var cab = '<rect class="mask box dashbox" x="190" y="' + (TY - 12) + '" width="54" height="24" rx="12"/><rect class="mask box dashbox" x="190" y="' + (BY - 12) + '" width="54" height="24" rx="12"/><text class="sm" x="217" y="' + (TY + 4) + '" text-anchor="middle">R L</text><text class="sm" x="217" y="' + (BY + 4) + '" text-anchor="middle">R L</text><text class="lbl" x="217" y="' + ((TY + BY) / 2 + 4) + '" text-anchor="middle">cable</text><rect class="hit" x="186" y="' + (TY - 16) + '" width="62" height="' + (BY - TY + 32) + '"/>';
    s += g('cab', cab, 'Cable');
    // TVS across the input: cathode to the + line
    var tm = (TY + BY) / 2, tv = '<line x1="270" y1="' + TY + '" x2="270" y2="' + (tm - 10) + '"/><line x1="270" y1="' + (tm + 10) + '" x2="270" y2="' + BY + '"/>';
    function tri(y0, up) { return '<path class="pl dfill" d="M262 ' + (up ? y0 + 10 : y0) + ' L278 ' + (up ? y0 + 10 : y0) + ' L270 ' + (up ? y0 : y0 + 10) + ' Z"/>'; }
    if (P['tvs.dir'] === 'bi') tv += tri(tm - 10, true) + tri(tm, false) + '<path class="pl" d="M260 ' + (tm - 13) + ' L262 ' + (tm - 10) + ' L278 ' + (tm - 10) + ' L280 ' + (tm - 7) + '" fill="none"/>' + '<path class="pl" d="M260 ' + (tm + 13) + ' L262 ' + (tm + 10) + ' L278 ' + (tm + 10) + ' L280 ' + (tm + 7) + '" fill="none"/>';
    else tv += tri(tm - 6, true) + '<path class="pl" d="M260 ' + (tm - 9) + ' L262 ' + (tm - 6) + ' L278 ' + (tm - 6) + ' L280 ' + (tm - 3) + '" fill="none"/><line x1="270" y1="' + (tm + 4) + '" x2="270" y2="' + (tm + 10) + '"/>';
    tv += '<text class="lbl" x="284" y="' + (tm + 4) + '">TVS</text><text class="sm" x="284" y="' + (tm + 18) + '">' + esc(eng(P['tvs.vrwm'], 'V', 3)) + '</text>';
    tv += '<rect class="hit" x="254" y="' + TY + '" width="62" height="' + (BY - TY) + '"/>';
    s += g('tvs', tv, 'TVS diode');
    // everything after the TVS sits 40 px further right
    s += '<g transform="translate(40 0)">';
    // CMC frame
    s += g('cmc', '<rect class="frame" x="262" y="18" width="222" height="216" rx="8"/><text class="ft" x="272" y="32">CMC filter</text>' +
      coil(338, 398, TY, true) + coil(338, 398, BY, false) +
      '<line class="pl" x1="356" y1="' + (TY + 22) + '" x2="356" y2="' + (BY - 22) + '"/><line class="pl" x1="380" y1="' + (TY + 22) + '" x2="380" y2="' + (BY - 22) + '"/>' +
      '<circle class="dot" cx="342" cy="' + (TY - 12) + '" r="2.5"/><circle class="dot" cx="342" cy="' + (BY + 12) + '" r="2.5"/>' +
      '<text class="lbl" x="368" y="' + (TY - 14) + '" text-anchor="middle">' + esc(eng(P['cmc.l'], 'H', 2)) + '</text><text class="sm" x="368" y="' + ((TY + BY) / 2 + 4) + '" text-anchor="middle">K ' + fix(P['cmc.k'], 4) + '</text>' +
      '<rect class="hit" x="334" y="' + (TY - 24) + '" width="68" height="' + (BY - TY + 48) + '"/>', 'Common mode choke');
    var xx = P['cx.pos'] === 'out' ? 466 : 300;
    s += g('cx', capV(xx, TY, BY, 'X'), 'X capacitor');
    s += g('cy', capV(430, TY, 112, 'Y') + capV(430, 128, BY, 'Y') + '<line x1="430" y1="112" x2="430" y2="128"/><line x1="430" y1="120" x2="446" y2="120"/>' + gnd(446, 120), 'Y capacitors');
    // Pi frame
    s += g('pi', '<rect class="frame" x="500" y="18" width="232" height="216" rx="8"/><text class="ft" x="510" y="32">Pi filter</text><rect class="hit" x="500" y="18" width="232" height="18"/>', 'Pi filter');
    s += g('c1', capV(530, TY, BY, 'C1'), 'C1');
    s += g('l1', coil(570, 630, TY, true) + '<text class="lbl" x="600" y="' + (TY - 14) + '" text-anchor="middle">' + esc(eng(P['l1.l'], 'H', 2)) + '</text><rect class="hit" x="566" y="' + (TY - 26) + '" width="68" height="40"/>', 'L (+ line)');
    s += g('l2', coil(570, 630, BY, false) + '<text class="lbl" x="600" y="' + (BY + 26) + '" text-anchor="middle">L−</text><rect class="hit" x="566" y="' + (BY - 14) + '" width="68" height="40"/>', 'L (return line)');
    s += g('c2', capV(660, TY, BY, 'C2'), 'C2');
    s += g('cd', capV(706, TY, BY, 'Cd', true), 'Cd (damping)');
    // load
    s += g('ld', '<rect class="mask box" x="756" y="80" width="76" height="80" rx="6"/><text class="bx" x="794" y="108">DC/DC</text><text class="sm" x="794" y="126" text-anchor="middle">' + esc(eng(P['ld.fsw'], 'Hz', 3)) + '</text><text class="sm" x="794" y="142" text-anchor="middle">' + esc(eng(P['ld.i'], 'A', 3)) + '</text><line x1="790" y1="' + TY + '" x2="790" y2="80"/><line x1="790" y1="160" x2="790" y2="' + BY + '"/><rect class="hit" x="752" y="' + TY + '" width="84" height="' + (BY - TY) + '"/>', 'Switching load');
    s += '</g></svg>';
    this.sch.innerHTML = s;
    Array.prototype.forEach.call(this.sch.querySelectorAll('.emi-part'), function (n) {
      var id = n.getAttribute('data-blk');
      n.addEventListener('click', function () { self.selectBlock(id); });
      n.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); self.selectBlock(id); } });
    });
  };

  /* ---------- derived values under the parameters ---------- */

  App.prototype.renderDerived = function () {
    if (!this.derivedEl) return;
    var P = this.P, a = this.ac, id = this.block, out = [];
    var TWO_PI = 2 * Math.PI;
    function line(k, v) { out.push('<div><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'); }
    if (id === 'cmc') {
      var L = P['cmc.l'], K = P['cmc.k'];
      line('CM inductance L(1+K)/2', eng(L * (1 + K) / 2, 'H'));
      line('DM leakage, both windings 2(1−K)L', eng(2 * (1 - K) * L, 'H'));
      line('Winding capacitance (from SFR)', eng(1 / (Math.pow(TWO_PI * P['cmc.sfr'], 2) * L * (1 + K)), 'F'));
      line('Core loss resistance per winding', eng(2 * P['cmc.zpk'], 'Ω'));
      if (a) line('DC current per winding', eng(a.dc.iload, 'A') + ' (DM flux cancels in the core)');
    }
    if (id === 'l1' || id === 'l2') {
      var pre = id, nm = id.toUpperCase();
      line('Winding capacitance (from SFR)', eng(E.cFromSfr(P[pre + '.l'], P[pre + '.sfr']), 'F'));
      if (a && a.derated[nm]) {
        var d = a.derated[nm], i = a.dc.ind[nm];
        line('DC current', eng(i, 'A'));
        line('Inductance at that current', eng(d.l, 'H') + ' (' + fix(100 * (d.l / d.l0 - 1), 3) + ' %)');
        line('DC copper loss', eng(i * i * P[pre + '.rdc'], 'W'));
      }
    }
    if (['cx', 'cy', 'c1', 'c2', 'cd'].indexOf(id) >= 0) {
      var nm2 = { cx: 'CX', cy: 'CY1', c1: 'C1', c2: 'C2', cd: 'CD' }[id];
      if (a && a.derated[nm2]) {
        var dd = a.derated[nm2], vdc = Math.abs(a.dc.cap[nm2]);
        line('DC voltage across it', eng(vdc, 'V'));
        line('Capacitance at that voltage', eng(dd.c, 'F') + ' (' + fix(100 * (dd.c / dd.c0 - 1), 3) + ' %)');
        line('Allowed by derating', eng(P[id + '.vr'] * P[id + '.der'] / 100, 'V'));
        if (P[id + '.esl'] > 0) line('Self resonance', eng(1 / (TWO_PI * Math.sqrt(P[id + '.esl'] * dd.c)), 'Hz'));
        if (a.ripple[nm2] !== undefined) line('Ripple current (RMS)', eng(a.ripple[nm2], 'A'));
      }
      if (id === 'cd' && a && a.derated.L1 && a.derated.C2) line('Damping target √(L / C2)', eng(Math.sqrt(a.derated.L1.l / a.derated.C2.c), 'Ω'));
    }
    if (id === 'pi' && a) {
      var f0 = this.piF0();
      if (f0) line('Pi resonance (L with C2 + Cd)', eng(f0, 'Hz'));
      line('Switching frequency', eng(P['ld.fsw'], 'Hz'));
    }
    if (id === 'ld') {
      line('Peak input current I / D', eng(P['ld.i'] / P['ld.d'], 'A'));
      line('Input power', eng(P['src.vin'] * P['ld.i'], 'W'));
      line('Converter input impedance −V²/P', eng(P['src.vin'] / P['ld.i'], 'Ω'));
      line('Pulse spectrum corners', eng(1 / (Math.PI * P['ld.d'] / P['ld.fsw']), 'Hz') + ' and ' + eng(1 / (Math.PI * P['ld.tr']), 'Hz'));
    }
    if (id === 'lisn') {
      line('AN impedance, 1 MHz (≈ 5 µH ∥ 50 Ω)', eng(Math.abs(1 / (1 / (TWO_PI * 1e6 * P['lisn.l']) + 1 / P['lisn.rm'])), 'Ω'));
    }
    if (id === 'cab') {
      line('DM loop inductance 2L(1−k)', eng(2 * P['cab.l'] * (1 - P['cab.k']), 'H'));
      line('CM inductance L(1+k)/2', eng(P['cab.l'] * (1 + P['cab.k']) / 2, 'H'));
    }
    if (id === 'src' && a) line('Voltage at the load (DC)', eng(a.dc.vload, 'V'));
    if (id === 'tvs') {
      var tmod = E.tvsModel(P);
      line('Dynamic resistance (VC − VBR) / IPP', eng(tmod.rd, 'Ω'));
      line('Stand-off margin over Vin', eng(P['tvs.vrwm'] - P['src.vin'], 'V'));
      if (a && a.dc.tvs !== undefined) line('DC current at the input voltage', eng(a.dc.itvs, 'A'));
      line('Placed', 'across the input, EUT side of the cable, before the CMC');
    }
    if (id === 'ts') line('Limits', 'CISPR 25 Ed.4/Ed.5 conducted, voltage method');
    this.derivedEl.innerHTML = out.length ? '<div class="emi-derived-title">Computed</div>' + out.join('') : '';
  };

  App.prototype.piF0 = function () {
    var a = this.ac; if (!a || !a.derated.L1) return null;
    var c = (a.derated.C2 ? a.derated.C2.c : 0) + (a.derated.CD ? a.derated.CD.c : 0);
    if (!c) return null;
    return 1 / (2 * Math.PI * Math.sqrt(a.derated.L1.l * c));
  };

  /* ---------- worker ---------- */

  App.prototype.startWorker = function () {
    var self = this, s = document.querySelector('script[src*="emi-filter-engine"]');
    this.busy = false; this.pending = {}; this.seq = 0;
    try {
      this.worker = new Worker(s.src);
      this.worker.onmessage = function (e) { self.onResult(e.data); };
      this.worker.onerror = function () { self.worker = null; self.busy = false; self.pump(); };
    } catch (e) { this.worker = null; }
  };
  App.prototype.request = function (what) { this.pending[what] = true; this.pump(); };
  App.prototype.pump = function () {
    var self = this;
    if (this.busy) return;
    var what = this.pending.ac ? 'ac' : this.pending.tran ? 'tran' : null;
    if (!what) { this.setStatus(); return; }
    delete this.pending[what];
    this.busy = true;
    this.setStatus(what === 'ac' ? 'Computing spectrum…' : 'Simulating transients…');
    var msg = { id: ++this.seq, what: what, P: Object.assign({}, this.P) };
    if (this.worker) this.worker.postMessage(msg);
    else setTimeout(function () {
      try { self.onResult({ id: msg.id, what: what, result: what === 'tran' ? E.runTransient(msg.P) : E.runAC(msg.P) }); }
      catch (err) { self.onResult({ id: msg.id, what: what, error: String(err) }); }
    }, 10);
  };
  App.prototype.onResult = function (m) {
    this.busy = false;
    if (m.error) { this.setStatus('Error: ' + m.error.split('\n')[0]); if (window.console) console.error(m.error); }
    else if (m.what === 'ac') { this.ac = m.result; this.renderAC(); }
    else { this.tr = m.result; this.renderTran(); }
    this.renderVerdict();
    this.pump();
  };
  App.prototype.setStatus = function (t) {
    if (t) { this.status.textContent = t; this.status.classList.add('busy'); return; }
    this.status.classList.remove('busy');
    var parts = [];
    if (this.ac) parts.push(this.ac.harm.f.length + ' harmonics in ' + this.ac.ms + ' ms');
    if (this.tr) parts.push('transients in ' + this.tr.ms + ' ms');
    this.status.textContent = parts.join(' · ');
  };
  App.prototype.changed = function (now) {
    var self = this;
    clearTimeout(this.tA); clearTimeout(this.tT);
    this.tA = setTimeout(function () { self.request('ac'); }, now ? 0 : 60);
    this.tT = setTimeout(function () { self.request('tran'); }, now ? 0 : 450);
    this.drawSchematicLabelsSoon();
  };
  App.prototype.drawSchematicLabelsSoon = function () {
    var self = this; clearTimeout(this.tS);
    this.tS = setTimeout(function () { self.drawSchematic(); }, 150);
  };

  /* ---------- result pages ---------- */

  App.prototype.showTab = function (t) {
    var self = this;
    this.tab = t;
    Array.prototype.forEach.call(this.plotTabs.children, function (b) {
      var on = b.getAttribute('data-tab') === t;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Object.keys(this.pages).forEach(function (k) { self.pages[k].hidden = k !== t; });
    this.redrawAll();
  };
  App.prototype.redrawAll = function () {
    var self = this;
    requestAnimationFrame(function () {
      (self.plots || []).forEach(function (p) { if (p.data) { p.renderLegend(); p.draw(); } });
      if (self.compPlots) self.compPlots.forEach(function (p) { if (p.data) p.draw(); });
    });
  };

  function section(page, title, note) {
    var s = el('div', { class: 'emi-sec' });
    if (title) s.appendChild(el('h4', { class: 'emi-sec-title', text: title }));
    if (note) s.appendChild(el('p', { class: 'emi-note', html: note }));
    page.appendChild(s);
    return s;
  }

  App.prototype.buildPages = function () {
    var self = this, pg = this.pages;
    this.plots = [];
    function plot(host, o) { var p = new Plot(host, o); self.plots.push(p); return p; }

    // Spectrum
    var ctl = el('div', { class: 'emi-ctl' });
    this.specView = el('select', { class: 'emi-select', 'aria-label': 'Signal' });
    [['p', 'LISN + line'], ['n', 'LISN − line'], ['cm', 'Common mode part (V+ + V−)/2'], ['dm', 'Differential part (V+ − V−)/2']].forEach(function (o) { self.specView.appendChild(el('option', { value: o[0], text: o[1] })); });
    this.specView.addEventListener('change', function () { self.renderSpectrum(); });
    ctl.appendChild(el('label', { text: 'Signal ' }, [this.specView]));
    ctl.appendChild(this.classPicker());
    pg.spectrum.appendChild(ctl);
    var s1 = section(pg.spectrum, 'Spectrum at the LISN receiver port', 'Every switching harmonic (n × fsw), solved one by one in the full circuit (an exact FFT of the steady state). Each stick is one harmonic; nothing exists between them. Grey: the same load with no CMC and no pi filter. Lines: CISPR 25 peak (solid) and average (dashed) limits of the class you pick. Hover a stick to read its harmonic and level.');
    this.pSpec = plot(s1, { ylabel: 'dBµV', yunit: 'dBµV', height: 330 });
    var s2 = section(pg.spectrum, 'Time domain at the LISN port (two switching periods)', null);
    this.pWave = plot(s2, { xlog: false, xunit: 's', xlabel: 'Time', ylabel: 'mV', height: 220 });

    // CISPR
    var c1 = section(pg.cispr, 'Receiver estimate against the CISPR 25 limits', 'Peak and average readings estimated with the receiver bandwidth (9 kHz below 30 MHz, 120 kHz above). When the switching frequency is far above the RBW, each harmonic reads the same on every detector. Shaded: the CISPR 25 bands.');
    this.cisprLine = el('select', { class: 'emi-select', 'aria-label': 'Line' });
    [['p', '+ line'], ['n', '− line']].forEach(function (o) { self.cisprLine.appendChild(el('option', { value: o[0], text: o[1] })); });
    this.cisprLine.addEventListener('change', function () { self.renderCispr(); });
    c1.insertBefore(el('div', { class: 'emi-ctl' }, [el('label', { text: 'Line ' }, [this.cisprLine]), this.classPicker()]), c1.firstChild.nextSibling);
    this.pCispr = plot(c1, { ylabel: 'dBµV', yunit: 'dBµV', height: 330 });
    this.cisprTable = el('div', { class: 'emi-table-wrap' });
    section(pg.cispr, 'Margin per band', null).appendChild(this.cisprTable);

    // Attenuation
    var a1 = section(pg.atten, 'Insertion loss of the filter, in the CISPR 25 setup', 'IL = LISN voltage without the filter ÷ with it, for the same noise source. Solid: real parts (ESR, ESL, winding capacitance, core loss, DC-bias and saturation). Dashed: ideal parts. Dots: the attenuation each harmonic needs to meet the average limit with your design margin.');
    this.pIL = plot(a1, { ylabel: 'Insertion loss (dB)', yunit: 'dB', height: 340 });

    // Components
    var cc = section(pg.comp, 'Impedance of each part: real against ideal', 'Real: with ESR / ESL, DC-bias loss, saturation, winding capacitance and core loss. Ideal: the nominal value alone. Above its self resonance a capacitor acts as an inductor and an inductor as a capacitor.');
    this.compGrid = el('div', { class: 'emi-comp-grid' });
    cc.appendChild(this.compGrid);
    this.compPlots = [];

    // Transients
    this.tranInfo = el('div', { class: 'emi-table-wrap' });
    var t1 = section(pg.tran, 'Input transient: voltages', 'Full circuit in the time domain (Gear-2 integration, as SPICE does), with the converter as a resistor drawing the set current.');
    this.tranATitle = t1.firstChild;
    this.pTAv = plot(t1, { xlog: false, xunit: 's', xlabel: 'Time', ylabel: 'V', height: 260 });
    var t2 = section(pg.tran, 'Input transient: currents', null);
    this.pTAi = plot(t2, { xlog: false, xunit: 's', xlabel: 'Time', ylabel: 'A', height: 200 });
    var t3 = section(pg.tran, 'Load disconnect: voltages', 'The converter stops drawing current at once. The energy in the inductors charges the capacitors.');
    this.pTBv = plot(t3, { xlog: false, xunit: 's', xlabel: 'Time', ylabel: 'V', height: 260 });
    var t4 = section(pg.tran, 'Load disconnect: currents', null);
    this.pTBi = plot(t4, { xlog: false, xunit: 's', xlabel: 'Time', ylabel: 'A', height: 200 });
    section(pg.tran, 'Transient results', null).appendChild(this.tranInfo);

    // Stability
    var st = section(pg.stab, 'Filter output impedance against the converter input impedance (Middlebrook)', 'Inside its control loop bandwidth a switching regulator has a negative input resistance −V²/P. Keep the filter output impedance well below |V²/P| there (6 dB or more), or the converter can oscillate with the filter. Shaded: the range checked, up to fsw / 5.');
    this.pStab = plot(st, { ylog: true, ylabel: 'Ω', yunit: 'Ω', height: 320 });
    this.stabInfo = el('div', { class: 'emi-table-wrap' });
    st.appendChild(this.stabInfo);

    // Ripple
    var r1 = section(pg.ripple, 'Voltage ripple at the converter input', null);
    this.pRip = plot(r1, { xlog: false, xunit: 's', xlabel: 'Time', ylabel: 'V', height: 240 });
    this.ripInfo = el('div', { class: 'emi-table-wrap' });
    section(pg.ripple, 'Ripple current in each part (RMS, all harmonics)', null).appendChild(this.ripInfo);

    // Check
    this.checkTable = el('div', { class: 'emi-table-wrap' });
    section(pg.check, 'Design check', 'Every rule the simulator checks, worst case of the DC point, the switching ripple and both transients.').appendChild(this.checkTable);

    // SPICE
    var sp = section(pg.spice, 'SPICE netlist of this circuit', 'The same circuit with every parasitic, derated values and the switching load, for LTspice or ngspice. Change anything above and it updates.');
    this.spiceText = el('textarea', { class: 'emi-spice', readonly: '', rows: '22', spellcheck: 'false', 'aria-label': 'SPICE netlist' });
    var dl = el('button', { type: 'button', class: 'emi-btn', text: 'Download .cir', onclick: function () {
      var b = new Blob([self.spiceText.value], { type: 'text/plain' }), u = URL.createObjectURL(b), a = el('a', { href: u, download: 'emi-filter.cir' });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
    } });
    var cp = el('button', { type: 'button', class: 'emi-btn', text: 'Copy', onclick: function () {
      if (navigator.clipboard) navigator.clipboard.writeText(self.spiceText.value).then(function () { cp.textContent = 'Copied'; setTimeout(function () { cp.textContent = 'Copy'; }, 1500); });
    } });
    sp.appendChild(el('div', { class: 'emi-ctl' }, [dl, cp]));
    sp.appendChild(this.spiceText);
  };

  // CISPR 25 class select, kept in step with the Test tab and every other copy.
  App.prototype.classPicker = function () {
    var self = this, sel = el('select', { class: 'emi-select emi-cls', 'aria-label': 'CISPR 25 class' });
    E.PARAM_BY_ID['ts.cls'].options.forEach(function (o) { sel.appendChild(el('option', { value: o[0], text: 'CISPR 25 ' + o[1] })); });
    sel.value = String(this.P['ts.cls']);
    sel.addEventListener('change', function () {
      self.set('ts.cls', sel.value);
      if (self.inputs['ts.cls']) self.inputs['ts.cls'].sel.value = sel.value;
    });
    return el('label', { text: 'Limits ' }, [sel]);
  };
  App.prototype.syncClass = function () {
    var v = String(this.P['ts.cls']);
    Array.prototype.forEach.call(this.root.querySelectorAll('.emi-cls'), function (s) { s.value = v; });
  };

  /* ---------- AC rendering ---------- */

  App.prototype.limitSegs = function (which) {
    var cls = String(this.P['ts.cls']);
    return E.CISPR25.map(function (b) { return { x0: b.lo, x1: b.hi, y: b.lim[cls][which] }; });
  };
  App.prototype.bandRects = function () {
    var seen = {};
    return E.CISPR25.map(function (b) {
      var lab = seen[b.band] ? '' : b.band; seen[b.band] = 1;
      return { x0: b.lo, x1: b.hi, label: b.band === 'TV I' || b.band === 'VHF' || b.band === 'FM' ? '' : lab };
    });
  };

  App.prototype.renderAC = function () {
    this.syncClass();
    this.renderSpectrum(); this.renderCispr(); this.renderAtten(); this.renderComp(); this.renderStab(); this.renderRipple(); this.renderDerived(); this.renderSpice(); this.renderCheck();
    this.setStatus();
  };

  function sigOf(h, which, bypass) {
    var p = bypass ? h.bvp : h.vp, n = bypass ? h.bvn : h.vn, N = h.f.length, re = new Float64Array(N), im = new Float64Array(N);
    for (var i = 0; i < N; i++) {
      if (which === 'p') { re[i] = p[0][i]; im[i] = p[1][i]; }
      else if (which === 'n') { re[i] = n[0][i]; im[i] = n[1][i]; }
      else if (which === 'cm') { re[i] = (p[0][i] + n[0][i]) / 2; im[i] = (p[1][i] + n[1][i]) / 2; }
      else { re[i] = (p[0][i] - n[0][i]) / 2; im[i] = (p[1][i] - n[1][i]) / 2; }
    }
    return [re, im];
  }
  function toDb(re, im) { var o = new Float64Array(re.length); for (var i = 0; i < re.length; i++) o[i] = db(Math.hypot(re[i], im[i]) / Math.SQRT2 / 1e-6); return o; }

  App.prototype.renderSpectrum = function () {
    var a = this.ac; if (!a) return;
    var th = theme(), h = a.harm, w = this.specView.value;
    if ((w === 'n' || w === 'cm' || w === 'dm') && !a.twoAN) w = 'p';
    var s = sigOf(h, w, false), sb = sigOf(h, w, true);
    var y = toDb(s[0], s[1]), yb = toDb(sb[0], sb[1]);
    var fmt = function (v) { return fix(v, 4) + ' dBµV'; };
    var self = this;
    this.pSpec.set({
      xr: [100e3, 110e6], yr: [-40, Math.max(100, Math.ceil(Math.max.apply(null, yb) / 10) * 10 + 5)],
      rects: this.bandRects(),
      series: [
        { name: 'Without filter', type: 'stem', x: h.f, y: yb, color: th.dark ? '#5a5a5a' : '#c4c4c4', fmt: fmt, floor: -40 },
        { name: 'With filter', type: 'stem', x: h.f, y: y, color: th.s[0], fmt: fmt, floor: -40 },
        { name: 'Peak limit', type: 'seg', segs: this.limitSegs(0), color: th.limit, width: 1.5, x: [], y: [] },
        { name: 'Average limit', type: 'seg', segs: this.limitSegs(2), color: th.limit, dash: true, width: 1.5, x: [], y: [] }
      ],
      vlines: [{ x: this.P['ld.fsw'], label: 'fsw' }]
    });
    // time wave of the + line
    var wv = a.waves, mv = new Float64Array(wv.vp.length);
    for (var i = 0; i < mv.length; i++) mv[i] = wv.vp[i] * 1e3;
    this.pWave.set({ series: [{ name: 'V(RX+) with filter', x: wv.t, y: mv, color: th.s[0], fmt: function (v) { return eng(v / 1e3, 'V', 4); } }] });
    void self;
  };

  App.prototype.renderCispr = function () {
    var a = this.ac; if (!a) return;
    var th = theme(), h = a.harm, line = this.cisprLine.value === 'n' && a.twoAN ? 'n' : 'p';
    var rx = line === 'n' ? h.rxN : h.rxP;
    var fmt = function (v) { return fix(v, 4) + ' dBµV'; };
    // keep only harmonics within CISPR bands for clarity, plus everything faint
    this.pCispr.set({
      xr: [100e3, 110e6], yr: [-10, Math.max(80, Math.ceil(Math.max.apply(null, rx.pk) / 10) * 10 + 5)],
      rects: this.bandRects(),
      series: [
        { name: 'Peak (estimate)', type: 'stem', x: h.f, y: rx.pk, color: th.s[0], fmt: fmt, floor: -20 },
        { name: 'Average (estimate)', type: 'dots', x: h.f, y: rx.av, color: th.s[1], fmt: fmt },
        { name: 'Peak limit', type: 'seg', segs: this.limitSegs(0), color: th.limit, width: 2, x: [], y: [] },
        { name: 'Quasi-peak limit', type: 'seg', segs: this.limitSegs(1), color: th.s[6], width: 1.5, x: [], y: [] },
        { name: 'Average limit', type: 'seg', segs: this.limitSegs(2), color: th.limit, dash: true, width: 1.5, x: [], y: [] }
      ]
    });
    var chk = line === 'n' ? a.check.n : a.check.p, P = this.P;
    var rows = chk.map(function (b) {
      function cell(m, at) { return isFinite(m) ? '<td class="' + (m < 0 ? 'bad' : m < P['ts.margin'] ? 'warn' : 'ok') + '">' + fix(m, 3) + ' dB<small> @ ' + esc(eng(at, 'Hz', 4)) + '</small></td>' : '<td class="emi-muted">–</td>'; }
      return '<tr><th>' + esc(b.band) + '</th><td>' + esc(eng(b.lo, 'Hz', 3)) + ' – ' + esc(eng(b.hi, 'Hz', 3)) + '</td><td>' + esc(eng(b.rbw, 'Hz', 3)) + '</td><td>' + b.lim[0] + ' / ' + (b.lim[1] == null ? '–' : b.lim[1]) + ' / ' + b.lim[2] + '</td>' +
        cell(b.worst.pk, b.at.pk) + cell(b.worst.qp, b.at.qp) + cell(b.worst.av, b.at.av) + '<td>' + badge(b.status === 'none' ? 'none' : b.status) + '</td></tr>';
    });
    this.cisprTable.innerHTML = '<table class="emi-table"><thead><tr><th>Band</th><th>Range</th><th>RBW</th><th>Limit pk / QP / avg (dBµV)</th><th>Margin peak</th><th>Margin QP</th><th>Margin avg</th><th>Result</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' +
      '<p class="emi-note"><b>Margin</b> = limit − reading, in dB, at the worst harmonic in the band. +6 dB means the noise is half of what is allowed, +20 dB a tenth; 0 dB is on the limit and a negative margin fails. Class ' + esc(P['ts.cls']) + ', your design margin ' + fix(P['ts.margin'], 3) + ' dB: “Marginal” passes the limit but not your margin. A band with no harmonic in it shows “no signal”.</p>';
  };

  function badge(st) {
    var m = { pass: ['ok', '✓', 'Pass'], marginal: ['warn', '!', 'Marginal'], fail: ['bad', '✕', 'Fail'], none: ['none', '–', 'No signal'], warn: ['warn', '!', 'Check'], info: ['none', 'i', 'Info'] }[st] || ['none', '?', st];
    return '<span class="emi-badge ' + m[0] + '"><span aria-hidden="true">' + m[1] + '</span> ' + m[2] + '</span>';
  }

  App.prototype.renderAtten = function () {
    var a = this.ac; if (!a) return;
    var th = theme(), f = a.freqs, s = a.sweep, P = this.P;
    function il(num, den) { var o = new Float64Array(f.length); for (var i = 0; i < f.length; i++) o[i] = db(num[i] / den[i]); return o; }
    var dmR = il(s.bypass.dm, s.real.dm), dmI = il(s.bypass.dm, s.ideal.dm), cmR = il(s.bypass.cm, s.real.cm), cmI = il(s.bypass.cm, s.ideal.cm);
    // needed attenuation at each harmonic in a band: unfiltered avg reading - avg limit + margin
    var h = a.harm, need = [], nf = [], cls = String(P['ts.cls']);
    for (var i = 0; i < h.f.length; i++) {
      var fq = h.f[i];
      for (var k = 0; k < E.CISPR25.length; k++) {
        var b = E.CISPR25[k];
        if (fq >= b.lo && fq <= b.hi) {
          var v = Math.max(h.rxPb.av[i], a.twoAN ? h.rxNb.av[i] : -999) - b.lim[cls][2] + P['ts.margin'];
          if (v > 0) { nf.push(fq); need.push(v); }
          break;
        }
      }
    }
    var fmt = function (v) { return fix(v, 4) + ' dB'; };
    var vl = [{ x: P['ld.fsw'], label: 'fsw' }], f0 = this.piF0();
    if (f0) vl.push({ x: f0, label: 'pi f0', row: 1 });
    if (P['cmc.en']) vl.push({ x: P['cmc.sfr'], label: 'CMC SFR', row: 2 });
    this.pIL.set({
      xr: [10e3, 200e6],
      series: [
        { name: 'DM real', x: f, y: dmR, color: th.s[0], fmt: fmt },
        { name: 'DM ideal', x: f, y: dmI, color: th.s[0], dash: true, width: 1.5, fmt: fmt },
        { name: 'CM real', x: f, y: cmR, color: th.s[1], fmt: fmt },
        { name: 'CM ideal', x: f, y: cmI, color: th.s[1], dash: true, width: 1.5, fmt: fmt },
        { name: 'Needed (avg limit + margin)', type: 'dots', x: new Float64Array(nf), y: new Float64Array(need), color: th.s[6], fmt: fmt }
      ],
      vlines: vl
    });
  };

  App.prototype.renderComp = function () {
    var a = this.ac; if (!a) return;
    var th = theme(), self = this, z = a.compZ, f = a.freqs;
    var NAMES = { C1: 'C1 pi input', L1: 'L+ pi inductor', L2: 'L− pi inductor', C2: 'C2 pi output', CD: 'Cd damping', CX: 'X capacitor', CY1: 'Y capacitor (each)', CMC_CM: 'CMC, common mode', CMC_DM: 'CMC, differential (leakage)' };
    var order = ['CMC_CM', 'CMC_DM', 'CX', 'CY1', 'C1', 'L1', 'L2', 'C2', 'CD'].filter(function (k) { return z[k]; });
    // reuse plots when the set of parts did not change
    var key = order.join(',');
    if (key !== this.compKey) {
      this.compKey = key; this.compGrid.innerHTML = ''; this.compPlots = [];
      order.forEach(function (k) {
        var card = el('div', { class: 'emi-comp-card' });
        card.appendChild(el('div', { class: 'emi-comp-title', text: NAMES[k] }));
        var p = new Plot(card, { ylog: true, yunit: 'Ω', ylabel: '|Z| Ω', height: 200 });
        p.key = k; p.info = el('div', { class: 'emi-comp-info' }); card.appendChild(p.info);
        self.compGrid.appendChild(card); self.compPlots.push(p);
      });
    }
    this.compPlots.forEach(function (p) {
      var c = z[p.key], fmt = function (v) { return eng(v, 'Ω', 4); };
      p.set({ xr: [10e3, 200e6], series: [
        { name: 'Real', x: f, y: c.real, color: th.s[0], fmt: fmt },
        { name: 'Ideal', x: f, y: c.ideal, color: th.s[1], dash: true, width: 1.5, fmt: fmt }
      ], vlines: c.srf ? [{ x: c.srf, label: 'SRF ' + eng(c.srf, 'Hz', 3) }] : [] });
      var info = [];
      if (c.kind === 'cap') info = ['C ' + eng(c.c0, 'F') + ' → ' + eng(c.c, 'F') + ' at DC bias', 'ESR ' + eng(c.esr, 'Ω'), 'ESL ' + eng(c.esl, 'H')];
      if (c.kind === 'ind') info = ['L ' + eng(c.l0, 'H') + ' → ' + eng(c.l, 'H') + ' at DC', 'Cp ' + eng(c.cp, 'F'), 'Rp ' + eng(c.rp, 'Ω')];
      if (c.kind === 'cmc') info = ['L ' + eng(c.l, 'H')];
      // minimum impedance and where
      var mi = 0; for (var i = 1; i < c.real.length; i++) if (c.real[i] < c.real[mi]) mi = i;
      if (c.kind === 'cap') info.push('min |Z| ' + eng(c.real[mi], 'Ω') + ' @ ' + eng(f[mi], 'Hz'));
      p.info.textContent = info.join(' · ');
    });
  };

  App.prototype.renderStab = function () {
    var a = this.ac; if (!a) return;
    var th = theme(), f = a.freqs, zo = a.sweep.real.zout, P = this.P;
    var zin = P['src.vin'] * P['src.vin'] / (P['src.vin'] * P['ld.i']);
    var worst = Infinity, at = 0, pk = 0, atp = 0;
    // The converter's input looks like −V²/P only inside its control loop
    // bandwidth, so check up to fsw / 5 (a fast loop crosses over near fsw / 10).
    var fLim = P['ld.fsw'] / 5;
    for (var i = 0; i < f.length; i++) {
      if (f[i] > fLim) break;
      var m = db(zin / zo[i]); if (m < worst) { worst = m; at = f[i]; }
      if (zo[i] > pk) { pk = zo[i]; atp = f[i]; }
    }
    this.stabMargin = worst;
    this.pStab.set({ xr: [10e3, 200e6], rects: [{ x0: 10e3, x1: fLim, label: 'checked up to fsw / 5' }], series: [{ name: 'Filter output |Zout|', x: f, y: zo, color: th.s[0], fmt: function (v) { return eng(v, 'Ω', 4); } }],
      hlines: [{ y: zin, label: '|Zin| = V²/P = ' + eng(zin, 'Ω'), color: th.s[1], width: 2 }, { y: zin / 2, label: '−6 dB', dash: true, color: th.s[1], width: 1 }], vlines: [{ x: P['ld.fsw'], label: 'fsw' }], yIncludeLines: true });
    var rd = a.derated.L1 && a.derated.C2 ? Math.sqrt(a.derated.L1.l / a.derated.C2.c) : null;
    this.stabInfo.innerHTML = '<table class="emi-table"><tbody>' +
      '<tr><th>Smallest margin |Zin| / |Zout|</th><td>' + fix(worst, 3) + ' dB @ ' + esc(eng(at, 'Hz')) + '</td><td>' + badge(worst < 0 ? 'fail' : worst < 6 ? 'marginal' : 'pass') + '</td></tr>' +
      '<tr><th>Peak |Zout| below fsw / 5</th><td>' + esc(eng(pk, 'Ω')) + ' @ ' + esc(eng(atp, 'Hz')) + '</td><td></td></tr>' +
      (rd ? '<tr><th>Damping resistor for L / C2: √(L/C)</th><td>' + esc(eng(rd, 'Ω')) + ' (Cd ESR now ' + esc(eng(P['cd.esr'], 'Ω')) + (P['cd.en'] && P['pi.en'] ? '' : ', Cd is off') + ')</td><td></td></tr>' : '') +
      '</tbody></table>';
  };

  App.prototype.renderRipple = function () {
    var a = this.ac; if (!a) return;
    var th = theme(), P = this.P, w = a.waves, v = new Float64Array(w.vl.length);
    for (var i = 0; i < v.length; i++) v[i] = a.dc.vload + w.vl[i];
    this.pRip.set({ series: [{ name: 'V(load)', x: w.t, y: v, color: th.s[0], fmt: function (x) { return eng(x, 'V', 5); } }] });
    var NM = { CX: ['X capacitor', 'cx'], CY1: ['Y capacitor +', 'cy'], CY2: ['Y capacitor −', 'cy'], C1: ['C1', 'c1'], C2: ['C2', 'c2'], CD: ['Cd', 'cd'], L1: ['L+', null], L2: ['L−', null], CMC: ['CMC winding', null] };
    var rows = Object.keys(a.ripple).map(function (k) {
      var n = NM[k] || [k, null], r = a.ripple[k], rate = n[1] ? P[n[1] + '.irip'] : null;
      var st = rate ? (r > rate ? 'fail' : r > 0.8 * rate ? 'marginal' : 'pass') : 'info';
      return '<tr><th>' + esc(n[0]) + '</th><td>' + esc(eng(r, 'A')) + '</td><td>' + (rate ? esc(eng(rate, 'A')) : '–') + '</td><td>' + badge(st) + '</td></tr>';
    });
    this.ripInfo.innerHTML = '<p class="emi-note">Ripple at the converter input: <b>' + esc(eng(a.vripple, 'V')) + ' peak to peak</b> on ' + esc(eng(a.dc.vload, 'V')) + '.</p><table class="emi-table"><thead><tr><th>Part</th><th>RMS ripple current</th><th>Rating</th><th>Result</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  };

  App.prototype.renderSpice = function () {
    try { this.spiceText.value = E.spice(this.P); } catch (e) { this.spiceText.value = '* ' + e; }
  };

  /* ---------- transient rendering ---------- */

  App.prototype.renderTran = function () {
    var t = this.tr; if (!t) return;
    var th = theme(), self = this;
    var colors = { vload: th.s[0], vpi: th.s[1], veut: th.s[2], vy1: th.s[4], iin: th.s[0], il1: th.s[1], icmc: th.s[2], itvs: th.s[3] };
    function sets(r, kind) {
      return t.probes.filter(function (p) { return !p.hide && (p.kind === 'v') === (kind === 'v'); }).map(function (p) {
        var s = r.series[p.id];
        return { name: p.label, type: 'band', x: r.t, min: s.min, max: s.max, color: colors[p.id] || th.s[3], fmt: function (v) { return eng(v, kind === 'v' ? 'V' : 'A', 4); } };
      });
    }
    var P = this.P, va = [{ y: P['ld.vmax'], label: 'Converter abs. max ' + eng(P['ld.vmax'], 'V'), color: th.limit, dash: true }];
    this.tranATitle.textContent = t.aInfo.label + ': voltages';
    this.pTAv.set({ series: sets(t.a, 'v'), hlines: va, vlines: [{ x: t.aInfo.t0, label: 'event' }] });
    this.pTAi.set({ series: sets(t.a, 'i'), vlines: [{ x: t.aInfo.t0, label: 'event' }] });
    this.pTBv.set({ series: sets(t.b, 'v'), hlines: va, vlines: [{ x: t.bInfo.t0, label: 'load off' }] });
    this.pTBi.set({ series: sets(t.b, 'i'), vlines: [{ x: t.bInfo.t0, label: 'load off' }] });

    var m = this.tranMetrics();
    var rows = m.rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; });
    this.tranInfo.innerHTML = '<table class="emi-table"><thead><tr><th></th><th>' + esc(t.aInfo.label) + '</th><th>Load disconnect</th></tr></thead><tbody>' + rows.join('') + '</tbody></table><p class="emi-note">Time step ' + esc(eng(t.a.dt, 's', 3)) + ', ' + t.a.steps + ' steps per run. Shaded areas are the minimum to maximum of each plotted interval, so no spike is lost to the screen resolution.</p>';
    this.renderCheck();
    void self;
  };

  function settle(r, id, t0, tol) {
    var s = r.series[id], n = r.t.length, fin = (s.min[n - 1] + s.max[n - 1]) / 2, band = Math.max(Math.abs(fin) * tol, 1e-3), last = t0;
    for (var i = 0; i < n; i++) if (r.t[i] > t0 && (Math.abs(s.max[i] - fin) > band || Math.abs(s.min[i] - fin) > band)) last = r.t[i];
    return { fin: fin, ts: last - t0, settled: last < r.t[n - 1] - (r.t[1] - r.t[0]) * 2 };
  }
  App.prototype.tranMetrics = function () {
    var t = this.tr, P = this.P; if (!t) return { rows: [] };
    var a = t.a, b = t.b, rows = [];
    function pk(r, id) { return r.series[id] ? r.series[id].peak : NaN; }
    function lo(r, id) { return r.series[id] ? r.series[id].low : NaN; }
    var sa = settle(a, 'vload', t.aInfo.t0, 0.02), sb = settle(b, 'vload', t.bInfo.t0, 0.02);
    var vin = P['src.vin'], ref = P['ts.amode'] === 'surge' ? vin + P['ts.vs'] : vin;
    rows.push(['Peak load voltage', eng(pk(a, 'vload'), 'V', 4), eng(pk(b, 'vload'), 'V', 4)]);
    rows.push(['Overshoot over the final / applied level', fix(100 * (pk(a, 'vload') / ref - 1), 3) + ' %', fix(100 * (pk(b, 'vload') / sb.fin - 1), 3) + ' %']);
    rows.push(['Lowest load voltage', eng(lo(a, 'vload'), 'V', 4), eng(lo(b, 'vload'), 'V', 4)]);
    rows.push(['Settling to ±2 %', sa.settled ? eng(sa.ts, 's') : 'not within the window', sb.settled ? eng(sb.ts, 's') : 'not within the window']);
    rows.push(['Peak C1 voltage', eng(pk(a, 'vpi'), 'V', 4), eng(pk(b, 'vpi'), 'V', 4)]);
    rows.push(['Peak input current', eng(Math.max(pk(a, 'iin'), -lo(a, 'iin')), 'A', 4), eng(Math.max(pk(b, 'iin'), -lo(b, 'iin')), 'A', 4)]);
    if (a.series.il1) rows.push(['Peak pi inductor current', eng(Math.max(pk(a, 'il1'), -lo(a, 'il1')), 'A', 4), eng(Math.max(pk(b, 'il1'), -lo(b, 'il1')), 'A', 4)]);
    if (a.series.vy1) rows.push(['Peak Y capacitor voltage', eng(pk(a, 'vy1'), 'V', 4), eng(pk(b, 'vy1'), 'V', 4)]);
    var tvsI = null, tvsP = null;
    if (a.series.itvs) {
      tvsI = Math.max(pk(a, 'itvs'), -lo(a, 'itvs'), pk(b, 'itvs'), -lo(b, 'itvs'));
      tvsP = Math.max(pk(a, 'ptvs'), pk(b, 'ptvs'));
      rows.push(['Peak TVS current', eng(Math.max(pk(a, 'itvs'), -lo(a, 'itvs')), 'A', 4), eng(Math.max(pk(b, 'itvs'), -lo(b, 'itvs')), 'A', 4)]);
      rows.push(['Peak TVS power', eng(pk(a, 'ptvs'), 'W', 4), eng(pk(b, 'ptvs'), 'W', 4)]);
      rows.push(['Peak voltage at the TVS (EUT terminals)', eng(pk(a, 'veut'), 'V', 4), eng(pk(b, 'veut'), 'V', 4)]);
    }
    return { tvsI: tvsI, tvsP: tvsP, rows: rows, a: a, b: b, peakV: Math.max(pk(a, 'vload'), pk(b, 'vload')), peakC1: Math.max(pk(a, 'vpi'), pk(b, 'vpi')), peakEut: Math.max(pk(a, 'veut'), pk(b, 'veut')), peakIL: a.series.il1 ? Math.max(pk(a, 'il1'), pk(b, 'il1'), -lo(a, 'il1'), -lo(b, 'il1')) : null, peakY: a.series.vy1 ? Math.max(pk(a, 'vy1'), pk(b, 'vy1')) : null };
  };

  /* ---------- design check ---------- */

  App.prototype.checks = function () {
    var a = this.ac, P = this.P, out = [];
    if (!a) return out;
    var tm = this.tranMetrics(), self = this;
    // EMI
    var bands = a.check.p.concat(a.check.n || []), worst = Infinity, wb = null;
    bands.forEach(function (b) { if (b.any && b.min < worst) { worst = b.min; wb = b; } });
    out.push({ grp: 'EMI', name: 'CISPR 25 class ' + P['ts.cls'] + ', worst band margin', val: wb ? fix(worst, 3) + ' dB in ' + wb.band : 'no harmonic in a band', st: !wb ? 'pass' : worst < 0 ? 'fail' : worst < P['ts.margin'] ? 'marginal' : 'pass', tab: 'cispr' });
    var f0 = this.piF0();
    if (f0) out.push({ grp: 'EMI', name: 'Pi resonance below fsw / 10', val: eng(f0, 'Hz') + ' (fsw / 10 = ' + eng(P['ld.fsw'] / 10, 'Hz') + ')', st: f0 < P['ld.fsw'] / 10 ? 'pass' : f0 < P['ld.fsw'] / 3 ? 'marginal' : 'fail', tab: 'atten' });
    if (P['cmc.en']) out.push({ grp: 'EMI', name: 'CMC common mode self resonance (CM attenuation falls above it)', val: eng(P['cmc.sfr'], 'Hz'), st: 'info', tab: 'comp' });
    // stability
    if (this.stabMargin !== undefined) out.push({ grp: 'Stability', name: 'Middlebrook margin |Zin| / |Zout|', val: fix(this.stabMargin, 3) + ' dB', st: this.stabMargin < 0 ? 'fail' : this.stabMargin < 6 ? 'marginal' : 'pass', tab: 'stab' });
    // capacitors
    var CAPS = [['CX', 'cx', 'X capacitor'], ['CY1', 'cy', 'Y capacitor +'], ['CY2', 'cy', 'Y capacitor −'], ['C1', 'c1', 'C1'], ['C2', 'c2', 'C2'], ['CD', 'cd', 'Cd']];
    CAPS.forEach(function (c) {
      if (!a.derated[c[0]]) return;
      var vdc = Math.abs(a.dc.cap[c[0]]), vtr = vdc;
      if (tm.a) {
        if (c[0] === 'C1') vtr = Math.max(vdc, tm.peakC1);
        if (c[0] === 'C2' || c[0] === 'CD') vtr = Math.max(vdc, tm.peakV);
        if (c[0] === 'CX') vtr = Math.max(vdc, P['cx.pos'] === 'out' ? tm.peakC1 : tm.peakEut);
        if (c[0] === 'CY1' && tm.peakY !== null) vtr = Math.max(vdc, tm.peakY);
      }
      var allow = P[c[1] + '.vr'] * P[c[1] + '.der'] / 100;
      out.push({ grp: 'Capacitors', name: c[2] + ': peak voltage vs ' + fix(P[c[1] + '.der'], 3) + ' % of ' + eng(P[c[1] + '.vr'], 'V'), val: eng(vtr, 'V') + ' / ' + eng(allow, 'V'), st: vtr > P[c[1] + '.vr'] ? 'fail' : vtr > allow ? 'marginal' : 'pass', tab: 'tran' });
      var d = a.derated[c[0]];
      out.push({ grp: 'Capacitors', name: c[2] + ': capacitance left at DC bias', val: eng(d.c, 'F') + ' (' + fix(100 * d.c / d.c0, 3) + ' %)', st: d.c / d.c0 < 0.5 ? 'marginal' : 'pass', tab: 'comp' });
      if (a.ripple[c[0]] !== undefined) out.push({ grp: 'Capacitors', name: c[2] + ': ripple current', val: eng(a.ripple[c[0]], 'A') + ' / ' + eng(P[c[1] + '.irip'], 'A'), st: a.ripple[c[0]] > P[c[1] + '.irip'] ? 'fail' : a.ripple[c[0]] > 0.8 * P[c[1] + '.irip'] ? 'marginal' : 'pass', tab: 'ripple' });
    });
    // inductors
    ['L1', 'L2'].forEach(function (k) {
      if (!a.derated[k]) return;
      var pre = k.toLowerCase(), i = Math.abs(a.dc.ind[k]), ipk = i + (a.ripple[k] || 0) * Math.SQRT2;
      if (k === 'L1' && tm.peakIL !== null && tm.peakIL !== undefined) ipk = Math.max(ipk, tm.peakIL);
      var nm = k === 'L1' ? 'L+' : 'L−';
      out.push({ grp: 'Inductors', name: nm + ': DC current vs rated current', val: eng(i, 'A') + ' / ' + eng(P[pre + '.irated'], 'A'), st: i > P[pre + '.irated'] ? 'fail' : i > 0.8 * P[pre + '.irated'] ? 'marginal' : 'pass', tab: 'check' });
      out.push({ grp: 'Inductors', name: nm + ': peak current (ripple, transients) vs Isat', val: eng(ipk, 'A') + ' / ' + eng(P[pre + '.isat'], 'A'), st: ipk > P[pre + '.isat'] ? 'fail' : ipk > 0.8 * P[pre + '.isat'] ? 'marginal' : 'pass', tab: 'tran' });
      out.push({ grp: 'Inductors', name: nm + ': copper loss I²·R', val: eng(i * i * P[pre + '.rdc'], 'W'), st: 'info', tab: 'check' });
    });
    if (P['cmc.en']) {
      var ic = Math.abs(a.dc.iload);
      out.push({ grp: 'Inductors', name: 'CMC: current vs rated current', val: eng(ic, 'A') + ' / ' + eng(P['cmc.irated'], 'A'), st: ic > P['cmc.irated'] ? 'fail' : ic > 0.8 * P['cmc.irated'] ? 'marginal' : 'pass', tab: 'check' });
      out.push({ grp: 'Inductors', name: 'CMC: voltage vs rated voltage', val: eng(Math.max(P['src.vin'], tm.peakEut || 0), 'V') + ' / ' + eng(P['cmc.vrated'], 'V'), st: Math.max(P['src.vin'], tm.peakEut || 0) > P['cmc.vrated'] ? 'fail' : 'pass', tab: 'check' });
      out.push({ grp: 'Inductors', name: 'CMC: copper loss, both windings', val: eng(2 * ic * ic * P['cmc.rdc'], 'W'), st: 'info', tab: 'check' });
    }
    // TVS
    if (P['tvs.en']) {
      var vr = P['tvs.vrwm'], vin = P['src.vin'];
      out.push({ grp: 'TVS', name: 'Stand-off voltage above the input voltage', val: eng(vin, 'V') + ' / ' + eng(vr, 'V'), st: vin > vr ? 'fail' : vin > 0.9 * vr ? 'marginal' : 'pass', tab: 'check' });
      if (P['tvs.vbr'] <= vr || P['tvs.vc'] <= P['tvs.vbr']) out.push({ grp: 'TVS', name: 'Datasheet values in order (VRWM < VBR < VC)', val: eng(vr, 'V') + ' / ' + eng(P['tvs.vbr'], 'V') + ' / ' + eng(P['tvs.vc'], 'V'), st: 'fail', tab: 'check' });
      if (tm.tvsI !== null && tm.tvsI !== undefined) {
        out.push({ grp: 'TVS', name: 'Peak current vs IPP', val: eng(tm.tvsI, 'A') + ' / ' + eng(P['tvs.ipp'], 'A'), st: tm.tvsI > P['tvs.ipp'] ? 'fail' : tm.tvsI > 0.8 * P['tvs.ipp'] ? 'marginal' : 'pass', tab: 'tran' });
        out.push({ grp: 'TVS', name: 'Peak power vs rating (10/1000 µs; derate for longer pulses)', val: eng(tm.tvsP, 'W') + ' / ' + eng(P['tvs.ppk'], 'W'), st: tm.tvsP > P['tvs.ppk'] ? 'fail' : tm.tvsP > 0.8 * P['tvs.ppk'] ? 'marginal' : 'pass', tab: 'tran' });
      }
    }
    // load
    if (tm.a) out.push({ grp: 'Load', name: 'Peak converter input vs its absolute maximum', val: eng(tm.peakV, 'V') + ' / ' + eng(P['ld.vmax'], 'V'), st: tm.peakV > P['ld.vmax'] ? 'fail' : tm.peakV > 0.9 * P['ld.vmax'] ? 'marginal' : 'pass', tab: 'tran' });
    out.push({ grp: 'Load', name: 'DC drop across the whole filter and harness', val: eng(P['src.vin'] - a.dc.vload, 'V') + ' (' + fix(100 * (1 - a.dc.vload / P['src.vin']), 3) + ' %)', st: (1 - a.dc.vload / P['src.vin']) > 0.05 ? 'marginal' : 'pass', tab: 'check' });
    out.push({ grp: 'Load', name: 'Ripple voltage at the converter input', val: eng(a.vripple, 'V') + ' p-p', st: a.vripple > 0.05 * a.dc.vload ? 'marginal' : 'pass', tab: 'ripple' });
    void self;
    return out;
  };

  App.prototype.renderCheck = function () {
    var self = this, rows = this.checks(), g = '';
    var html = '<table class="emi-table emi-check"><thead><tr><th>Check</th><th>Value</th><th>Result</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      if (r.grp !== g) { g = r.grp; html += '<tr class="grp"><th colspan="3">' + esc(g) + '</th></tr>'; }
      html += '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.val) + '</td><td>' + badge(r.st) + '</td></tr>';
    });
    this.checkTable.innerHTML = html + '</tbody></table>' + (this.tr ? '' : '<p class="emi-note">Transient checks appear when the transient run finishes.</p>');
    this.renderVerdict();
    void self;
  };

  App.prototype.renderVerdict = function () {
    var self = this, rows = this.checks();
    if (!rows.length) { this.verdict.innerHTML = ''; return; }
    var nf = rows.filter(function (r) { return r.st === 'fail'; }).length, nm = rows.filter(function (r) { return r.st === 'marginal'; }).length;
    var emi = rows[0];
    var tiles = [
      ['EMI (' + 'class ' + this.P['ts.cls'] + ')', emi.val, emi.st, 'cispr'],
      ['Stability', this.stabMargin !== undefined ? fix(this.stabMargin, 3) + ' dB margin' : '–', this.stabMargin === undefined ? 'none' : this.stabMargin < 0 ? 'fail' : this.stabMargin < 6 ? 'marginal' : 'pass', 'stab']
    ];
    var tm = this.tranMetrics();
    if (tm.a) tiles.push(['Transient peak', eng(tm.peakV, 'V'), tm.peakV > this.P['ld.vmax'] ? 'fail' : tm.peakV > 0.9 * this.P['ld.vmax'] ? 'marginal' : 'pass', 'tran']);
    tiles.push(['All checks', nf ? nf + ' fail, ' + nm + ' marginal' : nm ? nm + ' marginal' : 'all pass', nf ? 'fail' : nm ? 'marginal' : 'pass', 'check']);
    this.verdict.innerHTML = '';
    tiles.forEach(function (t) {
      var b = el('button', { type: 'button', class: 'emi-tile', title: t[3] === 'cispr' ? 'Margin = limit − noise at the worst harmonic in a CISPR 25 band. Positive passes; 6 dB or more is a safe target.' : '', html: '<span class="emi-tile-k">' + esc(t[0]) + '</span><span class="emi-tile-v">' + esc(t[1]) + '</span>' + badge(t[2]) });
      b.addEventListener('click', function () { self.showTab(t[3]); self.scrollToPlots(); });
      self.verdict.appendChild(b);
    });
  };

  /* ------------------------------------------------------------------ */

  function boot() {
    if (!E) return;
    Array.prototype.forEach.call(document.querySelectorAll('.emi-sim[data-emi-sim]'), function (r) {
      if (r.__emi) return;
      r.__emi = new App(r);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
