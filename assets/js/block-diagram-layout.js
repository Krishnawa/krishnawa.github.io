/*
 * Block diagrams, part 1: work out where everything goes.
 *
 * You say which column and row each box is in. This file turns that into
 * real positions, and finds a route for every line. It draws nothing:
 * block-diagram.js does that.
 *
 * A file saved by the BeeBlocks app already says exactly where everything
 * goes. For those files only placeBlockDiagram, at the end, is used.
 *
 * Positions are x (from the left) and y (from the top), in pixels.
 * A "gap" is the empty strip between two columns. Gap 1 is right of column 1.
 */
(function () {
  'use strict';
  if (window.arrangeBlockDiagram) return; // the page has two diagrams: load once

  const EDGE = 12; // empty space around the whole drawing
  const ROW_HEIGHT = 56;
  const ROW_GAP = 20;
  const ROW_GAP_WITH_LINE = 48; // more room where a line runs up or down
  const SMALLEST_BOX = 120;
  const SMALLEST_GAP = 56;
  const LANE = 16; // space between two lines running side by side

  const lastColumn = (block) => block.column + block.wide - 1;
  const lastRow = (block) => block.row + block.tall - 1;
  const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);
  const keepBetween = (n, low, high) => Math.min(Math.max(n, low), high);

  // All whole numbers from first to last: range(2, 4) is [2, 3, 4].
  function range(first, last) {
    const numbers = [];
    for (let n = first; n <= last; n++) numbers.push(n);
    return numbers;
  }

  // The boxes in these columns and rows, not counting a line's own two ends.
  function boxesInTheWay(blocks, line, columns, rows) {
    return blocks.filter((block) => block !== line.from && block !== line.to
      && columns.some((c) => c >= block.column && c <= lastColumn(block))
      && rows.some((r) => r >= block.row && r <= lastRow(block)));
  }

  // ---------- Step 1: choose the kind of route for each line ----------
  //   down     straight up or down, for boxes in the same column
  //   across   straight left or right, for boxes in the same row
  //   corner   across, then up or down inside a gap, then across again
  //   around   out of the right side and back in, past a box in between

  function chooseRoute(line, blocks) {
    const { from, to } = line;
    const columns = range(Math.max(from.column, to.column), Math.min(lastColumn(from), lastColumn(to)));
    const rows = range(Math.max(from.row, to.row), Math.min(lastRow(from), lastRow(to)));

    if (columns.length > 0) {
      const top = from.row < to.row ? from : to;
      const bottom = top === from ? to : from;
      const between = range(lastRow(top) + 1, bottom.row - 1);
      if (boxesInTheWay(blocks, line, columns, between).length === 0) {
        return { kind: 'down', top, bottom, columns, blockedBy: [] };
      }
      const left = top;
      const right = bottom;
      const gap = Math.max(lastColumn(top), lastColumn(bottom));
      return {
        kind: 'around', left, right, gap, leftRow: lastRow(top), rightRow: bottom.row,
        blockedBy: boxesInTheWay(blocks, line, range(lastColumn(top) + 1, gap), [lastRow(top)])
          .concat(boxesInTheWay(blocks, line, range(lastColumn(bottom) + 1, gap), [bottom.row])),
      };
    }

    const left = from.column < to.column ? from : to;
    const right = left === from ? to : from;
    const firstGap = lastColumn(left);
    const lastGap = right.column - 1;

    // Try every possible route and keep the one with the fewest boxes in the way.
    let choices;
    if (rows.length > 0) {
      choices = rows.map((row) => ({
        kind: 'across', left, right, row, leftRow: row, rightRow: row, gap: firstGap,
        blockedBy: boxesInTheWay(blocks, line, range(firstGap + 1, lastGap), [row]),
      }));
    } else {
      const leftRow = keepBetween(right.row, left.row, lastRow(left));
      const rightRow = keepBetween(left.row, right.row, lastRow(right));
      choices = range(firstGap, lastGap).reverse().map((gap) => ({
        kind: 'corner', left, right, leftRow, rightRow, gap,
        blockedBy: boxesInTheWay(blocks, line, range(firstGap + 1, gap), [leftRow])
          .concat(boxesInTheWay(blocks, line, range(gap + 1, lastGap), [rightRow])),
      }));
    }
    return choices.reduce((best, next) => (next.blockedBy.length < best.blockedBy.length ? next : best));
  }

  // ---------- Step 2: lanes ----------
  // Lines that turn inside the same gap each get their own lane, so they do
  // not run on top of each other. Lines that meet at the same spot on a box
  // share one lane, like branches of a tree. The label goes at the other end,
  // where the line is alone.

  function chooseLanes(routes, columnCount) {
    return range(1, columnCount).map((gap) => {
      const turning = routes.filter((r) => r.gap === gap && (r.kind === 'corner' || r.kind === 'around'));
      const sideways = routes.filter((r) => r.kind !== 'down');
      const leftSpot = (route) => `left ${route.left.id} ${route.leftRow}`;
      const rightSpot = (route) => `right ${route.right.id} ${route.rightRow}`;
      const leftCount = (route) => sideways.filter((r) => leftSpot(r) === leftSpot(route)).length;
      const rightCount = (route) => sideways.filter((r) => rightSpot(r) === rightSpot(route)).length;
      const lanes = [];
      for (const route of turning) {
        const shareLeft = leftCount(route) >= rightCount(route) && route.kind === 'corner';
        route.labelSide = shareLeft ? 'right' : 'left';
        const key = route.kind === 'around' ? route : (shareLeft ? leftSpot(route) : rightSpot(route));
        if (!lanes.includes(key)) lanes.push(key);
        route.lane = lanes.indexOf(key);
      }
      return { turning, laneCount: lanes.length };
    });
  }

  // ---------- Step 3: sizes, then positions ----------

  function columnWidths(blocks, columnCount, textWidth) {
    const widths = range(1, columnCount).map(() => SMALLEST_BOX);
    const needed = (block) => 32 + Math.max(textWidth(block.name, 'name'), textWidth(block.note, 'note'));
    for (const block of blocks) {
      const own = widths.slice(block.column - 1, lastColumn(block));
      const missing = needed(block) - sum(own) - SMALLEST_GAP * (block.wide - 1);
      if (missing > 0) widths[lastColumn(block) - 1] += missing;
    }
    return widths;
  }

  function gapWidths(routes, gaps, textWidth) {
    return gaps.map(({ turning, laneCount }, i) => {
      const labelRoom = (route) => textWidth(route.line.label, 'note') + 24;
      const room = (side) => Math.max(SMALLEST_GAP / 2,
        ...turning.filter((r) => r.labelSide === side).map(labelRoom));
      const across = routes.filter((r) => r.kind === 'across' && r.gap === i + 1).map(labelRoom);
      const leftRoom = laneCount ? room('left') : 0;
      const turningWidth = laneCount ? leftRoom + (laneCount - 1) * LANE + room('right') : 0;
      const isLast = i === gaps.length - 1; // right of the last column
      return { width: Math.max(isLast ? 0 : SMALLEST_GAP, turningWidth, ...across), leftRoom };
    });
  }

  // Two lines between the same two boxes are drawn a little apart.
  function sideStep(route, routes, space) {
    const twins = routes.filter((r) => r.kind === route.kind
      && ((r.line.from === route.line.from && r.line.to === route.line.to)
        || (r.line.from === route.line.to && r.line.to === route.line.from)));
    if (twins.length === 1) return 0;
    const step = Math.min(space / 2, space / (twins.length - 1));
    return (twins.indexOf(route) - (twins.length - 1) / 2) * step;
  }

  // ---------- All the steps together ----------
  // textWidth(text, 'name' or 'note') says how wide a text is on the page.

  window.arrangeBlockDiagram = function (blocks, lines, textWidth) {
    const columnCount = Math.max(...blocks.map(lastColumn));
    const rowCount = Math.max(...blocks.map(lastRow));

    const routes = lines.map((line) => Object.assign(chooseRoute(line, blocks), { line }));
    const gapInfo = chooseLanes(routes, columnCount);
    const widths = columnWidths(blocks, columnCount, textWidth);
    const gaps = gapWidths(routes, gapInfo, textWidth);

    // Where each column starts and ends, from left to right.
    const columnLeft = [];
    const columnRight = [];
    let x = EDGE;
    widths.forEach((width, i) => {
      columnLeft[i + 1] = x;
      columnRight[i + 1] = x + width;
      x += width + gaps[i].width;
    });
    let drawingWidth = x + EDGE;

    // Where each row starts and ends, from top to bottom.
    const rowTop = [];
    const rowBottom = [];
    let y = EDGE;
    for (const row of range(1, rowCount)) {
      rowTop[row] = y;
      rowBottom[row] = y + ROW_HEIGHT;
      const lineBelow = routes.some((r) => r.kind === 'down' && lastRow(r.top) <= row && r.bottom.row > row);
      y += ROW_HEIGHT + (row === rowCount ? 0 : lineBelow ? ROW_GAP_WITH_LINE : ROW_GAP);
    }
    const rowMiddle = (row) => (rowTop[row] + rowBottom[row]) / 2;

    const boxes = blocks.map((block) => ({
      block,
      x: columnLeft[block.column],
      y: rowTop[block.row],
      width: columnRight[lastColumn(block)] - columnLeft[block.column],
      height: rowBottom[lastRow(block)] - rowTop[block.row],
    }));

    // Each wire is a list of points to join up, plus a place for its label.
    // Its first point is always at the line's "from" box.
    const wires = routes.map((route) => {
      const { line, kind, left, right, gap } = route;
      let points;
      let label;
      let start;

      if (kind === 'down') {
        const { top, bottom, columns } = route;
        const from = columnLeft[Math.max(top.column, bottom.column)];
        const to = columnRight[columns[columns.length - 1]];
        const lineX = (from + to) / 2 + sideStep(route, routes, (to - from) * 0.6);
        const topY = rowBottom[lastRow(top)];
        const bottomY = rowTop[bottom.row];
        points = [[lineX, topY], [lineX, bottomY]];
        label = { x: lineX + 9, y: (topY + bottomY) / 2 + 4, align: 'start' };
        drawingWidth = Math.max(drawingWidth, label.x + textWidth(line.label, 'note') + EDGE);
        start = top;
      } else if (kind === 'across') {
        const lineY = rowMiddle(route.row) + sideStep(route, routes, 40);
        points = [[columnRight[lastColumn(left)], lineY], [columnLeft[right.column], lineY]];
        label = { x: columnRight[gap] + gaps[gap - 1].width / 2, y: lineY - 7, align: 'middle' };
        start = left;
      } else {
        const step = sideStep(route, routes, 40);
        const leftY = rowMiddle(route.leftRow) + step;
        const rightY = rowMiddle(route.rightRow) + step;
        const laneX = columnRight[gap] + gaps[gap - 1].leftRoom + route.lane * LANE + step / 4;
        const endX = kind === 'around' ? columnRight[lastColumn(right)] : columnLeft[right.column];
        points = [[columnRight[lastColumn(left)], leftY], [laneX, leftY], [laneX, rightY], [endX, rightY]];
        const gapEnd = columnRight[gap] + gaps[gap - 1].width;
        label = route.labelSide === 'left'
          ? { x: (columnRight[gap] + laneX) / 2, y: leftY - 7, align: 'middle' }
          : { x: (laneX + gapEnd) / 2, y: rightY - 7, align: 'middle' };
        start = left;
      }

      if (start !== line.from) points.reverse();
      return { line, points, label, blockedBy: route.blockedBy };
    });

    return { left: 0, top: 0, width: drawingWidth, height: y + EDGE, boxes, wires };
  };

  // ---------- Diagrams arranged in BeeBlocks ----------
  // Every box and line already has its place, so nothing is worked out here.
  // This only finds how big the drawing is, so that all of it fits.

  window.placeBlockDiagram = function (blocks, lines, textWidth) {
    const xs = [];
    const ys = [];
    const boxes = blocks.map((block) => {
      const { x, y, width, height } = block;
      xs.push(x, x + width);
      ys.push(y, y + height);
      return { block, x, y, width, height };
    });
    const wires = lines.map((line) => {
      const label = { x: line.labelAt[0], y: line.labelAt[1], align: 'middle' };
      for (const [x, y] of line.points) {
        xs.push(x);
        ys.push(y);
      }
      if (line.label) {
        const half = textWidth(line.label, 'note') / 2;
        xs.push(label.x - half, label.x + half);
        ys.push(label.y - 12, label.y + 4);
      }
      return { line, points: line.points, label, blockedBy: [] };
    });
    const left = Math.min(...xs) - EDGE;
    const top = Math.min(...ys) - EDGE;
    return { left, top, width: Math.max(...xs) + EDGE - left, height: Math.max(...ys) + EDGE - top, boxes, wires };
  };
})();
