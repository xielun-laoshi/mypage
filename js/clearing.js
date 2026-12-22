/* ==========================================================================
   Clearing — where the band's characters make way for the page's words.
   The words set over the band (the caption, the readout, the project row
   under the pointer) are drawn here as they stand on the page, letter by
   letter, and every cell of the band's grid (js/ascii.js) is given its
   distance from the nearest of their ink. The cells the ink touches, or
   all but touches, make way entirely; those about them less and less, out
   to a few characters away. So the picture parts around the words
   themselves, along their ascenders and descenders and round their ends,
   not around a box, and thins toward them as it thins at its own edges.

   Words that are typed in open their clearing as they come, each cell with
   the letter nearest it, a moment ahead of its key; struck out, it closes
   behind them. The screen moves each cell there by degrees (setWay), so
   the characters step aside and come back rather than vanish and appear.
   ========================================================================== */

/* How near the ink a cell makes way entirely, and how far out the last of
   it reaches (px, from the cell's nearest edge). */
const INNER = 3.5;
const OUTER = 26;
const PAD = Math.ceil(OUTER) + 2;

/* A clearing opens this long (ms) ahead of the keys that type its words
   in, and closes this long behind the ones that strike them out. */
const LEAD = 90;
const LAG = 50;

/* How far a face rises from its baseline to the top of its line of type
   and to the top of its capitals (px). Measured once for each family,
   weight and style, as shares of the size: the first size met stands for
   the others (a row is set in four sizes of one face). */
const RISES = new Map();
function risesOf(ctx, type) {
  const face = type.font.replace(/ [\d.]+px /, " ");
  let shares = RISES.get(face);
  if (!shares) {
    ctx.font = type.font;
    const metrics = ctx.measureText("xH");
    shares = [(metrics.fontBoundingBoxAscent ?? type.size * 0.8) / type.size, (metrics.actualBoundingBoxAscent || type.size * 0.66) / type.size];
    RISES.set(face, shares);
  }
  return [shares[0] * type.size, shares[1] * type.size];
}

const DIAGONAL = Math.SQRT2;
const smoothstep = (a, b, v) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/* The most pixels of a board whose working space (see measure) is kept
   from one measure to the next (a row's board is a fifth of that, or
   less). */
const KEEP = 1e6;

const same = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

/** Keeps the clearings of the words that lie over `band` (the element the
    screen's grid is laid in). `apply(goal, { settle, gather })` takes what
    comes of it: how far each cell of the grid should make way (0–255, a
    byte per cell, the top row first), to get there by degrees, or at once
    with `settle`; and, a byte per cell likewise, whether the words a cell
    makes way for are ones the band gathers at (see add). With `still`
    (reduced motion) nothing sweeps. Returns
      setGrid(layout)   the screen's grid (layout in js/ascii.js; null: none)
      add(el, { marks, gather, title }) words over the band; `marks` maps
                        a selector to the character its matches show (a
                        cursor's, say, which is not text). With `gather`,
                        the band gathers at these words where the pointer
                        is on them, instead of only making way (a list's
                        row: see GATHER in js/ascii.js): about them, not
                        in among them (see among). Returns
                          show({ delay, over, cursor })  they are there:
                                typed in over `over` ms, `delay` ms from
                                now (the clearing opens along them; with
                                `cursor`, it is open at their first letter
                                meanwhile, where a cursor waits), or at once
                          hide({ delay, over })  they have gone: struck out
                                from the end over `over` ms, or at once
      refresh()         measures again (the layout has changed)
      cleared(x, y)     whether the cell under a point of the page has made
                        way entirely (a word's ink is there) */
export function createClearing({ band, apply, still = false }) {
  const words = [];
  const board = document.createElement("canvas");
  const range = document.createRange();
  let grid = null;   // the screen's
  let rect = null;   // the band's, px
  let goal = null;   // each cell's
  let gathers = null; // each cell's: whether the words it makes way for are ones the band gathers at (see add)
  let frame = 0;
  let last = "";     // what was last applied, in brief (see update)
  let owners = new Int16Array(0); // the working space of measure, kept (up to KEEP pixels)
  let fars = new Float32Array(0);
  // The faces known to have come (they stay; by family, weight and style:
  // whether a face has come has nothing to do with its size), and how
  // many times the browser has said fonts have come (see keyOf).
  const faces = new Set();
  let fonts = 0;
  document.fonts?.addEventListener?.("loadingdone", () => fonts++);

  /** Every character of a word's element as it stands: its box (px), what
      it shows, and the type it is set in (its own element's: a row's
      number, title and specs differ). */
  function glyphsOf({ el, marks, title }) {
    const glyphs = [];
    const types = new Map();
    // A row's title is already moving when the pointer enters it. Aim
    // the clearing at its destination even on a mid-flight reversal.
    // This is the same half-em indent as .row-title in main.css.
    const style = title && getComputedStyle(title);
    const shift = style ? parseFloat(style.fontSize) / 2 - (parseFloat(style.translate) || 0) : 0;
    const typeOf = (element) => {
      if (!types.has(element)) {
        const style = getComputedStyle(element);
        types.set(element, {
          font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
          size: parseFloat(style.fontSize),
          upper: style.textTransform === "uppercase",
        });
      }
      return types.get(element);
    };
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.parentElement?.closest(".visually-hidden") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    while (walker.nextNode()) {
      const { data, parentElement } = walker.currentNode;
      // (A key being typed is set in the type of what holds it.)
      const type = typeOf(parentElement.localName === "type-key" ? parentElement.parentElement : parentElement);
      const offset = shift && title.contains(parentElement) ? shift : 0;
      for (let i = 0; i < data.length; i++) {
        const code = data.charCodeAt(i);
        if (code <= 32 || code === 160 || (code >= 0xdc00 && code <= 0xdfff)) continue; // (space, or the second half of a pair)
        const pair = code >= 0xd800 && code <= 0xdbff;
        range.setStart(walker.currentNode, i);
        range.setEnd(walker.currentNode, i + (pair ? 2 : 1));
        const box = range.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        if (offset) box.x += offset;
        const shown = data.slice(i, i + (pair ? 2 : 1));
        glyphs.push({ shown: type.upper ? shown.toUpperCase() : shown, box, type });
      }
    }
    for (const [selector, shown] of Object.entries(marks)) {
      for (const mark of el.querySelectorAll(selector)) {
        const box = mark.getBoundingClientRect();
        if (box.width && box.height) glyphs.push({ shown, box, type: typeOf(mark) });
      }
    }
    return glyphs;
  }

  /** All a word's measure goes by besides the shapes of its letters: the
      grid, where the band is, and each letter's place, what it shows, its
      type (numbered: among tells a word's lines apart by it) and whether
      that type's face has come; and where each of the page's faces stands
      (in some browsers check() passes while a face is still loading).
      Null where that can't be told. */
  function keyOf(glyphs) {
    if (!document.fonts) return null;
    const key = [grid.cell[0], grid.cell[1], grid.origin[0], grid.origin[1], grid.cols, grid.rows, rect.left, rect.top, fonts];
    const types = new Map();
    for (const { shown, box, type } of glyphs) {
      if (!types.has(type)) types.set(type, types.size);
      key.push(shown, box.left, box.top, box.right, box.bottom, type.font, types.get(type));
    }
    try {
      for (const { font } of types.keys()) {
        const face = font.replace(/ [\d.]+px /, " "); // (as RISES has it)
        if (!faces.has(face) && document.fonts.check(font)) faces.add(face);
        key.push(faces.has(face));
      }
      for (const face of document.fonts) key.push(face.status);
    } catch {
      return null;
    }
    return key;
  }

  /** Draws a word's letters where they stand and gives every cell near
      them its share (stamp: the cells, how far each makes way, and each
      one's turn, 0–1: that of the letter nearest it, in reading order).
      A word that stands as it stood at one of its last two measures (see
      keyOf) has that one's stamp again: the readout while a list scrolls
      under it, a row pointed at again where it was. */
  function measure(word) {
    word.stamp = null;
    if (!grid || !rect?.width) return;
    if (getComputedStyle(word.el).display === "none") return;
    const glyphs = glyphsOf(word);
    if (!glyphs.length) return;
    const key = keyOf(glyphs);
    const kept = key && word.kept.find((measured) => same(measured.key, key));
    if (kept) {
      word.stamp = kept.stamp;
      return;
    }
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const { box } of glyphs) {
      left = Math.min(left, box.left);
      top = Math.min(top, box.top);
      right = Math.max(right, box.right);
      bottom = Math.max(bottom, box.bottom);
    }
    const ox = Math.floor(left) - PAD, oy = Math.floor(top) - PAD;
    const W = Math.ceil(right) + PAD - ox, H = Math.ceil(bottom) + PAD - oy;
    if (W * H > 4e6) return; // (not words over a band any more)
    board.width = W; // (sizing it clears it, and its settings)
    board.height = H;
    const ctx = board.getContext("2d", { willReadFrequently: true });
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    const n = W * H;
    // (Each pixel's, in a working space kept from the last measure where
    // that is large enough: only its first n are this board's.)
    let owner = owners, far = fars;
    if (owner.length < n) {
      owner = new Int16Array(n);
      far = new Float32Array(n);
      if (n <= KEEP) {
        owners = owner;
        fars = far;
      }
    }
    owner.fill(-1, 0, n); // the letter each pixel is nearest to
    let face = null, ascent = 0;
    glyphs.forEach(({ shown, box, type }, k) => {
      if (type !== face) {
        face = type;
        ctx.font = type.font;
        // A character's box is its line of type: the baseline lies the
        // face's ascent below its top.
        ascent = ctx.measureText("x").fontBoundingBoxAscent ?? type.size * 0.8;
      }
      ctx.fillText(shown, box.left - ox, box.top + ascent - oy);
      const x1 = Math.min(W, Math.ceil(box.right - ox)), y1 = Math.min(H, Math.ceil(box.bottom - oy));
      for (let y = Math.max(0, Math.floor(box.top - oy)); y < y1; y++) owner.fill(k, y * W + Math.max(0, Math.floor(box.left - ox)), y * W + x1);
    });
    const alpha = ctx.getImageData(0, 0, W, H).data;
    // Every pixel's distance to the nearest ink (two sweeps, each taking
    // the least of its neighbors' plus the step to it), and whose ink. (A
    // pixel of ink has none nearer, and is passed over. Each step taken is
    // rounded as the distances are kept, to 32 bits, before the next
    // neighbor is weighed. Before the first ink there is nothing to take:
    // the first sweep starts on its row.)
    far.fill(1e6, 0, n);
    let first = 0;
    while (first < n && alpha[first * 4 + 3] <= 80) first++;
    for (let i = first; i < n; i++) {
      if (alpha[i * 4 + 3] > 80) {
        far[i] = 0;
        if (owner[i] < 0) owner[i] = 0;
      }
    }
    for (let y = Math.floor(first / W), i = y * W; y < H; y++) {
      for (let x = 0; x < W; x++, i++) {
        let d = far[i], t;
        if (d === 0) continue;
        let o = owner[i];
        if (x && (t = far[i - 1] + 1) < d) { d = Math.fround(t); o = owner[i - 1]; }
        if (y) {
          if ((t = far[i - W] + 1) < d) { d = Math.fround(t); o = owner[i - W]; }
          if (x && (t = far[i - W - 1] + DIAGONAL) < d) { d = Math.fround(t); o = owner[i - W - 1]; }
          if (x < W - 1 && (t = far[i - W + 1] + DIAGONAL) < d) { d = Math.fround(t); o = owner[i - W + 1]; }
        }
        far[i] = d;
        owner[i] = o;
      }
    }
    for (let y = H - 1, i = n - 1; y >= 0; y--) {
      for (let x = W - 1; x >= 0; x--, i--) {
        let d = far[i], t;
        if (d === 0) continue;
        let o = owner[i];
        if (x < W - 1 && (t = far[i + 1] + 1) < d) { d = Math.fround(t); o = owner[i + 1]; }
        if (y < H - 1) {
          if ((t = far[i + W] + 1) < d) { d = Math.fround(t); o = owner[i + W]; }
          if (x < W - 1 && (t = far[i + W + 1] + DIAGONAL) < d) { d = Math.fround(t); o = owner[i + W + 1]; }
          if (x && (t = far[i + W - 1] + DIAGONAL) < d) { d = Math.fround(t); o = owner[i + W - 1]; }
        }
        far[i] = d;
        owner[i] = o;
      }
    }
    // Each cell of the grid there: the least distance in it.
    const [cw, ch] = grid.cell;
    const gx = rect.left + grid.origin[0] - ox, gy = rect.top + grid.origin[1] - oy; // the first cell's corner, on the board
    const c0 = Math.max(0, Math.floor(-gx / cw)), c1 = Math.min(grid.cols - 1, Math.floor((W - 1 - gx) / cw));
    const r0 = Math.max(0, Math.floor(-gy / ch)), r1 = Math.min(grid.rows - 1, Math.floor((H - 1 - gy) / ch));
    const cells = [], amounts = [], turns = [];
    const span = Math.max(1, glyphs.length - 1);
    for (let r = r0; r <= r1; r++) {
      const y0 = Math.max(0, Math.round(gy + r * ch)), y1 = Math.min(H, Math.round(gy + (r + 1) * ch));
      for (let c = c0; c <= c1; c++) {
        const x0 = Math.max(0, Math.round(gx + c * cw)), x1 = Math.min(W, Math.round(gx + (c + 1) * cw));
        let least = 1e6, whose = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0, i = y * W + x0; x < x1; x++, i++) {
            if (far[i] < least) {
              least = far[i];
              whose = owner[i];
            }
          }
        }
        const amount = Math.round(255 * (1 - smoothstep(INNER, OUTER, least)));
        if (!amount) continue;
        cells.push(r * grid.cols + c);
        amounts.push(amount);
        turns.push(Math.max(whose, 0) / span);
      }
    }
    // Where the band gathers at the words (see add), it does so about
    // them, never in among them: such a cell is `inner` (see among), and
    // only makes way, as it always did. (Worked out here, after the loops
    // above and apart from them: they are what this function costs, and
    // are left exactly as they run for every other word.)
    const inner = word.gather
      ? among(glyphs, ctx, cells, { cols: grid.cols, c0, c1, r0, r1, toCol: (x) => (x - ox - gx) / cw, toRow: (y) => (y - oy - gy) / ch })
      : null;
    word.stamp = { cells, amounts, turns, inner };
    if (key) word.kept = [{ key, stamp: word.stamp }, ...word.kept.slice(0, 1)];
  }

  /** Of a stamp's cells (each its place in the grid, `cols` to a row; all
      within c0–c1 by r0–r1), those whose middles lie in among the letters:
      in a line of them, from its first letter to its last and from the
      capitals' top to the baseline, or between two lines of one piece of
      text. A byte for each of the cells. So a wide space in a title (after
      a colon, say) is as clear as the narrow ones, which the letters
      either side of them keep clear anyway. (`toCol`, `toRow`: a place on
      the page, counted in cells of the grid. The lines are marked as they
      are met, and each cell is then looked up, not worked out: the first
      time a row is pointed at, this runs cold, in the very task the
      pointer waits on. It is warm only while a list scrolls under a row
      pointed at.) */
  function among(glyphs, ctx, cells, { cols, c0, c1, r0, r1, toCol, toRow }) {
    const across = c1 - c0 + 1;
    const marks = new Uint8Array(Math.max(across, 0) * Math.max(r1 - r0 + 1, 0));
    const mark = (left, right, top, bottom) => {
      const ca = Math.max(c0, Math.ceil(toCol(left) - 0.5)), cb = Math.min(c1, Math.floor(toCol(right) - 0.5));
      const ra = Math.max(r0, Math.ceil(toRow(top) - 0.5)), rb = Math.min(r1, Math.floor(toRow(bottom) - 0.5));
      if (cb < ca) return;
      for (let r = ra; r <= rb; r++) marks.fill(1, (r - r0) * across + ca - c0, (r - r0) * across + cb - c0 + 1);
    };
    let line = null, last = null; // the line being gone along, and the one before it
    const close = () => {
      if (!line) return;
      mark(line.left, line.right, line.top, line.bottom);
      if (last && last.type === line.type && line.top > last.bottom) mark(Math.max(last.left, line.left), Math.min(last.right, line.right), last.bottom, line.top);
      last = line;
    };
    for (const { box, type } of glyphs) {
      if (line && line.type === type && Math.abs(line.at - box.top) < 1) {
        if (box.left < line.left) line.left = box.left;
        if (box.right > line.right) line.right = box.right;
        continue;
      }
      close();
      const [ascent, capitals] = risesOf(ctx, type);
      line = { type, at: box.top, left: box.left, right: box.right, top: box.top + ascent - capitals, bottom: box.top + ascent };
    }
    close();
    const inner = new Uint8Array(cells.length);
    for (let k = 0; k < cells.length; k++) {
      const r = Math.floor(cells[k] / cols), c = cells[k] - r * cols;
      inner[k] = marks[(r - r0) * across + c - c0];
    }
    return inner;
  }

  /** Every cell's goal just now; returns whether a clearing is still
      opening or closing. */
  function compose(now) {
    goal.fill(0);
    gathers.fill(0);
    let moving = false;
    let brief = "";
    for (const word of words) {
      const { stamp, sweep, gather } = word;
      // How far along its words the clearing is open: past them all, not
      // at all, or as far as the keys have come (or are still to go).
      let front = word.shown ? 2 : -1;
      if (sweep) {
        if (now >= sweep.end) {
          word.sweep = null;
          word.stale = sweep.opening; // (typed in: its own nodes are back, a cursor after them perhaps)
        } else {
          const t = (now - sweep.start) / sweep.ms;
          moving = true;
          front = sweep.opening ? Math.max(t, sweep.cursor ? 0 : -1) : 1 - t;
        }
      }
      let open = 0;
      if (stamp && front >= 0) {
        const { cells, amounts, turns, inner } = stamp;
        for (let k = 0; k < cells.length; k++) {
          if (turns[k] > front) continue;
          open++;
          if (amounts[k] > goal[cells[k]]) {
            goal[cells[k]] = amounts[k];
            gathers[cells[k]] = gather && !inner?.[k] ? 1 : 0; // (the cell is its words' who claim most of it; in among them nothing gathers)
          }
        }
      }
      brief += `${open},`;
    }
    return { moving, brief };
  }

  /** Hands the screen its goal, now and on every frame a clearing is
      still on its way (only when what is open has changed). */
  function update(settle = false) {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!goal) return;
    let { moving, brief } = compose(performance.now());
    const stale = words.filter((word) => word.stale);
    if (stale.length) {
      rect = band.getBoundingClientRect();
      for (const word of stale) {
        word.stale = false;
        measure(word);
      }
      ({ moving, brief } = compose(performance.now()));
      last = "";
    }
    if (settle || brief !== last) apply(goal, { settle: settle || still, gather: gathers });
    last = brief;
    if (moving) frame = requestAnimationFrame(() => update());
  }

  function refresh() {
    rect = band.getBoundingClientRect();
    for (const word of words) {
      if (word.shown || word.sweep) measure(word);
      else word.stamp = null;
    }
    update(true);
  }

  return {
    setGrid(layout) {
      grid = layout;
      goal = layout ? new Uint8Array(layout.cols * layout.rows) : null;
      gathers = layout ? new Uint8Array(layout.cols * layout.rows) : null;
      last = "";
      refresh();
    },

    add(el, { marks = {}, gather = false, title = null } = {}) {
      const word = { el, marks, title, gather: gather ? 1 : 0, stamp: null, kept: [], shown: false, sweep: null, stale: false };
      words.push(word);
      const turn = (shown, opening, { delay = 0, over = 0, cursor = false, defer = false }) => {
        word.shown = shown;
        word.stale = false;
        const timed = !still && (delay > 0 || over > 0);
        // (An opening runs LEAD ahead of the keys: it is over, and the
        // words measured again as they then stand, a moment after the last
        // of them has landed.)
        const start = performance.now() + delay + (opening ? -LEAD : LAG);
        const ms = Math.max(over, 1);
        word.sweep = timed ? { start, ms, end: start + ms + (opening ? LEAD + 60 : 0), opening, cursor } : null;
        if (opening || !word.stamp) {
          rect = band.getBoundingClientRect();
          measure(word); // as they stand now
        }
        // Switching rows applies both changes in the incoming row's show().
        if (!defer) update();
      };
      return {
        show: (how = {}) => turn(true, true, how),
        hide: (how = {}) => turn(false, false, how),
      };
    },

    refresh,

    cleared(x, y) {
      if (!goal || !grid || !rect) return false;
      const c = Math.floor((x - rect.left - grid.origin[0]) / grid.cell[0]);
      const r = Math.floor((y - rect.top - grid.origin[1]) / grid.cell[1]);
      if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return false;
      return goal[r * grid.cols + c] === 255;
    },
  };
}
