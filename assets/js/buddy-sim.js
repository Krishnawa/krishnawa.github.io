// The desk buddy in a web page. The screen is the real firmware UI, compiled to WebAssembly
// (buddy-core.js). This file is everything around it: the knob, the desk, and a make-believe PC.
(function () {
  'use strict';
  const W = 416, H = 240, REFRESH_MS = 350; // the e-ink panel needs about this long per change
  const TRACKS = [
    { title: 'Midnight Solder', artist: 'The Flux Capacitors', dur: 214 },
    { title: 'Pull-Up Blues', artist: 'Low Side Drivers', dur: 187 },
    { title: 'Ground Loop', artist: 'Star Point', dur: 251 }
  ];
  const POWER = { lock: 'locked the PC', sleep: 'put the PC to sleep', logout: 'logged you out', restart: 'restarted the PC', shutdown: 'shut the PC down' };

  const HTML = `
    <div class="bs-device">
      <canvas width="${W}" height="${H}" role="img" aria-label="The desk buddy's e-ink screen. Click it to use it as a touch screen."></canvas>
      <button type="button" class="bs-knob" aria-label="Knob. Arrow keys turn it, Enter presses it."></button>
    </div>
    <div class="bs-panel">
      <div class="bs-row"><span class="bs-name">Knob</span>
        <button type="button" data-turn="-1">Turn left</button><button type="button" data-turn="1">Turn right</button>
        <button type="button" data-press="0">Press</button><button type="button" data-press="1">Double press</button>
        <button type="button" data-press="2">Hold (menu)</button></div>
      <div class="bs-row"><span class="bs-name">You</span>
        <button type="button" data-do="seat" aria-pressed="true">Sitting here</button>
        <button type="button" data-do="wave">Wave</button><button type="button" data-do="left">Swipe left</button>
        <button type="button" data-do="right">Swipe right</button><button type="button" data-do="skip">Skip 45 min</button></div>
      <div class="bs-row"><span class="bs-name">Room and PC</span>
        <label>Light <input type="range" data-in="lux" min="0" max="100" value="70"><output></output></label>
        <label>CPU <input type="range" data-in="cpu" min="0" max="100" value="25"><output></output></label></div>
      <div class="bs-row"><span class="bs-name"></span>
        <button type="button" data-do="pc" aria-pressed="true">PC is on</button>
        <button type="button" data-do="sound" aria-pressed="false">Sound off</button></div>
      <p class="bs-log" role="status">Turn the knob to change the volume, or hold it for the menu.</p>
    </div>`;

  function start(root, Core) {
    root.innerHTML = HTML;
    const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
    const knob = root.querySelector('.bs-knob'), log = root.querySelector('.bs-log');
    const btn = (name) => root.querySelector(`[data-do="${name}"]`);
    let core = null, skipped = 0, t0 = performance.now(), dirty = true, shownAt = -1e9;
    const now = () => Math.floor(performance.now() - t0 + skipped);
    const inbox = [];

    const pc = { on: true, wakeAt: 0, track: 0, playing: true, pos: 47, posAt: 0, vol: 46, muted: false, bt: true, wifi: true, work: 9780, streak: 1500, here: true,
      devices: [{ id: 'a', name: 'Headphones', on: true }, { id: 'b', name: 'Desk speaker', on: false }] };
    const say = (s) => { log.textContent = s; };
    const send = (o) => core.ccall('buddy_line', null, ['string', 'number'], [JSON.stringify(o), now()]);

    const position = () => {
      const p = pc.pos + (pc.playing ? (now() - pc.posAt) / 1000 : 0);
      return Math.min(p, TRACKS[pc.track].dur);
    };
    const setPos = (p) => { pc.pos = Math.max(0, Math.min(TRACKS[pc.track].dur, p)); pc.posAt = now(); };
    const media = () => send({ t: 'media', title: TRACKS[pc.track].title, artist: TRACKS[pc.track].artist, playing: pc.playing, pos: Math.floor(position()), dur: TRACKS[pc.track].dur });
    const vol = () => send({ t: 'vol', v: pc.vol, m: pc.muted });
    const radio = () => send({ t: 'radio', bt: pc.bt, wifi: pc.wifi });
    const devices = () => send({ t: 'bt_devs', list: pc.devices });
    const work = () => send({ t: 'work', today: Math.floor(pc.work), streak: Math.floor(pc.streak), away: !pc.here });
    const time = () => { const d = new Date(Date.now() + skipped); send({ t: 'time', now: Math.floor(d / 1000) - d.getTimezoneOffset() * 60 }); };
    const weather = () => {
      const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en', { weekday: 'short' });
      send({ t: 'weather', temp: 27, code: 2, hi: 31, lo: 23, hum: 74, wind: 9, night: false, place: 'Sample city',
        days: [{ d: day(1), code: 61, hi: 30, lo: 23 }, { d: day(2), code: 0, hi: 32, lo: 22 }, { d: day(3), code: 95, hi: 29, lo: 23 }] });
    };
    let load = 25;
    const sys = () => {
      load += (+input.cpu.value - load) * 0.35 + (Math.random() - 0.5) * 9;
      load = Math.max(1, Math.min(100, load));
      send({ t: 'sys', cpu: load, ram: 48 + load * 0.12, gpu: load * 0.6, ct: 38 + load * 0.5, gt: 36 + load * 0.35, fan: 700 + load * 16 });
    };
    const all = () => { time(); work(); weather(); vol(); media(); radio(); sys(); };

    // What the PC does with a message from the buddy
    function handle(m) {
      if (!pc.on) return;
      if (m.t === 'vol') { pc.vol = Math.max(0, Math.min(100, pc.vol + m.d * 2)); vol(); say(`The PC's volume is ${pc.vol}%.`); }
      else if (m.t === 'mute') { pc.muted = !pc.muted; vol(); say(pc.muted ? 'The PC is muted.' : 'The PC is no longer muted.'); }
      else if (m.t === 'media') {
        if (m.a === 'toggle') { setPos(position()); pc.playing = !pc.playing; say(pc.playing ? 'Music plays.' : 'Music paused.'); }
        else { pc.track = (pc.track + (m.a === 'next' ? 1 : TRACKS.length - 1)) % TRACKS.length; setPos(0); say(`Now playing: ${TRACKS[pc.track].title}.`); }
        media();
      } else if (m.t === 'seek') { setPos('to' in m ? m.to : position() + m.d); media(); say(`Moved to ${Math.floor(pc.pos / 60)}:${String(Math.floor(pc.pos % 60)).padStart(2, '0')}.`); }
      else if (m.t === 'pc') { off(m.a); say(`The buddy ${POWER[m.a]}. It shows the idle clock until the PC is back.`); }
      else if (m.t === 'radio') { pc[m.k] = m.on; radio(); say(`${m.k === 'bt' ? 'Bluetooth' : 'Wi-Fi'} is ${m.on ? 'on' : 'off'}.`); }
      else if (m.t === 'bt_list') devices();
      else if (m.t === 'bt_conn') { const d = pc.devices.find((x) => x.id === m.id); if (d) { d.on = m.on; say(`${d.name} ${d.on ? 'connected' : 'disconnected'}.`); } devices(); }
      else if (m.t === 'weather') { weather(); say('Weather refreshed (sample data).'); }
      else if (m.t === 'alert') say(m.k === 'water' ? 'Time to drink water. Press the knob, or wave to be reminded later.' : 'Time for a break. Press the knob, or wave to be reminded later.');
      else if (m.t === 'presence') { pc.here = m.here; if (!m.here) pc.streak = 0; work(); }
    }
    function off(why) { pc.on = false; pc.playing = false; send({ t: 'bye', why }); mark('pc', false, 'PC is off'); }
    function on() { pc.on = true; mark('pc', true, 'PC is on'); all(); }
    function mark(name, pressed, text) { const b = btn(name); b.setAttribute('aria-pressed', pressed); b.textContent = text; }
    function pump() { while (inbox.length) handle(JSON.parse(inbox.shift())); }

    // Sound
    let audio = null;
    const TUNES = [[[2400, 12]], [[1319, 120], [1568, 120], [2093, 220]], [[1047, 180], [784, 180], [1047, 300]], [[1047, 80], [1319, 80], [1568, 140]], [[1568, 80], [2093, 120]]];
    function play(n) {
      if (!audio) return;
      let t = audio.currentTime + 0.01;
      for (const [hz, ms] of TUNES[n]) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'square'; o.frequency.value = hz; g.gain.value = 0.04;
        o.connect(g).connect(audio.destination); o.start(t); t += ms / 1000; o.stop(t);
      }
    }

    // Inputs
    let angle = 0;
    function turn(n) { say(''); angle += n * 18; knob.style.transform = `rotate(${angle}deg)`; core._buddy_turn(n, now()); pump(); }
    function press(k) { say(''); core._buddy_press(k, now()); pump(); }
    root.querySelectorAll('[data-turn]').forEach((b) => b.addEventListener('click', () => turn(+b.dataset.turn)));
    root.querySelectorAll('[data-press]').forEach((b) => b.addEventListener('click', () => press(+b.dataset.press)));
    knob.addEventListener('wheel', (e) => { e.preventDefault(); if (e.deltaY) turn(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    knob.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); turn(d); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) press(0); }
    });
    let drag = null;
    const at = (e) => { const k = knob.getBoundingClientRect(); return Math.atan2(e.clientY - (k.top + k.height / 2), e.clientX - (k.left + k.width / 2)) * 180 / Math.PI; };
    knob.addEventListener('pointerdown', (e) => { knob.setPointerCapture(e.pointerId); drag = { a: at(e), sum: 0, moved: false, at: performance.now() }; });
    knob.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const a = at(e);
      drag.sum += ((a - drag.a + 540) % 360) - 180;
      drag.a = a;
      while (Math.abs(drag.sum) >= 18) { const s = Math.sign(drag.sum); drag.sum -= s * 18; drag.moved = true; turn(s); }
    });
    knob.addEventListener('pointerup', () => { if (drag && !drag.moved) press(performance.now() - drag.at > 600 ? 2 : 0); drag = null; });
    knob.addEventListener('pointercancel', () => { drag = null; });

    let down = null;
    const spot = (e) => { const r = canvas.getBoundingClientRect(), b = canvas.clientLeft; return [(e.clientX - r.left - b) * W / canvas.clientWidth, (e.clientY - r.top - b) * H / canvas.clientHeight].map(Math.round); };
    canvas.addEventListener('pointerdown', (e) => { down = spot(e); });
    canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const [x, y] = spot(e), dx = x - down[0];
      if (Math.abs(dx) > 60) core._buddy_swipe(dx < 0 ? 1 : -1, now());
      else core._buddy_tap(down[0], down[1], now());
      down = null;
      pump();
    });
    canvas.addEventListener('pointercancel', () => { down = null; });

    const hand = (h, text) => { say(text); core._buddy_hand(h, now()); pump(); };
    btn('wave').addEventListener('click', () => hand(0, 'You waved at the buddy.'));
    btn('left').addEventListener('click', () => hand(1, 'Swiping in the air changes the track on the Media page.'));
    btn('right').addEventListener('click', () => hand(2, 'Swiping in the air changes the track on the Media page.'));
    btn('seat').addEventListener('click', () => {
      const here = !pc.here;
      pc.here = here;
      mark('seat', here, here ? 'Sitting here' : 'Away');
      say(here ? 'The radar sees you again.' : 'The chair is empty: the bee naps and the reminders wait.');
      core._buddy_presence(here, now());
      pump();
    });
    btn('pc').addEventListener('click', () => { if (pc.on) { off('shutdown'); say('The PC is off, so the buddy shows its idle clock.'); } else { on(); say('The PC is back.'); } });
    btn('sound').addEventListener('click', () => {
      if (audio) { audio.close(); audio = null; } else audio = new (window.AudioContext || window.webkitAudioContext)();
      mark('sound', !!audio, audio ? 'Sound on' : 'Sound off');
    });
    btn('skip').addEventListener('click', () => {
      say('45 minutes later.');
      for (let i = 0; i < 2700; i++) {
        skipped += 1000;
        if (pc.on) { if (i % 5 === 0) { send({ t: 'ping' }); } if (pc.here) { pc.work++; pc.streak++; } }
        core._buddy_tick(now());
      }
      if (pc.on) { time(); work(); setPos(0); media(); }
      pump();
      dirty = true;
    });

    const input = { lux: root.querySelector('[data-in="lux"]'), cpu: root.querySelector('[data-in="cpu"]') };
    const lux = () => Math.round(Math.pow(10, input.lux.value / 100 * 3.7) - 1); // 0 to 5000 lux
    const labels = () => { input.lux.nextElementSibling.textContent = `${lux()} lux`; input.cpu.nextElementSibling.textContent = `${input.cpu.value}%`; };
    input.lux.addEventListener('input', () => { labels(); if (lux() < 8) say('After 10 seconds in the dark, the screen turns dark too.'); });
    input.cpu.addEventListener('input', labels);

    // Run
    let n = 0;
    function step() {
      n++;
      if (pc.on) {
        if (n % 40 === 0) sys();
        if (pc.playing && position() >= TRACKS[pc.track].dur) { pc.track = (pc.track + 1) % TRACKS.length; setPos(0); media(); }
        if (n % 20 === 0 && pc.here) { pc.work++; pc.streak++; }
        if (n % 200 === 0) work();
      }
      if (n % 20 === 0) core._buddy_light(lux(), now());
      if (core._buddy_tick(now())) dirty = true;
      pump();
      if (dirty && performance.now() - shownAt >= REFRESH_MS) {
        dirty = false;
        shownAt = performance.now();
        const p = core._buddy_pixels();
        ctx.putImageData(new ImageData(new Uint8ClampedArray(core.HEAPU8.buffer, p, W * H * 4).slice(), W, H), 0, 0);
      }
    }
    labels();
    Core({ onSend: (s) => inbox.push(s), onSound: play }).then((c) => {
      core = c;
      core._buddy_begin(now());
      inbox.length = 0;
      all();
      core._buddy_presence(1, now());
      pump();
      for (let i = 0; i < 40; i++) sys(); // some history for the graph
      setInterval(step, 50);
      root.dataset.ready = '1';
    }).catch(() => { root.innerHTML = '<p>The simulator could not start in this browser.</p>'; });
  }

  document.querySelectorAll('[data-buddy-sim]').forEach((el) => start(el, window.BuddyCore));
})();
