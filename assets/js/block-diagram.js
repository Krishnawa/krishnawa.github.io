/*
 * Block diagrams, part 2: read the settings, draw, and react to clicks.
 *
 * _includes/block-diagram.html puts the settings from _data/diagrams/ on the
 * page. For every diagram on the page this file then:
 *   1. reads the settings and collects any mistakes, to show in plain words
 *   2. asks block-diagram-layout.js where everything goes
 *   3. draws the buttons, the boxes and the lines
 *   4. lights up the right parts each time a button is pressed
 */
(function () {
  'use strict';
  if (window.blockDiagramsLoaded) return; // the page has two diagrams: run once
  window.blockDiagramsLoaded = true;

  // ---------- Small helpers ----------

  // Makes text safe to put in the page, so "<" shows as "<".
  function safe(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Settings files turn a bare Off or On into false or true. Turn them back.
  function toText(value) {
    if (value === undefined || value === null) return '';
    if (value === false) return 'Off';
    if (value === true) return 'On';
    return String(value).trim();
  }

  // One item, a list of items or nothing: always gives back a list.
  function toList(value) {
    if (value === undefined || value === null) return [];
    return Array.isArray(value) ? value : [value];
  }

  // Turns [120, 60] into two numbers, or gives back null if it isn't that.
  function toPoint(value) {
    const isPoint = Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
    return isPoint ? value : null;
  }

  // ---------- 1. Read the settings ----------

  // Files saved by the BeeBlocks app give each block an exact place (x and y).
  // Files written by hand give a column and a row.
  function hasExactPlaces(settings) {
    return toList(settings.blocks).some((item) => item && item.x !== undefined);
  }

  function readBlocks(settings, problems) {
    const exact = hasExactPlaces(settings);
    const blocks = [];
    toList(settings.blocks).forEach((item, i) => {
      const entry = item || {};
      const name = toText(entry.name) || toText(entry.id);
      const wholeNumber = (key, usual) => {
        if (entry[key] === undefined && usual) return usual;
        const number = Number(entry[key]);
        if (Number.isInteger(number) && number >= 1 && number <= 50) return number;
        problems.push(`Block "${name || i + 1}" needs a whole number from 1 to 50 for "${key}".`);
        return 1;
      };
      const size = (key, usual) => {
        if (Number.isFinite(entry[key])) return entry[key];
        problems.push(`Block "${name || i + 1}" needs a number for "${key}". Open the file in BeeBlocks and save it again.`);
        return usual;
      };
      if (!name) problems.push(`Block ${i + 1} has no name.`);
      const block = {
        id: toText(entry.id) || name,
        name,
        note: toText(entry.note),
        info: toText(entry.info),
      };
      Object.assign(block, exact ? {
        x: size('x', 0), y: size('y', 0), width: size('width', 120), height: size('height', 56),
      } : {
        column: wholeNumber('column'), row: wholeNumber('row'), wide: wholeNumber('wide', 1), tall: wholeNumber('tall', 1),
      });
      for (const other of blocks) {
        if (other.id.toLowerCase() === block.id.toLowerCase()) {
          problems.push(`Two blocks are called "${block.id}". Give each one its own id.`);
        }
        if (exact) continue;
        const apart = block.column >= other.column + other.wide || other.column >= block.column + block.wide
          || block.row >= other.row + other.tall || other.row >= block.row + block.tall;
        if (!apart) problems.push(`"${block.name}" and "${other.name}" are in the same place. Change a column or row.`);
      }
      blocks.push(block);
    });
    if (blocks.length === 0) problems.push('There are no blocks yet.');
    return blocks;
  }

  function findBlock(blocks, id, where, problems) {
    const block = blocks.find((b) => b.id.toLowerCase() === id.toLowerCase());
    if (!block) problems.push(`${where} uses "${id}", but no block has that id.`);
    return block;
  }

  function readLines(settings, blocks, problems) {
    const exact = hasExactPlaces(settings);
    const lines = [];
    toList(settings.lines).forEach((item, i) => {
      const entry = item || {};
      const text = toText(entry.connect);
      const parts = text.match(/^(.+?)\s*(<>|>|\s-\s)\s*(.+)$/);
      if (!parts) {
        problems.push(`Line ${i + 1} should look like "connect: one-block > other-block".`);
        return;
      }
      const from = findBlock(blocks, parts[1].trim(), `Line "${text}"`, problems);
      const to = findBlock(blocks, parts[3].trim(), `Line "${text}"`, problems);
      if (!from || !to) return;
      if (from === to) {
        problems.push(`Line "${text}" joins a block to itself.`);
        return;
      }
      const line = { from, to, label: toText(entry.label), arrow: parts[2].trim() };
      if (exact) {
        line.points = toList(entry.points).map(toPoint);
        line.labelAt = toPoint(entry.label_at) || line.points[0];
        if (line.points.length < 2 || line.points.includes(null)) {
          problems.push(`Line "${text}" has no route yet. Open the file in BeeBlocks and save it again.`);
          return;
        }
      }
      lines.push(line);
    });
    return lines;
  }

  function readSwitches(settings, blocks, lines, problems) {
    return toList(settings.switches).map((item, i) => {
      const entry = item || {};
      const name = toText(entry.name) || `Switch ${i + 1}`;
      const modes = toList(entry.modes).map((modeItem) => {
        const mode = modeItem || {};
        const modeName = toText(mode.name);
        const where = `Mode "${modeName}" of "${name}"`;
        if (!modeName) problems.push(`"${name}" has a mode with no name.`);
        const lit = new Set(); // every block and line this mode lights up
        for (const path of toList(mode.path)) {
          const steps = toText(path).split('>').map((id) => findBlock(blocks, id.trim(), where, problems));
          steps.forEach((block, n) => {
            if (!block) return;
            lit.add(block);
            const next = steps[n + 1];
            if (!next) return;
            const joining = lines.filter((line) => (line.from === block && line.to === next)
              || (line.from === next && line.to === block));
            if (joining.length === 0) problems.push(`${where} goes from "${block.id}" to "${next.id}", but no line joins them.`);
            joining.forEach((line) => lit.add(line));
          });
        }
        return { name: modeName, lit, screen: toList(mode.screen).map(toText) };
      });
      if (modes.length === 0) problems.push(`"${name}" has no modes.`);

      const start = toText(entry.start);
      let chosen = start ? modes.findIndex((m) => m.name.toLowerCase() === start.toLowerCase()) : 0;
      if (chosen < 0) {
        problems.push(`"${name}" starts with "${start}", but it has no mode with that name.`);
        chosen = 0;
      }
      return { name, modes, chosen };
    });
  }

  // ---------- 3. Draw ----------

  // A small triangle at the end of a line, pointing away from "before".
  function arrowhead([x, y], [beforeX, beforeY]) {
    const dx = Math.sign(x - beforeX);
    const dy = Math.sign(y - beforeY);
    const backX = x - dx * 9;
    const backY = y - dy * 9;
    return `<path class="bd-arrow" d="M${x} ${y}L${backX + dy * 4.5} ${backY + dx * 4.5}L${backX - dy * 4.5} ${backY - dx * 4.5}z"/>`;
  }

  function drawWire({ line, points }, i) {
    const last = points.length - 1;
    // Stop just short of an arrow's tip, so a thick line does not poke out.
    const path = points.map((point, n) => {
      const hasArrow = (n === 0 && line.arrow === '<>') || (n === last && line.arrow !== '-');
      if (!hasArrow) return point.join(' ');
      const next = points[n === 0 ? 1 : last - 1];
      return `${point[0] + Math.sign(next[0] - point[0]) * 5} ${point[1] + Math.sign(next[1] - point[1]) * 5}`;
    });
    return `<g class="bd-line" data-line="${i}"><path d="M${path.join('L')}"/>`
      + (line.arrow !== '-' ? arrowhead(points[last], points[last - 1]) : '')
      + (line.arrow === '<>' ? arrowhead(points[0], points[1]) : '')
      + '</g>';
  }

  function drawLabel({ line, label }, i) {
    if (!line.label) return '';
    return `<text class="bd-note bd-label" data-line="${i}" x="${label.x}" y="${label.y}" text-anchor="${label.align}">${safe(line.label)}</text>`;
  }

  function drawBox({ block, x, y, width, height }, i) {
    const centerX = x + width / 2;
    const middle = y + height / 2;
    const spoken = block.note ? `${block.name}, ${block.note}` : block.name;
    return `<g class="bd-block" data-block="${i}" role="button" tabindex="0" aria-pressed="false" aria-label="${safe(spoken)}">
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8"/>
      <text x="${centerX}" y="${middle + (block.note ? -3 : 5)}" text-anchor="middle">${safe(block.name)}</text>
      <text class="bd-note" x="${centerX}" y="${middle + 15}" text-anchor="middle">${safe(block.note)}</text></g>`;
  }

  function drawProblems(problems) {
    if (problems.length === 0) return '';
    const items = [...new Set(problems)].map((text) => `<li>${safe(text)}</li>`).join('');
    return `<div class="bd-problems"><b>This diagram's settings file needs a fix</b><ul>${items}</ul></div>`;
  }

  function drawSwitches(switches) {
    return switches.map((item, s) => `<div class="bd-switch" role="group" aria-label="${safe(item.name)}">
      <span class="bd-switch-name">${safe(item.name)}</span>
      ${item.modes.map((mode, m) => `<button type="button" data-switch="${s}" data-mode-number="${m}">${safe(mode.name)}</button>`).join('')}
      </div>`).join('');
  }

  // Measures text in the page's own font, so every box is wide enough.
  function makeRuler(element) {
    const pen = document.createElement('canvas').getContext('2d');
    const font = getComputedStyle(element).fontFamily;
    return (text, kind) => {
      pen.font = (kind === 'name' ? '600 15px ' : '500 13px ') + font;
      return pen.measureText(text).width;
    };
  }

  // ---------- 4. One whole diagram ----------

  function build(holder) {
    const settings = JSON.parse(holder.querySelector('script[type="application/json"]').textContent) || {};
    const problems = [];
    const blocks = readBlocks(settings, problems);
    const lines = readLines(settings, blocks, problems);
    const switches = readSwitches(settings, blocks, lines, problems);
    if (blocks.length === 0) {
      holder.innerHTML = drawProblems(problems);
      return;
    }

    const arrange = hasExactPlaces(settings) ? window.placeBlockDiagram : window.arrangeBlockDiagram;
    const layout = arrange(blocks, lines, makeRuler(holder));
    for (const { line, blockedBy } of layout.wires) {
      if (blockedBy.length === 0) continue;
      problems.push(`The line from "${line.from.id}" to "${line.to.id}" passes behind "${blockedBy[0].name}". Move one of them to another row or column.`);
    }

    const title = toText(settings.title) || 'Block diagram';
    const hasScreen = switches.some((item) => item.modes.some((mode) => mode.screen.length > 0));
    const width = Math.ceil(layout.width);
    holder.innerHTML = `${drawProblems(problems)}
      <div class="bd-top"><b class="bd-title">${safe(title)}</b>
        <button type="button" class="bd-full" hidden>Full screen</button></div>
      <div class="bd-controls"><div class="bd-switches">${drawSwitches(switches)}</div>
        ${hasScreen ? '<div class="bd-screen" aria-live="polite"></div>' : ''}</div>
      <div class="bd-scroll">
        <svg viewBox="${layout.left} ${layout.top} ${width} ${Math.ceil(layout.height)}" role="group" aria-label="${safe(title)}, block diagram"
          style="width:${width}px;min-width:${Math.round(width * 0.8)}px">
          <g class="bd-lines">${layout.wires.map(drawWire).join('')}</g>
          ${layout.boxes.map(drawBox).join('')}
          ${layout.wires.map(drawLabel).join('')}
        </svg></div>
      <div class="bd-info" aria-live="polite">Click a block to see what it does.</div>`;

    const find = (selector) => holder.querySelector(selector);
    const findAll = (selector) => [...holder.querySelectorAll(selector)];
    const lineGroup = find('.bd-lines');

    function lightUp() {
      const lit = new Set();
      for (const item of switches) {
        const mode = item.modes[item.chosen];
        if (mode) mode.lit.forEach((part) => lit.add(part));
      }
      findAll('[data-block]').forEach((box) => box.classList.toggle('bd-on', lit.has(blocks[box.dataset.block])));
      findAll('[data-line]').forEach((part) => {
        const isLit = lit.has(lines[part.dataset.line]);
        part.classList.toggle('bd-on', isLit);
        // Lit lines go last, so a grey line never covers them.
        if (isLit && part.parentNode === lineGroup) lineGroup.append(part);
      });
      findAll('[data-switch]').forEach((button) => {
        const isChosen = switches[button.dataset.switch].chosen === Number(button.dataset.modeNumber);
        button.setAttribute('aria-pressed', isChosen);
      });
      if (hasScreen) {
        find('.bd-screen').innerHTML = switches.map((item) => item.modes[item.chosen])
          .filter((mode) => mode && mode.screen.length > 0)
          .map((mode) => `<div>${mode.screen.map(safe).join('\n')}</div>`).join('');
      }
    }

    function showInfo(box) {
      const block = blocks[box.dataset.block];
      findAll('[data-block]').forEach((other) => other.setAttribute('aria-pressed', other === box));
      const uses = switches.map((item) => {
        const names = item.modes.filter((mode) => mode.lit.has(block)).map((mode) => mode.name);
        return names.length > 0 ? `${item.name}: ${names.join(', ')}` : '';
      }).filter(Boolean);
      find('.bd-info').innerHTML = `<b>${safe(block.name)}</b>${block.note ? ` (${safe(block.note)})` : ''}`
        + (block.info ? `<br>${safe(block.info)}` : '')
        + (uses.length > 0 ? `<br><small>Used by ${safe(uses.join('; '))}</small>` : '');
    }

    holder.addEventListener('click', (event) => {
      const button = event.target.closest('[data-switch]');
      const box = event.target.closest('[data-block]');
      if (button) {
        switches[button.dataset.switch].chosen = Number(button.dataset.modeNumber);
        lightUp();
      } else if (box) {
        showInfo(box);
      }
    });

    // Enter and Space work on a box, the same as on a button.
    holder.addEventListener('keydown', (event) => {
      const box = event.target.closest('[data-block]');
      if (!box || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      showInfo(box);
    });

    // Full screen. The button stays hidden where the browser can't do it.
    const full = find('.bd-full');
    if (document.fullscreenEnabled) {
      full.hidden = false;
      full.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : holder.requestFullscreen());
      document.addEventListener('fullscreenchange', () => {
        full.textContent = document.fullscreenElement === holder ? 'Close full screen' : 'Full screen';
      });
    }

    lightUp();
  }

  // Wait for the fonts, so the text is measured correctly.
  document.fonts.ready.then(() => document.querySelectorAll('[data-block-diagram]').forEach(build));
})();
