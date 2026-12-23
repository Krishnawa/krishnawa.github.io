/*
 * Bus animations, part 2: I2C.
 *
 * Every I2C animation by name, with its captions. The example device is
 * a TMP102 at address 0x48. Change the texts and values here.
 * Explained in docs/bus-animations.md.
 */
(function () {
  'use strict';
  const B = window.BusAnimation;
  if (B.widgets['i2c-decode']) return; // run once
  const { put, hex, bits, el, svg } = B;

  const TMP = { name: 'TMP102', address: 0x48 };
  const OLED = { name: 'OLED', address: 0x3c };

  /* Builds slots, phases and line levels for one I2C transfer. */
  class I2C {
    constructor(title, devices) {
      this.sc = {
        title, devices, openDrain: true,
        key: [['mcu', 'MCU pulls the line low'], ['dev', 'Device pulls the line low'], ['idle', 'Released: the pull-up makes it high']],
        signals: { SCL: [], SDA: [] },
        samples: [], slots: [], phases: []
      };
      this.t = 0;
      put(this.sc.signals.SCL, 0, 1, 'idle');
      put(this.sc.signals.SDA, 0, 1, 'idle');
    }

    scl(t, v) { put(this.sc.signals.SCL, t, v, v ? 'idle' : 'mcu'); }
    sda(t, v, by) { put(this.sc.signals.SDA, t, v, v ? 'idle' : by); }

    phase(o) {
      const p = Object.assign({ start: this.t, dir: 'right', by: 'mcu', cells: [[]] }, o);
      this.sc.phases.push(p);
      return p;
    }

    slot(phase, extra) {
      this.sc.slots.push(Object.assign({ phase, i: this.t - phase.start }, extra));
      this.t += 1;
      phase.stop = this.t;
    }

    clockBit(v, by) {
      const t = this.t;
      this.scl(t, 0);
      this.sda(t + 0.1, v, by);
      this.scl(t + 0.35, 1);
      this.sc.samples.push({ line: 'SDA', t: t + 0.58 });
      this.scl(t + 0.82, 0);
    }

    start(text, o) {
      const p = this.phase(Object.assign({ label: 'START', short: 'START', text, mcu: 'START', cells: [[{ name: 'START', value: 'SDA falls, SCL high', t: this.t, by: 'mcu' }]] }, o));
      this.sda(this.t + 0.4, 0, 'mcu');
      this.scl(this.t + 0.8, 0);
      this.slot(p, { hold: 2 });
      return this;
    }

    restart(text, o) {
      const p = this.phase(Object.assign({ label: 'repeated START', short: 'Sr', text, mcu: 'START again', cells: [[{ name: 'START', value: 'SDA falls, SCL high', t: this.t, by: 'mcu' }]] }, o));
      const t = this.t;
      this.sda(t + 0.1, 1);
      this.scl(t + 0.35, 1);
      this.sda(t + 0.6, 0, 'mcu');
      this.scl(t + 0.85, 0);
      this.slot(p, { hold: 2.5 });
      return this;
    }

    stop(text, o) {
      const p = this.phase(Object.assign({ label: 'STOP', short: 'STOP', text, mcu: 'STOP', cells: [[{ name: 'STOP', value: 'SDA rises, SCL high', t: this.t, by: 'mcu' }]] }, o));
      const t = this.t;
      this.sda(t + 0.1, 0, 'mcu');
      this.scl(t + 0.35, 1);
      this.sda(t + 0.65, 1);
      this.slot(p, { hold: 2 });
      return this;
    }

    byte(v, by, names, o) {
      const s = bits(v);
      const p = this.phase(Object.assign({ by, dir: by === 'mcu' ? 'right' : 'left', short: hex(v) }, o));
      p.cells = [names.map((name, i) => ({ name, value: s[i], t: this.t + i, by }))];
      for (let i = 0; i < 8; i++) {
        this.clockBit(+s[i], by);
        this.slot(p, { move: { by, value: s[i] } });
      }
      return this;
    }

    address(a, read, o) {
      return this.byte((a << 1) | (read ? 1 : 0), 'mcu', ['A6', 'A5', 'A4', 'A3', 'A2', 'A1', 'A0', 'R/W'],
        Object.assign({ label: `address ${hex(a)} + ${read ? 'read' : 'write'}`, short: `${hex(a)} + ${read ? 'R' : 'W'}` }, o));
    }

    data(v, by, o) {
      return this.byte(v, by, ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], o);
    }

    /* by: who pulls low. ack=false leaves the line high. */
    ack(by, ok, text, o) {
      const right = by === 'mcu';
      const p = this.phase(Object.assign({
        by: ok || right ? by : 'idle', dir: right ? 'right' : 'left', bad: !ok && !right,
        label: ok ? 'ACK' : 'NACK', short: ok ? 'ACK' : 'NACK', text,
        cells: [[{ name: ok ? 'ACK' : 'NACK', value: ok ? '0  (SDA pulled low)' : '1  (SDA left high)', t: this.t, by: ok ? by : '' }]]
      }, o));
      this.clockBit(ok ? 0 : 1, by);
      this.slot(p, { hold: 2.2, move: ok || right ? { by, value: ok ? '0' : '1' } : null });
      return this;
    }

    done() { return this.sc; }
  }

  B.scenarios['i2c-start-stop'] = () => {
    const s = new I2C('START, a few bits, STOP', [TMP]);
    s.start('Both lines rest high. The MCU pulls SDA low while SCL is still high. That never happens during normal data, so every device on the bus wakes up and listens.', { dev: ['listening'] });
    const p = s.phase({ label: 'bits 1, 0, 1', short: 'data bits', mcu: 'sending bits', dev: ['reading bits'], text: 'SDA is only allowed to change while SCL is low. While SCL is high, SDA must stay still, because that is when the receiver reads it (the small circles).' });
    p.cells = [['1', '0', '1'].map((value, i) => ({ name: 'bit', value, t: s.t + i, by: 'mcu' }))];
    ['1', '0', '1'].forEach((v) => {
      s.clockBit(+v, 'mcu');
      s.slot(p, { hold: 1.6, move: { by: 'mcu', value: v } });
    });
    s.stop('SCL goes high first, then SDA rises. A rising SDA while SCL is high means STOP. The bus is free again.', { dev: ['idle'] });
    return s.done();
  };

  B.scenarios['i2c-ping'] = () => {
    const s = new I2C('Ping: is anybody at 0x48?', [OLED, TMP]);
    s.sc.peer = 'TMP102';
    s.start('The MCU opens the conversation. Both devices are on the same two wires, so both of them start listening.', { dev: ['listening', 'listening'] });
    s.address(0x48, false, {
      mcu: 'calling 0x48',
      dev: [(i, t) => (i > 0 || t % 1 > 0.6 ? '-not me' : 'comparing'), (i) => (i < 7 ? 'matches so far' : "that's me!")],
      text: 'Seven address bits go out, highest bit first, then one R/W bit (0 = write). Every device compares them with its own address. The OLED at 0x3C (0111100) differs in the very first bit, so it drops out.'
    });
    s.ack('dev', true, 'The MCU lets go of SDA and gives one more clock. The TMP102 pulls SDA low. That low bit is the ACK: "I am here." This single bit is the whole answer to a ping.', { who: 1, mcu: 'SDA released', dev: ['-not me', 'sending ACK'] });
    s.stop('We only wanted to know if it is there, so the MCU closes the conversation without sending any data.', { mcu: 'found it', dev: ['idle', 'idle'] });
    return s.done();
  };

  B.scenarios['i2c-nack'] = () => {
    const s = new I2C('Ping with no answer: 0x49', [TMP]);
    s.start('Same opening as before.', { dev: ['listening'] });
    s.address(0x49, false, { mcu: 'calling 0x49', dev: [(i) => (i < 6 ? 'matches so far' : '-not me')], text: '0x49 differs from 0x48 only in A0, the last address bit. The TMP102 follows along for six bits, then drops out.' });
    s.ack('dev', false, 'The MCU releases SDA and gives the ninth clock, but nobody pulls the line low. The pull-up keeps it high, and the MCU reads 1. NACK is not a message somebody sends. It is silence.', { mcu: 'reads 1', dev: ['-not me'], label: 'NACK (no answer)' });
    s.stop('The MCU gives up and frees the bus. In Arduino code, endTransmission() returns 2 here.', { mcu: 'nobody there', dev: ['idle'] });
    return s.done();
  };

  B.scenarios['i2c-write'] = () => {
    const s = new I2C('Write 0x61A0 to the config register', [TMP]);
    s.start('Every transfer begins the same way.', { dev: ['listening'] });
    s.address(0x48, false, { mcu: 'calling 0x48', dev: [(i) => (i < 7 ? 'comparing' : "that's me!")], text: 'Address 0x48 with R/W = 0. On the wire this byte is 1001 0000, which is 0x90.' });
    s.ack('dev', true, 'The TMP102 answers. Now the MCU may continue.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.data(0x01, 'mcu', { label: 'register 0x01 (config)', mcu: 'which register', dev: ['pointer = 0x01'], text: 'The first data byte after the address is not a value. The TMP102 stores it in its pointer register. It says which register the next bytes belong to.' });
    s.ack('dev', true, 'Received. Every byte gets its own ACK, not only the address.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.data(0x61, 'mcu', { label: 'high byte 0x61', mcu: 'sending data', dev: ['storing'], text: 'The power-up value of this byte is 0x60. We set bit 0 (SD, shutdown), so it becomes 0x61. High byte first: that is the order this chip wants.' });
    s.ack('dev', true, 'Received.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.data(0xa0, 'mcu', { label: 'low byte 0xA0', mcu: 'sending data', dev: ['storing'], text: 'The second byte stays at its power-up value, 0xA0. We must send it anyway, because the register is 16 bits wide.' });
    s.ack('dev', true, 'Received. The register now holds 0x61A0 and the sensor goes to sleep.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.stop('Done. The bus is free.', { dev: ['shutdown'] });
    return s.done();
  };

  B.scenarios['i2c-read'] = () => {
    const s = new I2C('Read the temperature: 26.25 °C', [TMP]);
    s.start('Part one: tell the sensor which register we want.', { dev: ['listening'] });
    s.address(0x48, false, { mcu: 'calling 0x48', dev: [(i) => (i < 7 ? 'comparing' : "that's me!")], text: 'We want to read, but R/W is 0 (write). That is not a mistake. First we have to write the register number.' });
    s.ack('dev', true, 'The TMP102 is here.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.data(0x00, 'mcu', { label: 'register 0x00 (temp)', mcu: 'which register', dev: ['pointer = 0x00'], text: 'Register 0x00 is the temperature register. The sensor moves its pointer there.' });
    s.ack('dev', true, 'Pointer set.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.restart('Part two: turn the bus around. A START without a STOP before it keeps the bus ours, so no other controller can sneak in between.', { dev: ['listening'] });
    s.address(0x48, true, { mcu: 'calling 0x48', dev: [(i) => (i < 7 ? 'comparing' : 'my turn to talk')], text: 'Same address, but now R/W = 1. The byte on the wire is 0x91. After this ACK the sensor will drive SDA.' });
    s.ack('dev', true, 'The TMP102 is ready to send.', { mcu: 'SDA released', dev: ['sending ACK'] });
    s.data(0x1a, 'dev', { label: 'high byte 0x1A', mcu: 'clock + listen', dev: ['sending data'], text: 'Watch the colour change: the sensor now controls SDA. The MCU still makes every clock pulse. The device never clocks by itself.' });
    s.ack('mcu', true, 'Now the MCU is the receiver, so the MCU sends the ACK. It means: "Got it, send the next byte."', { label: 'ACK (from MCU)', mcu: 'sending ACK', dev: ['SDA released'] });
    s.data(0x40, 'dev', { label: 'low byte 0x40', mcu: 'clock + listen', dev: ['sending data'], text: 'The second byte arrives. 0x1A and 0x40 together hold the temperature.' });
    s.ack('mcu', false, 'The MCU leaves SDA high on purpose. This NACK is not an error. It means: "That was the last byte I want, let go of the line."', { label: 'NACK (last byte)', mcu: 'no more, thanks', dev: ['SDA released'] });
    s.stop('Finished. 0x1A40 shifted right by 4 is 420, and 420 × 0.0625 = 26.25 °C.', { mcu: '26.25 °C', dev: ['idle'] });
    return s.done();
  };

  /* Address scanner: 0x08 to 0x77, with devices at 0x3C and 0x48. */
  B.widgets['i2c-scan'] = (root) => {
    root.textContent = '';
    el('div', { class: 'ba-title' }, root, 'Scan: ping every address');
    const grid = el('div', { class: 'ba-scan mono', 'aria-hidden': 'true' }, root);
    const found = { 0x3c: 'the OLED', 0x48: 'the TMP102' };
    const cells = [];
    for (let a = 0; a < 128; a++) {
      const c = el('span', {}, grid, a.toString(16).toUpperCase().padStart(2, '0'));
      if (a < 8 || a > 0x77) c.className = 'res';
      cells.push(c);
    }
    const cap = el('div', { class: 'ba-caption', style: 'min-height:3em' }, root, 'The faded addresses at both ends are reserved by the I2C specification, so the scan runs from 0x08 to 0x77.');
    const ctl = el('div', { class: 'ba-controls' }, root);
    const btn = el('button', { type: 'button', class: 'main' }, ctl, 'Scan');
    let timer = null;
    const stop = () => { clearTimeout(timer); timer = null; };
    btn.addEventListener('click', () => {
      stop();
      cells.forEach((c, a) => { if (a >= 8 && a <= 0x77) c.className = ''; });
      cap.removeAttribute('aria-live');
      btn.textContent = 'Scan again';
      let a = 8;
      const next = () => {
        if (a > 8) cells[a - 1].className = found[a - 1] ? 'hit' : 'miss';
        if (a > 0x77) {
          cap.setAttribute('aria-live', 'polite');
          cap.textContent = 'Scan finished: 112 addresses pinged, 2 answered. 0x3C is the OLED and 0x48 is the TMP102.';
          return;
        }
        cells[a].className = 'now';
        cap.textContent = found[a] ? `${hex(a)}: ACK! That is ${found[a]}.` : `${hex(a)}: NACK, nobody there.`;
        timer = setTimeout(next, found[a++] ? 1100 : 45);
      };
      next();
    });
  };

  /* Bytes to degrees, live. */
  B.widgets['i2c-decode'] = (root) => {
    root.textContent = '';
    el('div', { class: 'ba-title' }, root, 'From two bytes to degrees');
    const f = el('div', { class: 'ba-field' }, root);
    el('label', { for: 'ba-tmp' }, f, 'Temperature at the sensor');
    const out = el('b', { class: 'mono' }, f);
    const inp = el('input', { id: 'ba-tmp', type: 'range', min: -40, max: 125, step: 0.0625, value: 26.25 }, f);
    const rows = [0, 1].map(() => el('div', { class: 'ba-cells' }, root));
    const cells = Array.from({ length: 16 }, (_, i) => {
      const d = el('div', { class: 'ba-cell ' + (i < 12 ? 'dev' : '') }, rows[i >> 3]);
      el('small', {}, d, i < 12 ? 'T' + (11 - i) : '-');
      return el('b', { class: 'mono' }, d);
    });
    const list = el('ol', { class: 'ba-math' }, root);
    const li = [0, 1, 2, 3].map(() => el('li', {}, list));
    const show = () => {
      const c = +inp.value;
      const n = Math.round(c / 0.0625);
      const reg = (n << 4) & 0xffff;
      out.textContent = c.toFixed(4) + ' °C';
      bits(reg, 16).split('').forEach((b, i) => { cells[i].textContent = b; });
      li[0].innerHTML = `1. The sensor sends <span class="mono">${hex(reg >> 8)}</span> and <span class="mono">${hex(reg & 255)}</span>.`;
      li[1].innerHTML = `2. Join them: <span class="mono">(${hex(reg >> 8)} &lt;&lt; 8) | ${hex(reg & 255)} = ${hex(reg, 4)}</span>`;
      li[2].innerHTML = `3. Drop the 4 empty bits: <span class="mono">(int16_t)${hex(reg, 4)} &gt;&gt; 4 = ${n}</span>${n < 0 ? ' (the top bit is 1, so int16_t makes it negative)' : ''}`;
      li[3].innerHTML = `4. Multiply by the step size: <span class="mono">${n} × 0.0625 = ${c.toFixed(4)} °C</span>`;
    };
    inp.addEventListener('input', show);
    show();
  };

  /* Pull-up and capacitance against the rise-time limits of the I2C spec. */
  B.widgets['i2c-pullup'] = (root) => {
    root.textContent = '';
    el('div', { class: 'ba-title' }, root, 'Why the pull-up value matters');
    const slider = (id, label, attrs) => {
      const f = el('div', { class: 'ba-field' }, root);
      el('label', { for: id }, f, label);
      const out = el('b', { class: 'mono' }, f);
      const input = el('input', Object.assign({ id, type: 'range' }, attrs), f);
      input.addEventListener('input', () => show());
      return { out, input };
    };
    const r = slider('ba-r', 'Pull-up resistor', { min: 1, max: 22, step: 0.1, value: 4.7 });
    const c = slider('ba-c', 'Bus capacitance (wires + pins)', { min: 20, max: 400, step: 10, value: 100 });
    const pic = svg('svg', { 'aria-hidden': 'true' }, root);
    const cap = el('div', { class: 'ba-caption', style: 'min-height:4.5em' }, root);
    const show = () => {
      const R = +r.input.value;
      const C = +c.input.value;
      const tau = R * C; /* kohm x pF = ns */
      const tr = 0.8473 * tau;
      r.out.textContent = R.toFixed(1) + ' kΩ';
      c.out.textContent = C + ' pF';
      const w = Math.round(pic.getBoundingClientRect().width) || 600;
      const h = 130;
      pic.setAttribute('viewBox', `0 0 ${w} ${h}`);
      pic.textContent = '';
      const period = 5000; /* two 400 kHz clocks */
      const X = (ns) => 44 + (ns / period) * (w - 48);
      const Y = (v) => 112 - v * 96;
      [[0.7, 'high'], [0.3, 'low']].forEach(([v, n]) => {
        svg('path', { d: `M44 ${Y(v)}H${w}`, stroke: 'var(--ba-line)', 'stroke-dasharray': '4 4' }, pic);
        svg('text', { x: 0, y: Y(v) + 4, 'font-size': 12 }, pic, n);
      });
      let d = `M${X(0)} ${Y(0)}`;
      let v = 0;
      for (let ns = 0; ns <= period; ns += 10) {
        const up = ns % 2500 >= 1300;
        v = up ? 1 - (1 - v) * Math.exp(-10 / tau) : v * Math.exp(-10 / 15);
        d += `L${X(ns).toFixed(1)} ${Y(v).toFixed(1)}`;
      }
      const ok400 = tr <= 300;
      const ok100 = tr <= 1000;
      const col = ok400 ? 'var(--ba-ok)' : ok100 ? 'var(--ba-dev)' : 'var(--ba-bad)';
      svg('path', { d, fill: 'none', stroke: col, 'stroke-width': 2.25 }, pic);
      cap.textContent = `Rise time is about ${Math.round(tr)} ns. ` +
        (ok400 ? 'Good for 400 kHz (limit 300 ns) and 100 kHz (limit 1000 ns).'
          : ok100 ? 'Too slow for 400 kHz (limit 300 ns), fine at 100 kHz (limit 1000 ns).'
            : 'Too slow even for 100 kHz (limit 1000 ns). Use a smaller resistor or shorter wires.') +
        ' The curve shows SCL at 400 kHz.';
    };
    show();
    new ResizeObserver(() => { const w = pic.getBoundingClientRect().width; if (Math.round(w) !== pic._w) { pic._w = Math.round(w); show(); } }).observe(root);
  };
})();
