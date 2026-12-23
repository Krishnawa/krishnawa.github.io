/*
 * Bus animations, part 2: SPI.
 *
 * Every SPI animation by name, with its captions. The example device is
 * a MAX31856. Change the texts and values here.
 * Explained in docs/bus-animations.md.
 */
(function () {
  'use strict';
  const B = window.BusAnimation;
  if (B.widgets['spi-decode']) return; // run once
  const { put, hex, bits, el, svg, clamp, drawSignal } = B;

  const NAMES = ['b7', 'b6', 'b5', 'b4', 'b3', 'b2', 'b1', 'b0'];

  /* Builds one SPI mode 1 transfer: change on the rising edge, read on the falling edge. */
  class SPI {
    constructor(title) {
      this.sc = {
        title, devices: [{ name: 'MAX31856' }], layout: 'direct',
        signals: { CS: [], SCLK: [], MOSI: [], MISO: [] },
        samples: [], slots: [], phases: []
      };
      this.t = 0;
      const s = this.sc.signals;
      put(s.CS, 0, 1, 'mcu');
      put(s.SCLK, 0, 0, 'mcu');
      put(s.MOSI, 0, 0, 'mcu');
      put(s.MISO, 0, 'z', 'idle');
    }

    phase(o) {
      const p = Object.assign({ start: this.t, dir: 'right', by: 'mcu' }, o);
      this.sc.phases.push(p);
      return p;
    }

    slot(phase, extra) {
      this.sc.slots.push(Object.assign({ phase, i: this.t - phase.start }, extra));
      this.t += 1;
      phase.stop = this.t;
    }

    select(text, o) {
      const p = this.phase(Object.assign({ label: 'CS low', short: 'CS', text, mcu: 'selecting', dev: 'awake', cells: [[{ name: 'CS', value: '0  (selected)', t: this.t, by: 'mcu' }]] }, o));
      put(this.sc.signals.CS, this.t + 0.4, 0, 'mcu');
      this.slot(p, { hold: 2 });
      return this;
    }

    release(text, o) {
      const p = this.phase(Object.assign({ label: 'CS high', short: 'CS', text, mcu: 'done', dev: 'ignoring bus', cells: [[{ name: 'CS', value: '1  (released)', t: this.t, by: 'mcu' }]] }, o));
      put(this.sc.signals.CS, this.t + 0.5, 1, 'mcu');
      put(this.sc.signals.MISO, this.t + 0.5, 'z', 'idle');
      this.slot(p, { hold: 2 });
      return this;
    }

    /* miso = null means the device leaves the line floating. */
    byte(mosi, miso, o) {
      const s = this.sc.signals;
      const a = bits(mosi);
      const b = miso == null ? null : bits(miso);
      const p = this.phase(Object.assign({ short: miso == null ? hex(mosi) : hex(miso) }, o));
      p.cells = [
        NAMES.map((n, i) => ({ name: i ? n : 'MOSI', value: a[i], t: this.t + i, by: 'mcu' })),
        NAMES.map((n, i) => ({ name: i ? n : 'MISO', value: b ? b[i] : '–', t: this.t + i, by: b ? 'dev' : '' }))
      ];
      for (let i = 0; i < 8; i++) {
        const t = this.t;
        put(s.SCLK, t + 0.12, 1, 'mcu');
        put(s.MOSI, t + 0.12, +a[i], 'mcu');
        put(s.MISO, t + 0.12, b ? +b[i] : 'z', b ? 'dev' : 'idle');
        put(s.SCLK, t + 0.62, 0, 'mcu');
        this.sc.samples.push({ line: 'MOSI', t: t + 0.62 });
        if (b) this.sc.samples.push({ line: 'MISO', t: t + 0.62 });
        const moves = { MOSI: { by: 'mcu', value: a[i] } };
        if (b) moves.MISO = { by: 'dev', value: b[i] };
        this.slot(p, { moves });
      }
      return this;
    }

    done() { return this.sc; }
  }

  B.scenarios['spi-ping'] = () => new SPI('Is it alive? Read register 0x01')
    .select('SPI has no address. The MCU picks a device by pulling its own CS wire low. The falling edge also tells the chip: a new command starts now.')
    .byte(0x01, null, { label: 'register 0x01, read', mcu: 'sending 0x01', dev: 'reading MOSI', text: 'The first byte is the register number. On this chip the top bit chooses the direction: 0 = read, 1 = write. The MAX31856 does not drive MISO yet, so the line floats.' })
    .byte(0x00, 0x03, { label: '0x00 out, 0x03 back', dir: 'both', by: 'mcu', mcu: 'dummy 0x00', dev: 'sending 0x03', text: 'To receive a byte the MCU must make 8 more clocks, and it can only do that by sending something. So it sends a dummy 0x00, and 0x03 comes back at the same time.' })
    .release('0x03 is the power-up value of this register in the datasheet. We got exactly that, so wiring, mode and chip select all work.', { mcu: '0x03, correct!' })
    .done();

  B.scenarios['spi-dead'] = () => {
    const sc = new SPI('Same read, but the MISO wire is broken')
      .select('CS goes low as usual.', { dev: 'awake' })
      .byte(0x01, null, { label: 'register 0x01, read', mcu: 'sending 0x01', dev: 'reading MOSI', text: 'The command goes out as usual. SPI has no ACK, so the MCU cannot notice that anything is wrong.' })
      .byte(0x00, null, { label: '0x00 out, nothing back', bad: true, short: '???', mcu: 'reads garbage', dev: 'not heard', text: 'The MCU still samples MISO 8 times, but nothing drives the wire. You usually get 0x00 or 0xFF, and SPI.transfer() reports no error at all.' })
      .release('That is why an SPI driver must read back a value it already knows. It is the only ping SPI has.', { mcu: 'no error shown' })
      .done();
    return sc;
  };

  B.scenarios['spi-write'] = () => new SPI('Write 0x04 to register 0x01')
    .select('A new transfer, so CS goes low again.')
    .byte(0x81, null, { label: 'register 0x01, write', mcu: 'sending 0x81', dev: 'reading MOSI', text: 'Register 0x01 with the top bit set gives 0x81. That top bit says: this is a write.' })
    .byte(0x04, null, { label: 'value 0x04', mcu: 'sending 0x04', dev: 'storing', text: 'The next byte is the value. 0x04 selects thermocouple type N. No ACK comes back. If you want to be sure, read the register again.' })
    .release('CS goes high and the write is finished.', { dev: 'type N set' })
    .done();

  B.scenarios['spi-read'] = () => new SPI('Burst read: 3 temperature bytes')
    .select('One CS pulse will cover the whole transfer.')
    .byte(0x0c, null, { label: 'register 0x0C, read', mcu: 'sending 0x0C', dev: 'reading MOSI', text: 'Start at register 0x0C, the high byte of the temperature. The top bit is 0, so this is a read.' })
    .byte(0x00, 0x12, { label: '0x0C → 0x12', dir: 'both', mcu: 'dummy 0x00', dev: 'sending 0x0C', text: 'First data byte. As long as CS stays low, the chip moves to the next register by itself.' })
    .byte(0x00, 0xc8, { label: '0x0D → 0xC8', dir: 'both', mcu: 'dummy 0x00', dev: 'sending 0x0D', text: 'Register 0x0D follows without sending a new address. This is called auto-increment or burst read.' })
    .byte(0x00, 0x80, { label: '0x0E → 0x80', dir: 'both', mcu: 'dummy 0x00', dev: 'sending 0x0E', text: 'The last byte. Reading all three in one transfer also makes sure they belong to the same measurement.' })
    .release('Joined together they are 0x12C880. Shift right by 5 and multiply by 0.0078125: 300.53 °C.', { mcu: '300.53 °C' })
    .done();

  /* Two shift registers joined in a ring. */
  B.widgets['spi-ring'] = (root) => {
    root.textContent = '';
    const A = bits(0xb2);
    const D = bits(0x1c);
    el('div', { class: 'ba-title' }, root, 'Two shift registers in a ring');
    const pic = svg('svg', { 'aria-hidden': 'true' }, root);
    const cap = el('div', { class: 'ba-caption', style: 'min-height:4.6em' }, root);
    const ctl = el('div', { class: 'ba-controls' }, root);
    const clock = el('button', { type: 'button', class: 'main' }, ctl, 'Clock');
    const reset = el('button', { type: 'button' }, ctl, 'Reset');
    let n = 0;
    let t = 0;
    let raf = 0;
    let geo = null;

    const build = () => {
      const w = Math.round(pic.getBoundingClientRect().width);
      if (!w || (geo && geo.w === w)) return;
      const h = 216;
      pic.textContent = '';
      pic.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const pad = 34;
      const cw = Math.min(58, (w - pad * 2) / 8);
      const x0 = (w - cw * 8) / 2;
      const yA = 58;
      const yB = 158;
      svg('text', { x: x0, y: 22, 'font-size': 13.5, 'font-weight': 700 }, pic, 'MCU register');
      svg('text', { x: x0, y: 208, 'font-size': 13.5, 'font-weight': 700 }, pic, 'Device register');
      const va = svg('text', { x: x0 + cw * 8, y: 22, 'text-anchor': 'end', 'font-size': 13.5, class: 'mono' }, pic);
      const vb = svg('text', { x: x0 + cw * 8, y: 208, 'text-anchor': 'end', 'font-size': 13.5, class: 'mono' }, pic);
      const xl = x0 - 16;
      const xr = x0 + cw * 8 + 16;
      svg('path', { d: `M${x0} ${yA}H${xl}V${yB}H${x0}`, fill: 'none', stroke: 'var(--ba-mcu)', 'stroke-width': 2.5 }, pic);
      svg('path', { d: `M${xr - 16} ${yB}H${xr}V${yA}H${xr - 16}`, fill: 'none', stroke: 'var(--ba-dev)', 'stroke-width': 2.5 }, pic);
      svg('text', { x: xl + 10, y: 112, 'font-size': 12.5, 'font-weight': 700, class: 'mono' }, pic, 'MOSI ↓');
      svg('text', { x: xr - 10, y: 112, 'text-anchor': 'end', 'font-size': 12.5, 'font-weight': 700, class: 'mono' }, pic, '↑ MISO');
      for (let i = 0; i < 8; i++) {
        [yA, yB].forEach((y) => svg('rect', { x: x0 + i * cw + 1.5, y: y - 19, width: cw - 3, height: 38, rx: 4, fill: 'var(--ba-chip)', stroke: 'var(--ba-line)' }, pic));
      }
      [['MSB', x0 + cw / 2, yA - 24], ['LSB', x0 + cw * 7.5, yA - 24], ['LSB', x0 + cw / 2, yB + 32], ['MSB', x0 + cw * 7.5, yB + 32]]
        .forEach(([s, x, y]) => svg('text', { x, y, 'text-anchor': 'middle', 'font-size': 11, style: 'fill:var(--ba-soft)' }, pic, s));
      /* Ring slots: 0-7 is the MCU from LSB to MSB, 8-15 the device from LSB to MSB. */
      const pos = (s) => {
        s = ((s % 16) + 16) % 16;
        const f = s % 8;
        const top = s < 8;
        const xAt = (k) => (top ? x0 + cw * (7.5 - k) : x0 + cw * (0.5 + k));
        if (f <= 7) return [xAt(f), top ? yA : yB];
        const u = f - 7;
        const xe = top ? xl : xr;
        const from = top ? yA : yB;
        const to = top ? yB : yA;
        if (u < 0.3) return [xAt(7) + (xe - xAt(7)) * (u / 0.3), from];
        if (u < 0.7) return [xe, from + (to - from) * ((u - 0.3) / 0.4)];
        return [xe + (xAt(7) - xe) * ((u - 0.7) / 0.3), to];
      };
      const toks = [];
      for (let i = 0; i < 8; i++) {
        [['mcu', A[7 - i], i], ['dev', D[7 - i], i + 8]].forEach(([by, v, s]) => {
          const g = svg('g', {}, pic);
          svg('circle', { r: Math.min(14, cw / 2 - 3), fill: B.COLOR[by] }, g);
          svg('text', { y: 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, class: 'mono', style: 'fill:var(--ba-card)' }, g, v);
          toks.push({ g, s, v });
        });
      }
      geo = { w, pos, toks, va, vb };
      draw();
    };

    const draw = () => {
      if (!geo) return;
      geo.toks.forEach((k) => {
        const [x, y] = geo.pos(k.s + t);
        k.g.setAttribute('transform', `translate(${x} ${y})`);
      });
      if (t === n) {
        const reg = (base) => {
          let v = 0;
          geo.toks.forEach((k) => {
            const s = (k.s + n) % 16;
            if (s >= base && s < base + 8) v |= +k.v << (s - base);
          });
          return hex(v);
        };
        geo.va.textContent = reg(0);
        geo.vb.textContent = reg(8);
      }
      cap.textContent = n === 0 ? 'The MCU holds 0xB2 and the device holds 0x1C. Press Clock. Each clock pulse moves every bit one place along the ring.'
        : n < 8 ? `Clock ${n} of 8. One bit left on MOSI and, at the same moment, one bit arrived on MISO.`
          : 'After 8 clocks the two bytes have changed places. The MCU sent 0xB2 and received 0x1C. There is no "send only" in SPI: every byte out brings a byte in.';
      clock.disabled = n >= 8;
      clock.style.opacity = n >= 8 ? 0.5 : 1;
    };

    clock.addEventListener('click', () => {
      if (n >= 8) return;
      cancelAnimationFrame(raf);
      t = n;
      n += 1;
      const from = t;
      const t0 = performance.now();
      const go = (now) => {
        const f = clamp((now - t0) / 550, 0, 1);
        t = f === 1 ? n : from + f * f * (3 - 2 * f);
        draw();
        if (f < 1) raf = requestAnimationFrame(go);
      };
      raf = requestAnimationFrame(go);
    });
    reset.addEventListener('click', () => {
      cancelAnimationFrame(raf);
      n = t = 0;
      draw();
    });
    cap.setAttribute('aria-live', 'polite');
    build();
    new ResizeObserver(build).observe(root);
  };

  /* The four clock modes side by side with the same data. */
  B.widgets['spi-modes'] = (root) => {
    root.textContent = '';
    let mode = 1;
    el('div', { class: 'ba-title' }, root, 'The four SPI modes');
    const ctl = el('div', { class: 'ba-controls', role: 'group', 'aria-label': 'SPI mode' }, root);
    const btns = [0, 1, 2, 3].map((m) => {
      const b = el('button', { type: 'button' }, ctl, 'Mode ' + m);
      b.addEventListener('click', () => { mode = m; show(); });
      return b;
    });
    const pic = svg('svg', { 'aria-hidden': 'true', style: 'margin-top:.75rem' }, root);
    const cap = el('div', { class: 'ba-caption', style: 'min-height:4.6em', 'aria-live': 'polite' }, root);
    const data = [1, 0, 1, 1, 0];
    const show = () => {
      const w = Math.round(pic.getBoundingClientRect().width);
      if (!w) return;
      const cpol = mode >> 1;
      const cpha = mode & 1;
      btns.forEach((b, m) => b.setAttribute('aria-pressed', m === mode));
      pic.textContent = '';
      const h = 158;
      pic.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const end = data.length + 1.4;
      const x = (t) => 52 + (t / end) * (w - 56);
      const cs = [];
      const clk = [];
      const mosi = [];
      put(cs, 0, 1, 'mcu');
      put(cs, 0.25, 0, 'mcu');
      put(cs, end - 0.25, 1, 'mcu');
      put(clk, 0, cpol, 'mcu');
      put(mosi, 0, 0, 'mcu');
      const marks = [];
      data.forEach((v, i) => {
        const lead = 0.75 + i;
        put(clk, lead, 1 - cpol, 'mcu');
        put(clk, lead + 0.5, cpol, 'mcu');
        put(mosi, cpha ? lead : Math.max(0.35, lead - 0.5), v, 'mcu');
        marks.push({ t: lead + (cpha ? 0.5 : 0), v });
      });
      marks.forEach((m) => svg('path', { d: `M${x(m.t)} 52V146`, stroke: 'var(--ba-dev)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, pic));
      [['CS', cs, 8], ['SCLK', clk, 58], ['MOSI', mosi, 108]].forEach(([n, sig, y]) => {
        svg('text', { x: 0, y: y + 21, 'font-size': 12, 'font-weight': 700, class: 'mono' }, pic, n);
        drawSignal(pic, sig, end, x, y + 4, y + 32, false);
      });
      marks.forEach((m) => {
        svg('circle', { cx: x(m.t), cy: m.v ? 112 : 140, r: 4.5, fill: 'var(--ba-dev)' }, pic);
      });
      const rising = cpol === cpha;
      cap.textContent = `Mode ${mode} (CPOL = ${cpol}, CPHA = ${cpha}). The clock rests ${cpol ? 'high' : 'low'}. Bits are read on the ${rising ? 'rising' : 'falling'} edge (orange) and changed on the ${rising ? 'falling' : 'rising'} edge. ` +
        (cpha ? 'The MAX31856 accepts this mode, because it needs CPHA = 1.' : 'The MAX31856 does not work in this mode, because it needs CPHA = 1.');
    };
    show();
    let last = 0;
    new ResizeObserver(() => { const w = root.clientWidth; if (w !== last) { last = w; show(); } }).observe(root);
  };

  /* Bytes to degrees, live. */
  B.widgets['spi-decode'] = (root) => {
    root.textContent = '';
    el('div', { class: 'ba-title' }, root, 'From three bytes to degrees');
    const f = el('div', { class: 'ba-field' }, root);
    el('label', { for: 'ba-tc' }, f, 'Thermocouple temperature');
    const out = el('b', { class: 'mono' }, f);
    const inp = el('input', { id: 'ba-tc', type: 'range', min: -200, max: 1300, step: 0.0078125, value: 300.53125 }, f);
    const rows = [0, 1, 2].map((r) => {
      const row = el('div', { class: 'ba-cells' }, root);
      return Array.from({ length: 8 }, (_, i) => {
        const k = r * 8 + i;
        const d = el('div', { class: 'ba-cell ' + (k < 19 ? 'dev' : '') }, row);
        el('small', {}, d, i ? (k < 19 ? 'T' + (18 - k) : '-') : '0x0' + 'CDE'[r]);
        return el('b', { class: 'mono' }, d);
      });
    });
    const list = el('ol', { class: 'ba-math' }, root);
    const li = [0, 1, 2, 3].map(() => el('li', {}, list));
    const show = () => {
      const c = +inp.value;
      const n = Math.round(c / 0.0078125);
      const reg = (n * 32) & 0xffffff;
      const by = [reg >> 16, (reg >> 8) & 255, reg & 255];
      out.textContent = c.toFixed(2) + ' °C';
      by.forEach((v, r) => bits(v).split('').forEach((b, i) => { rows[r][i].textContent = b; }));
      const top = hex((reg * 256) >>> 0, 8);
      li[0].innerHTML = `1. The chip sends <span class="mono">${by.map((v) => hex(v)).join(', ')}</span>.`;
      li[1].innerHTML = `2. Put them at the top of a 32-bit number: <span class="mono">${top}</span>`;
      li[2].innerHTML = `3. Shift right by 13 (8 unused + 5 empty bits): <span class="mono">(int32_t)${top} &gt;&gt; 13 = ${n}</span>`;
      li[3].innerHTML = `4. Multiply by the step size: <span class="mono">${n} × 0.0078125 = ${c.toFixed(4)} °C</span>`;
    };
    inp.addEventListener('input', show);
    show();
  };
})();
