// The metrics dashboard: reads window.METRICS (data.js, built by
// scripts/metrics/metrics.cjs) and draws every chart as inline SVG. No
// libraries, no network: it opens straight from disk.
(function () {
  'use strict';

  const DATA = window.METRICS;
  const $ = (id) => document.getElementById(id);
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------------------------------------------------------------- */
  /* Small helpers                                                    */
  /* ---------------------------------------------------------------- */

  function h(tag, attrs, parent, text) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v);
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent, text) {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v);
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const fin = (x) => typeof x === 'number' && Number.isFinite(x);

  function compact(x) {
    const a = Math.abs(x);
    if (a >= 1e9) return `${+(x / 1e9).toFixed(a >= 1e10 ? 0 : 1)}B`;
    if (a >= 1e6) return `${+(x / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
    if (a >= 1e4) return `${+(x / 1e3).toFixed(a >= 1e5 ? 0 : 1)}K`;
    return Math.round(x).toLocaleString('en');
  }
  const trim = (x, d) => (+x.toFixed(d)).toLocaleString('en', { maximumFractionDigits: d });
  const FMT = {
    hours: { value: (x) => `${trim(x, x < 10 ? 1 : 0)} h`, axis: (x) => trim(x, 1), unit: 'hours' },
    minutes: { value: (x) => `${trim(x, x < 10 ? 1 : 0)} min`, axis: (x) => trim(x, 1), unit: 'minutes' },
    level: { value: (x) => `level ${trim(x, 1)}`, axis: (x) => trim(x, 0), unit: 'level' },
    levels: { value: (x) => `${trim(x, 1)} levels`, axis: (x) => trim(x, 1), unit: 'levels' },
    perHour: { value: (x) => `${trim(x, 1)} an hour`, axis: (x) => trim(x, 1), unit: 'per hour' },
    perSession: { value: (x) => `${trim(x, 1)} a session`, axis: (x) => trim(x, 1), unit: 'per 20 minutes' },
    gold: { value: (x) => `${compact(x)} gold`, axis: compact, unit: 'gold' },
    perMinute: { value: (x) => `${x >= 100 ? compact(x) : trim(x, x < 1 ? 2 : 1)} a minute`, axis: (x) => (x >= 1e4 ? compact(x) : trim(x, 2)), unit: 'per minute' },
    count: { value: (x) => compact(x), axis: compact, unit: '' },
    share: { value: (x) => `${Math.round(x * 100)}%`, axis: (x) => `${Math.round(x * 100)}%`, unit: '' },
    ratio: { value: (x) => `${trim(x, 2)}x`, axis: (x) => `${trim(x, 2)}x`, unit: 'times' },
    rooms: { value: (x) => `${trim(x, 2)} rooms`, axis: (x) => trim(x, 1), unit: 'rooms' },
    gain: { value: (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`, axis: (x) => `${Math.round(x * 100)}%`, unit: '' },
  };

  function niceStep(span, count) {
    const raw = span / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / mag;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  }
  /** A linear or log scale over [lo, hi] with clean ticks. */
  function scale(lo, hi, px0, px1, log, count) {
    if (log) {
      const a = Math.floor(Math.log10(Math.max(lo, 1e-9)));
      const b = Math.max(a + 1, Math.ceil(Math.log10(Math.max(hi, 1e-9))));
      const ticks = [];
      for (let e = a; e <= b; e++) ticks.push(Math.pow(10, e));
      const f = (v) => px0 + ((Math.log10(Math.max(v, Math.pow(10, a))) - a) / (b - a)) * (px1 - px0);
      return { f, ticks, lo: Math.pow(10, a), hi: Math.pow(10, b), log: true };
    }
    if (!(hi > lo)) hi = lo + 1;
    const step = niceStep(hi - lo, count || 4);
    const l = Math.floor(lo / step + 1e-9) * step;
    const u = Math.ceil(hi / step - 1e-9) * step;
    const ticks = [];
    for (let v = l; v <= u + step / 2; v += step) ticks.push(+v.toPrecision(12));
    const f = (v) => px0 + ((v - l) / (u - l || 1)) * (px1 - px0);
    return { f, ticks, lo: l, hi: u, log: false };
  }

  /* ---------------------------------------------------------------- */
  /* Tooltip                                                          */
  /* ---------------------------------------------------------------- */

  const tip = $('tip');
  function placeTip(evt, target) {
    let x, y;
    if (evt && typeof evt.clientX === 'number' && evt.type && evt.type.startsWith('pointer')) {
      x = evt.clientX;
      y = evt.clientY;
    } else {
      const r = target.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top;
    }
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = x + 14;
    if (left + tw > innerWidth - 8) left = Math.max(8, x - 14 - tw);
    let top = y - th - 12;
    if (top < 8) top = Math.min(innerHeight - th - 8, y + 18);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }
  /** content: { title, rows: [{ value, label, color }], extra: [text] } */
  function fillTip(c) {
    tip.replaceChildren();
    if (c.title) h('div', { class: 't' }, tip, c.title);
    for (const r of c.rows || []) {
      const row = h('div', { class: 'r' }, tip);
      if (r.color) h('i', { class: 'key', style: `background:${r.color}` }, row);
      h('b', {}, row, r.value);
      if (r.label) h('span', {}, row, r.label);
    }
    for (const x of c.extra || []) if (x) h('div', { class: 'x' }, tip, x);
  }
  function hover(el, content, enter, leave) {
    const show = (e) => {
      if (enter) enter();
      fillTip(typeof content === 'function' ? content() : content);
      tip.style.display = 'block';
      placeTip(e, el);
    };
    const hide = () => {
      if (leave) leave();
      tip.style.display = 'none';
    };
    el.addEventListener('pointerenter', show);
    el.addEventListener('pointermove', (e) => placeTip(e, el));
    el.addEventListener('pointerleave', hide);
    el.addEventListener('focus', show);
    el.addEventListener('blur', hide);
  }
  const spreadText = (v, fmt) => {
    if (!v || !fin(v.min) || !fin(v.max) || v.min === v.max) return null;
    const what = v.tenths ? 'Slowest and fastest tenth of seeds' : 'Lowest to highest seed';
    return `${what}: ${fmt.value(v.min)} to ${fmt.value(v.max)}${v.n ? ` (${v.n} seeds)` : ''}`;
  };

  /* ---------------------------------------------------------------- */
  /* State, runs and series                                           */
  /* ---------------------------------------------------------------- */

  const runs = DATA ? DATA.runs : [];
  // runs come newest first; the page opens on the newest one with the rework sim's journeys in it
  const firstRun = (runs.find((r) => r.sources.some((x) => x.kind === 'rework')) || runs[0] || {}).id;
  const state = { section: 'overview', cls: 'both', run: firstRun, vs: '', measure: 'xp' };
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    for (const k of Object.keys(state)) if (p.has(k)) state[k] = p.get(k);
    if (!runs.find((r) => r.id === state.run)) state.run = firstRun;
    if (state.vs && (!runs.find((r) => r.id === state.vs) || state.vs === state.run)) state.vs = '';
  }
  function writeHash() {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(state)) if (v) p.set(k, v);
    const next = `#${p.toString()}`;
    if (location.hash !== next) history.replaceState(null, '', next);
  }
  const mainRun = () => runs.find((r) => r.id === state.run);
  const vsRun = () => (state.vs ? runs.find((r) => r.id === state.vs) : null);
  const metaOf = () => mainRun().meta;
  const towersOf = () => metaOf().towers;
  const tower = (id) => towersOf().find((t) => t.id === id) || { id, name: id, short: id, numeral: '' };
  const className = (id) => (metaOf().classes.find((c) => c.id === id) || { name: id }).name;
  const allClassIds = () => {
    const ids = [];
    for (const r of [mainRun(), vsRun()]) if (r) for (const c of r.classIds) if (!ids.includes(c)) ids.push(c);
    return ids;
  };
  const shownClasses = () => (state.cls === 'both' ? allClassIds() : allClassIds().filter((c) => c === state.cls));

  const GAME_LABEL = { today: "Today's game", rework: 'Upgrades rework' };
  function gameLabel(run, g) {
    return run.games[g].source === 'balance' ? "Today's game (balance report)" : GAME_LABEL[g] || g;
  }
  /** Every (run, game) pair on show: the chosen run first, then the run it is compared with in lighter shades. */
  function seriesList(filter) {
    const out = [];
    const pairs = [['main', mainRun()], ['vs', vsRun()]];
    for (const [role, run] of pairs) {
      if (!run) continue;
      for (const g of ['today', 'rework']) {
        if (!run.games[g]) continue;
        const sr = { key: `${role}:${g}`, role, run, game: g, color: `var(--s-${g}${role === 'vs' ? '-2' : ''})` };
        sr.label = vsRun() ? `${gameLabel(run, g)}, ${run.name}` : gameLabel(run, g);
        sr.short = vsRun() ? `${g === 'today' ? 'Today' : 'Rework'}, ${run.name}` : g === 'today' ? 'Today' : 'Rework';
        if (!filter || filter(sr)) out.push(sr);
      }
    }
    return out;
  }
  const figOf = (sr, cls) => (sr.run.games[sr.game].classes || {})[cls] || null;
  const towerFig = (sr, cls, t) => {
    const f = figOf(sr, cls);
    return (f && f.towers && f.towers[t]) || null;
  };

  /* ---------------------------------------------------------------- */
  /* Cards, legends, tables                                           */
  /* ---------------------------------------------------------------- */

  function legend(parent, items) {
    const l = h('div', { class: 'legend' }, parent);
    for (const it of items) {
      const sp = h('span', {}, l);
      const k = s('svg', { width: 16, height: 12, 'aria-hidden': 'true' }, sp);
      if (it.kind === 'line') {
        s('line', { x1: 1, x2: 15, y1: 6, y2: 6, stroke: it.color, 'stroke-width': 2, 'stroke-linecap': 'round' }, k);
        s('circle', { cx: 8, cy: 6, r: 3, fill: it.color }, k);
      } else if (it.kind === 'dot') s('circle', { cx: 8, cy: 6, r: 4, fill: it.color }, k);
      else if (it.kind === 'spread') s('line', { x1: 8, x2: 8, y1: 1, y2: 11, stroke: 'var(--spread)', 'stroke-width': 1 }, k);
      else if (it.kind === 'band') s('rect', { x: 1, y: 1, width: 14, height: 10, rx: 2, fill: 'var(--band)' }, k);
      else if (it.kind === 'tick') s('rect', { x: 7, y: 1, width: 2, height: 10, fill: it.color }, k);
      else s('rect', { x: 2, y: 1, width: 12, height: 10, rx: 2, fill: it.color }, k);
      h('span', {}, sp, it.label);
    }
    return l;
  }
  const seriesLegend = (series, kind) => series.map((sr) => ({ label: sr.label, color: sr.color, kind }));

  /** A chart card: title, a line on what it shows, the chart, and its numbers as a table on request. */
  function card(parent, o) {
    const c = h('section', { class: 'card' }, parent);
    h('h3', {}, c, o.title);
    if (o.what) h('p', { class: 'what' }, c, o.what);
    if (o.legend && o.legend.length) legend(c, o.legend);
    const body = h('div', {}, c);
    if (o.draw) o.draw(body);
    if (o.table) {
      const tools = h('div', { class: 'tools' }, c);
      const btn = h('button', { class: 'ghost', type: 'button', 'aria-expanded': 'false' }, tools, 'Show the numbers');
      const holder = h('div', { class: 'tablewrap', hidden: '' }, c);
      btn.addEventListener('click', () => {
        const open = holder.hidden;
        holder.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'Hide the numbers' : 'Show the numbers';
        if (open && !holder.firstChild) table(holder, o.table());
      });
    }
    return c;
  }
  /** { head: [text], rows: [[cell]] }; a cell is text, or { text, num, status }. */
  function table(parent, t) {
    const tb = h('table', {}, parent);
    const tr = h('tr', {}, h('thead', {}, tb));
    t.head.forEach((x, i) => h('th', { class: i > 0 && t.num !== false ? 'num' : null }, tr, x));
    const body = h('tbody', {}, tb);
    for (const row of t.rows) {
      const r = h('tr', {}, body);
      row.forEach((cell, i) => {
        const c = typeof cell === 'object' && cell ? cell : { text: cell };
        const td = h('td', { class: (c.num ?? (i > 0 && t.num !== false)) ? 'num' : null }, r);
        if (c.status) statusBadge(td, c.status, c.text, c.small);
        else td.textContent = c.text ?? '–';
      });
    }
    return tb;
  }
  const STATUS = { pass: ['✓', 'Pass'], warn: ['!', 'Worth a look'], fail: ['✕', 'Fails'], info: ['i', 'Note'], none: ['–', 'Not measured'] };
  function statusBadge(parent, status, text, small) {
    const sp = h('span', { class: `status ${status}` }, parent);
    h('i', { 'aria-hidden': 'true' }, sp, STATUS[status][0]);
    h('span', {}, sp, text || STATUS[status][1]);
    if (small) h('small', {}, parent, small);
    return sp;
  }
  const statCell = (v, fmt) => (v && fin(v.med) ? `${fmt.value(v.med)}${fin(v.min) && fin(v.max) && v.min !== v.max ? ` (${fmt.axis(v.min)}–${fmt.axis(v.max)})` : ''}` : '–');

  /** Lay out one panel per entry side by side (wrapping when narrow) and draw each at its width. */
  function panels(body, defs, draw) {
    const wrap = h('div', { class: `panels${defs.length === 4 ? ' two' : ''}` }, body);
    // every panel is laid out before any is measured, so they share the row
    const ps = defs.map((d) => {
      const p = h('div', { class: `panel${defs.length === 1 ? ' full' : ''}` }, wrap);
      if (d.title) h('h4', {}, p, d.title);
      return p;
    });
    const widths = ps.map((p) => p.clientWidth);
    defs.forEach((d, i) => draw(ps[i], Math.max(240, widths[i]), d, i));
    return wrap;
  }
  /** The value range over every panel, series and category, so panels share a scale. */
  function domainOf(defs, series, cats, spread) {
    let lo = Infinity, hi = -Infinity;
    for (const d of defs) for (const sr of series) for (const c of cats) {
      const v = d.value(sr, c);
      if (!v) continue;
      for (const x of spread ? [v.med, v.min, v.max] : [v.med]) if (fin(x)) {
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    }
    return lo <= hi ? [lo, hi] : null;
  }

  /* ---------------------------------------------------------------- */
  /* Charts                                                           */
  /* ---------------------------------------------------------------- */

  const M = { l: 52, r: 12, t: 24, b: 30 };
  function frame(parent, width, height, y, fmt, unit) {
    const svgEl = s('svg', { width, height, role: 'img' }, parent);
    const g = s('g', {}, svgEl);
    for (const t of y.ticks) {
      const py = y.f(t);
      s('line', { x1: M.l, x2: width - M.r, y1: py, y2: py, stroke: 'var(--grid)', 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, g);
      s('text', { x: M.l - 8, y: py + 4, 'text-anchor': 'end' }, g, fmt.axis(t));
    }
    if (unit) s('text', { x: 0, y: 9 }, g, unit);
    return svgEl;
  }
  function baseline(svgEl, width, py) {
    s('line', { x1: M.l, x2: width - M.r, y1: py, y2: py, stroke: 'var(--axis)', 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svgEl);
  }
  function refLines(svgEl, width, y, refs) {
    for (const r of refs || []) {
      if (!(r.value >= y.lo && r.value <= y.hi)) continue;
      const py = y.f(r.value);
      s('line', { x1: M.l, x2: width - M.r, y1: py, y2: py, stroke: 'var(--text-secondary)', 'stroke-width': 1, opacity: 0.6, 'pointer-events': 'none' }, svgEl);
      s('text', { x: width - M.r, y: py - 4, 'text-anchor': 'end', class: 'halo', 'pointer-events': 'none' }, svgEl, r.label);
    }
  }
  function xLabels(svgEl, cats, x, py, width) {
    const gw = (width - M.l - M.r) / cats.length;
    for (let i = 0; i < cats.length; i++) {
      const label = gw < 46 && cats[i].tiny ? cats[i].tiny : cats[i].label;
      s('text', { x: x(i), y: py + 18, 'text-anchor': 'middle' }, svgEl, label);
    }
  }
  /** A bar whose data end has 4px round corners and whose baseline end is square. */
  function barPath(x, w, y0, y1) {
    const r = Math.min(4, w / 2, Math.abs(y1 - y0));
    if (y1 <= y0) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
    return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
  }
  function whisker(parent, cx, ya, yb) {
    s('line', { x1: cx, x2: cx, y1: ya, y2: yb, stroke: 'var(--spread)', 'stroke-width': 1 }, parent);
    s('line', { x1: cx - 3, x2: cx + 3, y1: ya, y2: ya, stroke: 'var(--spread)', 'stroke-width': 1 }, parent);
    s('line', { x1: cx - 3, x2: cx + 3, y1: yb, y2: yb, stroke: 'var(--spread)', 'stroke-width': 1 }, parent);
  }

  /**
   * Columns per category (towers, usually), one per series, with the spread over seeds as a thin
   * line. On a log scale the columns become dots: a bar's length means nothing there.
   * o: { cats, series, value(sr, cat), fmt, domain, log, ranges(cat) -> [lo, hi], refs, extra(sr, cat), mark(cat), title, height }
   */
  function columnChart(parent, width, o) {
    const height = o.height || 230;
    const dom = o.domain || [0, 1];
    const lo = o.log ? dom[0] : Math.min(0, dom[0]);
    let hi = o.log ? dom[1] : Math.max(0, dom[1]);
    if (o.ranges) for (const c of o.cats) { const r = o.ranges(c); if (r) hi = Math.max(hi, r[1]); }
    for (const r of o.refs || []) hi = Math.max(hi, r.value);
    const y = scale(lo, hi * (o.log ? 1 : 1.04), height - M.b, M.t, o.log, 4);
    const svgEl = frame(parent, width, height, y, o.fmt, o.unit === undefined ? o.fmt.unit : o.unit);
    svgEl.setAttribute('aria-label', o.aria || o.title || 'chart');
    const gw = (width - M.l - M.r) / o.cats.length;
    const cx = (i) => M.l + gw * (i + 0.5);
    const n = o.series.length;
    const bw = Math.max(4, Math.min(24, (gw * 0.72 - 2 * (n - 1)) / n));
    const total = n * bw + 2 * (n - 1);
    const y0 = y.log ? height - M.b : y.f(0);
    o.cats.forEach((cat, i) => {
      const r = o.ranges && o.ranges(cat);
      if (r) {
        const top = y.f(r[1]), bot = y.f(r[0]);
        s('rect', { x: cx(i) - gw * 0.42, width: gw * 0.84, y: top, height: Math.max(1, bot - top), rx: 4, fill: 'var(--band)' }, svgEl);
      }
    });
    o.cats.forEach((cat, i) => {
      let topMost = Infinity;
      o.series.forEach((sr, k) => {
        const v = o.value(sr, cat);
        const x = cx(i) - total / 2 + k * (bw + 2);
        if (!v || !fin(v.med)) return;
        const g = s('g', {}, svgEl);
        let mark;
        const py = y.f(v.med);
        if (y.log) mark = s('circle', { cx: x + bw / 2, cy: py, r: 4.5, fill: sr.color, stroke: 'var(--surface-1)', 'stroke-width': 2 }, g);
        else mark = s('path', { d: barPath(x, bw, y0, py), fill: sr.color }, g);
        if (fin(v.min) && fin(v.max) && v.max > v.min) {
          whisker(g, x + bw / 2, y.f(v.min), y.f(v.max));
          topMost = Math.min(topMost, y.f(v.max));
        }
        topMost = Math.min(topMost, py);
        const hit = s('rect', { class: 'hit', x: x - 1, width: bw + 2, y: M.t, height: height - M.t - M.b, tabindex: 0, 'aria-label': `${sr.label}, ${cat.full || cat.label}: ${o.fmt.value(v.med)}` }, g);
        hover(hit, () => ({
          title: [o.title, cat.full || cat.label].filter(Boolean).join(' · '),
          rows: [{ value: o.fmt.value(v.med), label: sr.label, color: sr.color }],
          extra: [spreadText(v, o.fmt), ...(o.extra ? o.extra(sr, cat) || [] : [])],
        }), () => mark.classList.add('lift'), () => mark.classList.remove('lift'));
      });
      if (o.mark && o.mark(cat) && topMost < Infinity) s('text', { x: cx(i), y: Math.max(10, topMost - 6), 'text-anchor': 'middle', class: 'ink', 'font-weight': 600 }, svgEl, 'best');
    });
    refLines(svgEl, width, y, o.refs);
    baseline(svgEl, width, y0);
    xLabels(svgEl, o.cats, cx, height - M.b, width);
    return svgEl;
  }

  /**
   * One line per series over ordered categories, the spread over seeds as a light wash, and a
   * crosshair that reads out every series at the category under the pointer.
   */
  function lineChart(parent, width, o) {
    const height = o.height || 230;
    const dom = o.domain || [0, 1];
    let hi = dom[1];
    for (const r of o.refs || []) hi = Math.max(hi, r.value);
    const lo = o.zero === false ? dom[0] : Math.min(0, dom[0]);
    const y = scale(lo, hi * 1.04, height - M.b, M.t, false, 4);
    const svgEl = frame(parent, width, height, y, o.fmt, o.unit === undefined ? o.fmt.unit : o.unit);
    svgEl.setAttribute('aria-label', o.aria || o.title || 'chart');
    const gw = (width - M.l - M.r) / o.cats.length;
    const cx = (i) => M.l + gw * (i + 0.5);
    // washes first, then lines, then markers on top
    for (const sr of o.series) {
      let seg = [];
      const flush = () => {
        if (seg.length > 1) {
          const top = seg.map(([i, v]) => `${cx(i)},${y.f(v.max)}`);
          const bot = seg.slice().reverse().map(([i, v]) => `${cx(i)},${y.f(v.min)}`);
          s('polygon', { points: [...top, ...bot].join(' '), fill: sr.color, opacity: 0.1 }, svgEl);
        }
        seg = [];
      };
      o.cats.forEach((c, i) => {
        const v = o.value(sr, c);
        if (v && fin(v.min) && fin(v.max)) seg.push([i, v]);
        else flush();
      });
      flush();
    }
    for (const sr of o.series) {
      let d = '';
      let pen = false;
      o.cats.forEach((c, i) => {
        const v = o.value(sr, c);
        if (v && fin(v.med)) {
          d += `${pen ? 'L' : 'M'}${cx(i)},${y.f(v.med)}`;
          pen = true;
        } else pen = false;
      });
      s('path', { d, fill: 'none', stroke: sr.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svgEl);
    }
    for (const sr of o.series) o.cats.forEach((c, i) => {
      const v = o.value(sr, c);
      if (v && fin(v.med)) s('circle', { cx: cx(i), cy: y.f(v.med), r: 4, fill: sr.color, stroke: 'var(--surface-1)', 'stroke-width': 2 }, svgEl);
    });
    refLines(svgEl, width, y, o.refs);
    baseline(svgEl, width, y.f(Math.max(y.lo, Math.min(0, y.hi))));
    xLabels(svgEl, o.cats, cx, height - M.b, width);
    const cross = s('line', { y1: M.t, y2: height - M.b, stroke: 'var(--axis)', 'stroke-width': 1, visibility: 'hidden' }, svgEl);
    o.cats.forEach((c, i) => {
      const vals = o.series.map((sr) => [sr, o.value(sr, c)]).filter(([, v]) => v && fin(v.med));
      if (!vals.length) return;
      const hit = s('rect', { class: 'hit', x: cx(i) - gw / 2, width: gw, y: M.t, height: height - M.t - M.b, tabindex: 0, 'aria-label': `${c.full || c.label}: ${vals.map(([sr, v]) => `${sr.label} ${o.fmt.value(v.med)}`).join(', ')}` }, svgEl);
      hover(hit, () => ({
        title: [o.title, c.full || c.label].filter(Boolean).join(' · '),
        rows: vals.map(([sr, v]) => ({
          value: o.fmt.value(v.med),
          label: vals.length > 1 && fin(v.min) && fin(v.max) && v.max > v.min ? `${sr.label} (${o.fmt.axis(v.min)} to ${o.fmt.axis(v.max)})` : sr.label,
          color: sr.color,
        })),
        extra: vals.length === 1 ? [spreadText(vals[0][1], o.fmt), ...(o.extra ? o.extra(c) || [] : [])] : [vals.some(([, v]) => v.tenths) ? 'In brackets: the spread over seeds' : 'In brackets: lowest to highest seed', ...(o.extra ? o.extra(c) || [] : [])],
      }), () => {
        cross.setAttribute('x1', cx(i));
        cross.setAttribute('x2', cx(i));
        cross.setAttribute('visibility', 'visible');
      }, () => cross.setAttribute('visibility', 'hidden'));
    });
    return svgEl;
  }

  /** The balance report keeps only the slow and fast tenth of seeds, not the extremes. */
  const spreadWords = (series) => (series.some((sr) => sr.run.games[sr.game].source === 'balance') ? 'lowest to highest seed (balance report: slow to fast tenth)' : 'lowest to highest seed');
  /** Tower categories for the towers any series reached. */
  function towerCats(series, classes) {
    return towersOf().filter((t) => series.some((sr) => classes.some((c) => towerFig(sr, c, t.id)))).map((t) => ({ id: t.id, label: t.short, tiny: t.numeral, full: `${t.numeral}. ${t.name}` }));
  }
  /** A chart of one figure per tower, a panel per class shown. */
  function perTowerCard(parent, o) {
    const series = o.series || seriesList((sr) => shownClasses().some((c) => figOf(sr, c)));
    const classes = shownClasses();
    const pick = (sr, cls, t) => {
      const f = towerFig(sr, cls, t);
      return f ? o.pick(f, sr, cls, t) : null;
    };
    const present = series.filter((sr) => classes.some((c) => towersOf().some((t) => pick(sr, c, t.id))));
    if (!present.length) return null;
    const cats = towerCats(present, classes);
    const defs = classes.map((c) => ({ title: classes.length > 1 || o.showClass ? className(c) : null, cls: c, value: (sr, cat) => pick(sr, c, cat.id) }));
    const kind = o.kind || 'line';
    return card(parent, {
      title: o.title,
      what: o.what,
      legend: [
        ...seriesLegend(present, kind === 'line' ? 'line' : o.log ? 'dot' : 'rect'),
        ...(o.noSpread ? [] : [kind === 'line' ? { label: `${spreadWords(present)} (shading)`, kind: 'band' } : { label: spreadWords(present), kind: 'spread' }]),
        ...(o.legendExtra || []),
      ],
      draw: (body) => {
        const domain = domainOf(defs, present, cats, !o.noSpread);
        panels(body, defs, (p, w, d) => (kind === 'line' ? lineChart : columnChart)(p, w, {
          cats, series: present, value: d.value, fmt: o.fmt, domain, log: o.log, refs: o.refs, zero: o.zero,
          ranges: o.ranges, title: d.title, height: o.height, extra: o.extra && ((sr, cat) => o.extra(sr, d.cls, cat)),
        }));
      },
      table: () => ({
        head: ['Class', 'Tower', ...present.map((sr) => sr.label)],
        num: true,
        rows: defs.flatMap((d) => cats.map((cat) => [{ text: className(d.cls), num: false }, { text: cat.full, num: false }, ...present.map((sr) => statCell(d.value(sr, cat), o.fmt))])),
      }),
    });
  }

  /* ---------------------------------------------------------------- */
  /* Sections                                                         */
  /* ---------------------------------------------------------------- */

  const anyTower = (pick) => seriesList().some((sr) => allClassIds().some((c) => towersOf().some((t) => {
    const f = towerFig(sr, c, t.id);
    return f && pick(f);
  })));
  const anyFig = (pick) => seriesList().some((sr) => allClassIds().some((c) => {
    const f = figOf(sr, c);
    return f && pick(f);
  }));
  const SPREAD_LINE = 'Each mark is the middle seed (the median); the thin line or light shading around it runs from the lowest seed to the highest.';

  function head(parent, title, intro) {
    const d = h('div', { class: 'section-head' }, parent);
    h('h2', {}, d, title);
    if (intro) h('p', {}, d, intro);
  }

  /* Overview ---------------------------------------------------------- */

  function tiles(parent, series) {
    const wrap = h('div', { class: 'tiles' }, parent);
    const classes = shownClasses();
    const all = towersOf().length;
    const entries = classes.map((c) => ({ label: `Hours to clear all ${all} towers: ${className(c)}`, value: (sr) => {
      const f = figOf(sr, c);
      return f && f.total ? f.total.med : null;
    }, note: (sr) => {
      const f = figOf(sr, c);
      if (!f) return null;
      if (f.sumOfMedians) return 'sum of each tower\'s median';
      return f.allCleared !== undefined && f.allCleared < f.seeds ? `${f.allCleared} of ${f.seeds} seeds cleared every tower` : null;
    } }));
    if (classes.length > 1) entries.push({ label: 'Both classes together', value: (sr) => {
      let sum = 0;
      for (const c of classes) {
        const f = figOf(sr, c);
        if (!f || !f.total) return null;
        sum += f.total.med;
      }
      return sum;
    }, note: () => null });
    for (const e of entries) {
      const t = h('div', { class: 'tile' }, wrap);
      h('div', { class: 'label' }, t, e.label);
      const vals = new Map(series.map((sr) => [sr.key, e.value(sr)]));
      let first = true;
      for (const sr of series) {
        const v = vals.get(sr.key);
        if (!fin(v)) continue;
        const row = h('div', { class: `trow${first ? ' lead' : ''}` }, t);
        first = false;
        const who = h('span', { class: 'who' }, row);
        const k = s('svg', { width: 10, height: 10, 'aria-hidden': 'true' }, who);
        s('rect', { width: 10, height: 10, rx: 2, fill: sr.color }, k);
        h('span', {}, who, sr.label);
        h('span', { class: 'value' }, row, FMT.hours.value(v));
        // the rework against today's game in the same run; a compared run against the chosen run's same game
        const base = sr.role === 'vs' ? series.find((x) => x.role === 'main' && x.game === sr.game) : sr.game === 'rework' ? series.find((x) => x.role === sr.role && x.game === 'today') : null;
        const b = base && vals.get(base.key);
        const d = fin(b) && b > 0 ? (v - b) / b : null;
        h('span', { class: 'delta', title: base && fin(d) ? `against ${base.label}` : null }, row, fin(d) ? `${d >= 0 ? '+' : '−'}${Math.abs(Math.round(d * 100))}% against ${sr.role === 'vs' ? base.run.name : 'today'}` : '');
        const note = e.note(sr);
        if (note) h('div', { class: 'delta' }, t, note);
      }
    }
  }

  function overview(parent) {
    head(parent, 'Overview', `How long a climber takes to clear each tower, in game hours at 1x speed, for every class and seed the simulation played. ${SPREAD_LINE}`);
    const series = seriesList((sr) => shownClasses().some((c) => figOf(sr, c)));
    tiles(parent, series);
    const R = metaOf().rules;
    perTowerCard(parent, {
      title: 'Hours to clear each tower',
      what: 'Game hours from entering a tower to beating its boss (at 4x speed, a quarter of this). The gray band is the range the progression rules aim for; each tower should take longer than the one before.',
      kind: 'column',
      fmt: FMT.hours,
      pick: (f) => f.hours,
      ranges: R && R.towerHours ? (cat) => R.towerHours[towersOf().findIndex((t) => t.id === cat.id)] || null : null,
      legendExtra: R && R.towerHours ? [{ label: 'target range', kind: 'band' }] : [],
      extra: (sr, cls, cat) => {
        const f = towerFig(sr, cls, cat.id);
        return f ? [`${f.cleared} of ${f.played} seeds cleared it${f.farmHours && f.farmHours.med > 0 ? `; ${FMT.hours.value(f.farmHours.med)} of it farming` : ''}`] : [];
      },
    });
    const goal = R && R.towerHours ? R.towerHours : null;
    if (goal) {
      card(parent, {
        title: 'The hour ranges the rules aim for',
        what: 'From RULES in src/game/progression.ts: the time an efficient player (the bot) should take per tower.',
        table: null,
        draw: (body) => table(body, { head: ['Tower', 'Fewest hours', 'Most hours'], rows: towersOf().map((t, i) => [{ text: `${t.numeral}. ${t.name}`, num: false }, goal[i] ? `${goal[i][0]} h` : '–', goal[i] ? `${goal[i][1]} h` : '–']) }),
      });
    }
  }

  /* Levels ------------------------------------------------------------ */

  function levels(parent) {
    head(parent, 'Levels', `How levels come along: the level at each tower's clear, how long each level takes, and how often one arrives. Levels should keep coming but slow down from tower to tower. ${SPREAD_LINE}`);
    perTowerCard(parent, {
      title: 'Level when each tower is cleared',
      what: 'The climber\'s level at the moment the tower\'s boss falls. A steady climb means each tower asks for more levels than the last.',
      fmt: FMT.level, pick: (f) => f.level, zero: false,
    });
    perTowerCard(parent, {
      title: 'Minutes per level in each tower',
      what: 'Minutes of the tower climb divided by the levels gained in it: how long one level takes there. Good: it rises from tower to tower, so levels feel earned later on.',
      fmt: FMT.minutes, pick: (f) => f.minutesPerLevel,
    });
    perTowerCard(parent, {
      title: 'Levels gained per hour',
      what: 'Level-ups per game hour in each tower climb. The other side of the chart above: it should fall gently, never to nothing.',
      fmt: FMT.perHour, pick: (f) => f.levelsPerHour,
    });
    perTowerCard(parent, {
      title: 'Levels gained in each tower',
      what: 'How many levels the climber gains between entering a tower and clearing it.',
      kind: 'column', fmt: FMT.levels, pick: (f) => f.levelsGained,
    });
    if (anyTower((f) => f.xpPerMinute)) perTowerCard(parent, {
      title: 'Experience per minute on the way up',
      what: 'Experience earned while climbing each tower to its first clear, per game minute.',
      fmt: FMT.perMinute, pick: (f) => f.xpPerMinute,
    });
    if (anyTower((f) => f.levelLongest)) perTowerCard(parent, {
      title: 'Longest wait for a level',
      what: 'The longest stretch of each tower climb with no level-up, in game minutes at 1x (a quarter of it at 4x).',
      fmt: FMT.minutes, pick: (f) => f.levelLongest,
    });
    if (anyFig((f) => f.timelines && f.timelines.some((t) => t.levels))) timelineCard(parent, 'levels');
  }

  /* Gear -------------------------------------------------------------- */

  function gear(parent) {
    head(parent, 'Gear', 'How often gear gets better: a purchase or a new form in the rework, a kept find or a change of what is worn in today\'s game. A "session" is 20 minutes of real play at 1x speed (at 4x, four times as many moments). ' + SPREAD_LINE);
    perTowerCard(parent, {
      title: 'Gear moments per 20-minute session',
      what: 'How many times gear gets better in 20 minutes of play at 1x, in each tower. Good: at least one or two a session, all the way up.',
      fmt: FMT.perSession, pick: (f) => f.gearPerSession,
    });
    perTowerCard(parent, {
      title: 'Longest wait for better gear',
      what: 'The longest stretch of each tower climb with no gear moment, in game minutes at 1x (a quarter of it at 4x). Good: short enough that a session never passes empty.',
      fmt: FMT.minutes, pick: (f) => f.gearLongest,
    });
    perTowerCard(parent, {
      title: 'Typical wait between gear moments',
      what: 'The median gap between two gear moments in each tower climb, in game minutes at 1x.',
      fmt: FMT.minutes, pick: (f) => f.gearTypical,
    });
    timelineCard(parent, 'gear');
  }

  /**
   * Every seed's journey as a row: the towers as gray stretches, and a tick at each moment gear
   * got better (or a level came). One panel per (run, game) and class.
   */
  function timelineCard(parent, kind) {
    const classes = shownClasses();
    const items = [];
    for (const sr of seriesList()) for (const c of classes) {
      const f = figOf(sr, c);
      if (f && f.timelines && f.timelines.some((t) => (kind === 'gear' ? t.gear.length : t.levels))) items.push({ sr, c, f });
    }
    if (!items.length) return;
    const xmax = Math.max(...items.flatMap((it) => it.f.timelines.map((t) => (t.towers.length ? t.towers[t.towers.length - 1].end : 0))));
    card(parent, {
      title: kind === 'gear' ? 'When gear got better, seed by seed' : 'When each level came, seed by seed',
      what: `Each row is one seed's whole journey in game hours; the gray stretches are the towers, one after another, and each tick is a moment ${kind === 'gear' ? 'gear got better' : 'a level came'}. Good: ticks all along every row, with no long empty stretches.`,
      legend: [...seriesList().filter((sr) => items.some((it) => it.sr.key === sr.key)).map((sr) => ({ label: sr.label, color: sr.color, kind: 'tick' })), { label: 'a tower climb', kind: 'band' }],
      draw: (body) => {
        for (const it of items) {
          const p = h('div', { class: 'panel full' }, body);
          h('h4', {}, p, classes.length > 1 ? `${it.sr.label}: ${className(it.c)}` : it.sr.label);
          timeline(p, Math.max(300, p.clientWidth), it, xmax, kind);
        }
      },
      table: () => ({
        head: ['Game', 'Class', 'Seed', ...towersOf().map((t) => t.short)],
        rows: items.flatMap((it) => it.f.timelines.map((tl) => [{ text: it.sr.label, num: false }, { text: className(it.c), num: false }, { text: String(tl.seed), num: false }, ...towersOf().map((t) => {
          const seg = tl.towers.find((x) => x.id === t.id);
          if (!seg) return '–';
          const marks = (kind === 'gear' ? tl.gear : tl.levels || []).filter((m) => m >= seg.start && m <= seg.end).length;
          return `${marks} in ${FMT.hours.value(seg.end - seg.start)}`;
        })])),
      }),
    });
  }
  function timeline(parent, width, it, xmax, kind) {
    const rowH = 16, top = 4, left = 64, right = 12;
    const rows = it.f.timelines;
    const height = top + rows.length * rowH + 26;
    const svgEl = s('svg', { width, height, role: 'img', 'aria-label': `${kind} timeline` }, parent);
    const x = scale(0, xmax, left, width - right, false, 8);
    for (const t of x.ticks) {
      const px = x.f(t);
      s('line', { x1: px, x2: px, y1: top, y2: top + rows.length * rowH, stroke: 'var(--grid)', 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svgEl);
      s('text', { x: px, y: height - 8, 'text-anchor': 'middle' }, svgEl, `${trim(t, 1)} h`);
    }
    rows.forEach((tl, r) => {
      const y = top + r * rowH;
      s('text', { x: left - 8, y: y + rowH / 2 + 4, 'text-anchor': 'end' }, svgEl, `seed ${tl.seed}`);
      const marks = kind === 'gear' ? tl.gear : tl.levels || [];
      tl.towers.forEach((seg, i) => {
        const x0 = x.f(seg.start), x1 = x.f(seg.end);
        s('rect', { x: x0 + (i ? 1 : 0), width: Math.max(1, x1 - x0 - (i ? 2 : 0)), y: y + 3, height: rowH - 6, rx: 2, fill: i % 2 ? 'var(--surface-3)' : 'var(--surface-2)' }, svgEl);
      });
      const path = marks.map((m) => `M${x.f(m).toFixed(1)},${y + 2}v${rowH - 4}`).join('');
      if (path) s('path', { d: path, stroke: it.sr.color, 'stroke-width': 1.5, fill: 'none' }, svgEl);
      tl.towers.forEach((seg) => {
        const x0 = x.f(seg.start), x1 = x.f(seg.end);
        const n = marks.filter((m) => m >= seg.start && m <= seg.end);
        const gaps = [seg.start, ...n, seg.end].slice(1).map((m, k, a) => m - (k ? a[k - 1] : seg.start));
        const hit = s('rect', { class: 'hit', x: x0, width: Math.max(2, x1 - x0), y, height: rowH, tabindex: 0, 'aria-label': `seed ${tl.seed}, ${tower(seg.id).name}: ${n.length} moments` }, svgEl);
        hover(hit, {
          title: `${it.sr.label} · ${className(it.c)} · seed ${tl.seed}`,
          rows: [{ value: `${n.length} ${kind === 'gear' ? 'gear moments' : 'levels'}`, label: `${tower(seg.id).numeral}. ${tower(seg.id).name}`, color: it.sr.color }],
          extra: [`From ${FMT.hours.value(seg.start)} to ${FMT.hours.value(seg.end)}${seg.cleared ? '' : ' (not cleared)'}`, `Longest wait: ${FMT.minutes.value(Math.max(...gaps) * 60)}`],
        });
      });
    });
  }

  /* Gold -------------------------------------------------------------- */

  function gold(parent) {
    head(parent, 'Gold', `Gold earned, spent and held in each tower climb. Gold grows many times over from tower to tower, so the amounts are on a log scale (each gridline is ten times the one below). ${SPREAD_LINE}`);
    perTowerCard(parent, {
      title: 'Gold earned in each tower climb', kind: 'column', log: true,
      what: 'Everything earned between entering the tower and clearing it (log scale). It should grow tower to tower.',
      fmt: FMT.gold, pick: (f) => f.goldEarned,
    });
    const R = metaOf().rules;
    perTowerCard(parent, {
      title: 'Share of the gold earned that gets spent', kind: 'column',
      what: `Gold spent in the climb divided by gold earned in it. Good: gold has a use, so this stays well above zero. It can pass 100% when gold saved in earlier towers gets spent${R && R.goldUse ? ` (the rules ask for at least ${Math.round(R.goldUse * 100)}% over a whole journey)` : ''}.`,
      fmt: FMT.share, pick: (f) => f.goldShare,
      refs: R && R.goldUse ? [{ value: R.goldUse, label: `rules: at least ${Math.round(R.goldUse * 100)}%` }] : null,
    });
    perTowerCard(parent, {
      title: 'Gold spent in each tower climb', kind: 'column', log: true,
      what: 'What the climber spent while climbing the tower (log scale). A seed that spent nothing sits on the bottom line.',
      fmt: FMT.gold, pick: (f) => (f.goldSpent && f.goldSpent.med > 0 ? f.goldSpent : null),
    });
    perTowerCard(parent, {
      title: 'Gold held when each tower is cleared', kind: 'column', log: true,
      what: 'Gold left over at the clear (log scale). A pile that keeps growing means there is nothing worth buying.',
      fmt: FMT.gold, pick: (f) => f.goldHeld,
    });
  }

  /* Materials --------------------------------------------------------- */

  function materials(parent) {
    head(parent, 'Materials', 'The Upgrades rework\'s materials: how many of each a climber gathers over the whole journey, how much of it gets spent, and what it is worth. "Worth" is how many rooms of the next tower a climber loses when the upgrades that material paid for are taken back (forecast on the same dice); bigger is more valuable, near zero means it hardly matters.');
    const series = seriesList((sr) => shownClasses().some((c) => figOf(sr, c) && figOf(sr, c).materials));
    if (!series.length) return;
    for (const c of shownClasses()) {
      const mine = series.filter((sr) => figOf(sr, c) && figOf(sr, c).materials);
      if (!mine.length) continue;
      const rows = [];
      const seen = new Set();
      for (const sr of mine) for (const m of figOf(sr, c).materials) if (!seen.has(m.id)) { seen.add(m.id); rows.push(m); }
      const value = (sr, id, key) => {
        const m = figOf(sr, c).materials.find((x) => x.id === id);
        if (!m) return null;
        if (key === 'spentShare') return fin(m.spentShare) ? { med: m.spentShare } : null;
        return m[key];
      };
      const cols = [
        { key: 'gathered', title: 'Gathered over the journey', fmt: FMT.count },
        { key: 'spentShare', title: 'Share of it spent', fmt: FMT.share },
      ];
      if (mine.some((sr) => figOf(sr, c).hasWorth)) cols.push({ key: 'worth', title: 'What it is worth (rooms)', fmt: FMT.rooms });
      card(parent, {
        title: shownClasses().length > 1 ? `Materials: ${className(c)}` : 'Materials',
        what: 'Grouped by the tower that drops them, with each material\'s job. Good: every material gets spent, and each one is worth something somewhere (no material that is never worth having).',
        legend: [...seriesLegend(mine, 'rect'), { label: 'lowest to highest seed', kind: 'spread' }],
        draw: (body) => materialChart(body, Math.max(600, body.clientWidth), { rows, series: mine, cols, value }),
        table: () => ({
          head: ['Material', 'Tower', 'Job', ...mine.flatMap((sr) => cols.map((col) => `${col.title}${mine.length > 1 ? `, ${sr.short}` : ''}`))],
          rows: rows.map((m) => [{ text: m.name, num: false }, { text: m.tower ? tower(m.tower).short : '–', num: false }, { text: m.job || '–', num: false }, ...mine.flatMap((sr) => cols.map((col) => statCell(value(sr, m.id, col.key), col.fmt)))]),
        }),
      });
    }
  }
  /** Rows of materials grouped by tower, with one aligned column of bars per measure. */
  function materialChart(parent, width, o) {
    const nameW = 210, gap = 48;
    const n = o.series.length;
    const barH = n > 1 ? 7 : 10;
    const rowH = n * barH + (n - 1) * 2 + 10;
    const groupH = 24;
    const lines = [];
    let lastTower;
    for (const m of o.rows) {
      if (m.tower !== lastTower) {
        lines.push({ group: m.tower });
        lastTower = m.tower;
      }
      lines.push({ m });
    }
    const top = 22;
    const height = top + lines.reduce((a, l) => a + (l.group !== undefined ? groupH : rowH), 0) + 26;
    const colW = (width - nameW - gap * (o.cols.length - 1)) / o.cols.length;
    const svgEl = s('svg', { width, height, role: 'img', 'aria-label': 'materials' }, parent);
    const scales = o.cols.map((col, k) => {
      let lo = 0, hi = 0;
      for (const m of o.rows) for (const sr of o.series) {
        const v = o.value(sr, m.id, col.key);
        if (!v) continue;
        for (const x of [v.med, v.min, v.max]) if (fin(x)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      }
      if (col.key === 'spentShare') hi = Math.max(hi, 1);
      const x0 = nameW + k * (colW + gap);
      return scale(lo, hi, x0, x0 + colW, false, 4);
    });
    o.cols.forEach((col, k) => {
      const x = scales[k];
      const x0 = nameW + k * (colW + gap);
      s('text', { x: x0, y: 12, class: 'ink', 'font-weight': 600 }, svgEl, col.title);
      for (const t of x.ticks) {
        const px = x.f(t);
        s('line', { x1: px, x2: px, y1: top, y2: height - 22, stroke: t === 0 ? 'var(--axis)' : 'var(--grid)', 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svgEl);
        s('text', { x: px, y: height - 8, 'text-anchor': 'middle' }, svgEl, col.fmt.axis(t));
      }
    });
    let y = top;
    for (const l of lines) {
      if (l.group !== undefined) {
        s('text', { x: 0, y: y + 16, class: 'ink', 'font-weight': 600 }, svgEl, l.group ? `${tower(l.group).numeral}. ${tower(l.group).name}` : 'Other');
        y += groupH;
        continue;
      }
      const m = l.m;
      s('text', { x: 8, y: y + rowH / 2 + 4, class: 'ink' }, svgEl, m.name);
      if (m.job) s('text', { x: 108, y: y + rowH / 2 + 4 }, svgEl, m.job.replace(/:.*/, ''));
      o.cols.forEach((col, k) => {
        const x = scales[k];
        o.series.forEach((sr, si) => {
          const v = o.value(sr, m.id, col.key);
          if (!v || !fin(v.med)) return;
          const by = y + 5 + si * (barH + 2);
          const a = x.f(0), b = x.f(v.med);
          const g = s('g', {}, svgEl);
          const bar = s('path', { d: hBarPath(a, b, by, barH), fill: sr.color }, g);
          if (fin(v.min) && fin(v.max) && v.max > v.min) {
            const cy = by + barH / 2;
            s('line', { x1: x.f(v.min), x2: x.f(v.max), y1: cy, y2: cy, stroke: 'var(--spread)', 'stroke-width': 1 }, g);
          }
          const x0 = nameW + k * (colW + gap);
          const hit = s('rect', { class: 'hit', x: x0, width: colW, y: by - 1, height: barH + 2, tabindex: 0, 'aria-label': `${m.name}, ${col.title}: ${col.fmt.value(v.med)}` }, g);
          hover(hit, {
            title: `${m.name}${m.job ? ` (${m.job})` : ''} · ${col.title}`,
            rows: [{ value: col.fmt.value(v.med), label: sr.label, color: sr.color }],
            extra: [spreadText(v, col.fmt), col.key === 'worth' && m.worthTower ? `Rooms lost in ${tower(m.worthTower).name} without it` : null],
          }, () => bar.classList.add('lift'), () => bar.classList.remove('lift'));
        });
      });
      y += rowH;
    }
  }
  /** A horizontal bar from a to b, round at the data end, square at the baseline. */
  function hBarPath(a, b, y, hgt) {
    const r = Math.min(4, hgt / 2, Math.abs(b - a));
    if (b >= a) return `M${a},${y}H${b - r}Q${b},${y} ${b},${y + r}V${y + hgt - r}Q${b},${y + hgt} ${b - r},${y + hgt}H${a}Z`;
    return `M${a},${y}H${b + r}Q${b},${y} ${b},${y + r}V${y + hgt - r}Q${b},${y + hgt} ${b + r},${y + hgt}H${a}Z`;
  }

  /* Where to spend time ------------------------------------------------- */

  const SPLIT_WORDS = { bot: "the bot's split", even: 'even (a quarter each)' };
  const FRACTION = { 1: 'all', 0.75: '¾', 0.5: '½', 0.25: '¼' };
  /** "power3+health" reads as "¾ power, ¼ health". */
  function splitName(id) {
    if (SPLIT_WORDS[id]) return SPLIT_WORDS[id];
    const parts = id.split('+').map((p) => {
      const m = /^([a-z]+)(\d*)$/.exec(p);
      return m ? [m[1], m[2] ? +m[2] : 1] : [p, 1];
    });
    const sum = parts.reduce((a, [, w]) => a + w, 0);
    return parts.map(([n, w]) => `${FRACTION[w / sum] || `${Math.round((w / sum) * 100)}%`} ${n}`).join(', ');
  }

  function farmMeasures(series, classes) {
    const out = [{ id: 'xp', label: 'Experience per minute', fmt: FMT.perMinute }, { id: 'gold', label: 'Gold per minute', fmt: FMT.perMinute }];
    const seen = new Set();
    for (const sr of series) for (const c of classes) {
      const f = figOf(sr, c);
      for (const cp of (f && f.farms) || []) for (const m of cp.materials) if (!seen.has(m.id)) {
        seen.add(m.id);
        out.push({ id: m.id, label: `${m.name} per minute${m.tower ? ` (from ${tower(m.tower).short})` : ''}`, fmt: FMT.perMinute });
      }
    }
    return out;
  }
  const tripValue = (trip, measure) => (trip ? (measure === 'xp' || measure === 'gold' ? trip[measure] : (trip.mats || {})[measure] || null) : null);

  function farms(parent) {
    head(parent, 'Where to spend time', 'Right after each tower\'s first clear, the simulation spends a while in every open tower and measures what each brings per game minute: experience, gold and each material. If one tower were best for everything, where to spend time would be no choice; good is when different goals point to different towers.');
    const classes = shownClasses();
    const series = seriesList((sr) => classes.some((c) => figOf(sr, c) && figOf(sr, c).farms));
    if (!series.length) return;
    const measures = farmMeasures(series, classes);
    if (!measures.find((m) => m.id === state.measure)) state.measure = 'xp';
    const measure = measures.find((m) => m.id === state.measure);
    const bar = h('div', { class: 'filters', style: 'position:static;border:0;padding:0 0 16px' }, parent);
    const lab = h('label', {}, bar, 'Measure');
    const sel = h('select', { 'aria-label': 'Measure' }, lab);
    for (const m of measures) h('option', { value: m.id, selected: m.id === state.measure ? '' : null }, sel, m.label);
    sel.addEventListener('change', () => {
      state.measure = sel.value;
      render();
    });

    for (const c of classes) {
      const mine = series.filter((sr) => figOf(sr, c) && figOf(sr, c).farms);
      if (!mine.length) continue;
      const lead = figOf(mine[0], c).farms;
      const who = classes.length > 1 ? `: ${className(c)}` : '';
      const defs = lead.map((cp) => ({ title: `After clearing ${tower(cp.after).short}`, after: cp.after, value: (sr, cat) => {
        const f = figOf(sr, c);
        const x = f && f.farms && f.farms.find((y) => y.after === cp.after);
        return x ? tripValue(x.trips.find((t) => t.tower === cat.id && t.split === 'bot'), measure.id) : null;
      } }));
      card(parent, {
        title: `${measure.label} in every open tower${who}`,
        what: `One panel per checkpoint (just after that tower's first clear), one column per tower open then, with the bot's own stat split. "best" marks the tower that brings the most. Each panel has its own scale. ${towersOf().map((t) => `${t.numeral} = ${t.short}`).join(', ')}.`,
        legend: [...seriesLegend(mine, 'rect'), { label: 'lowest to highest seed', kind: 'spread' }],
        draw: (body) => {
          const wrap = h('div', { class: 'panels' }, body);
          const ps = defs.map((d) => {
            const p = h('div', { class: 'panel', style: 'min-width:170px' }, wrap);
            h('h4', {}, p, d.title);
            return p;
          });
          const widths = ps.map((p) => p.clientWidth);
          for (const [i, d] of defs.entries()) {
            const cp = lead.find((x) => x.after === d.after);
            const cats = cp.trips.filter((t) => t.split === 'bot').map((t) => ({ id: t.tower, label: tower(t.tower).numeral, full: `${tower(t.tower).numeral}. ${tower(t.tower).name}` }));
            const p = ps[i];
            const domain = domainOf([d], mine, cats, true);
            columnChart(p, Math.max(170, widths[i]), {
              cats, series: mine, value: d.value, fmt: measure.fmt, domain: domain || [0, 1], title: d.title, height: 200,
              unit: '', mark: (cat) => cp.best[measure.id] === cat.id,
            });
          }
        },
        table: () => ({
          head: ['After clearing', 'Tower', ...mine.map((sr) => sr.label)],
          rows: defs.flatMap((d) => lead.find((x) => x.after === d.after).trips.filter((t) => t.split === 'bot').map((t) => [{ text: tower(d.after).short, num: false }, { text: tower(t.tower).name, num: false }, ...mine.map((sr) => statCell(d.value(sr, { id: t.tower }), measure.fmt))])),
        }),
      });

      // the best tower for each goal, after each clear
      card(parent, {
        title: `The best tower for each goal${who}`,
        what: 'After each clear, the tower that brings the most experience, gold and each material per minute (the bot\'s split, medians). Good: the answers differ by goal.',
        draw: (body) => {
          for (const sr of mine) {
            if (mine.length > 1) h('h4', {}, body, sr.label);
            const f = figOf(sr, c);
            table(body, {
              head: ['After clearing', 'Most experience', 'Most gold', 'Most of each material'],
              num: false,
              rows: f.farms.map((cp) => {
                // a material comes from its own tower first; only the exceptions are news
                const away = cp.materials.filter((m) => cp.best[m.id] && m.tower && cp.best[m.id] !== m.tower).map((m) => `${m.name} from ${tower(cp.best[m.id]).short}`);
                const mats = away.length ? `each from its own tower, except ${away.join(', ')}` : 'each from its own tower';
                return [tower(cp.after).name, cp.best.xp ? tower(cp.best.xp).short : '–', cp.best.gold ? tower(cp.best.gold).short : '–', mats || '–'];
              }),
            });
          }
        },
      });

      // stat splits, when the run tried them
      const withSplits = mine.filter((sr) => figOf(sr, c).farms.some((cp) => cp.splits.length > 1));
      if (withSplits.length) splitCards(parent, c, withSplits, who);
    }
  }

  function splitCards(parent, c, mine, who) {
    const m = state.measure === 'gold' ? 'gold' : 'xp';
    const label = m === 'gold' ? 'gold' : 'experience';
    for (const sr of mine) {
      const f = figOf(sr, c);
      card(parent, {
        title: `${m === 'gold' ? 'Gold' : 'Experience'} per minute by tower and stat split${who}${mine.length > 1 ? `, ${sr.run.name}` : ''}`,
        what: `Each cell is a short stay in that tower with every stat point spread that way (darker brings more ${label}). The outlined cell is the best choice at that checkpoint; "push" marks staying on the newest tower with the bot's own split. Switch the measure above to Gold per minute to see gold.`,
        draw: (body) => {
          for (const cp of f.farms.filter((x) => x.splits.length > 1)) {
            const p = h('div', { class: 'panel full' }, body);
            h('h4', {}, p, `After clearing ${tower(cp.after).short}`);
            heatmap(p, Math.max(600, p.clientWidth), cp, m);
          }
        },
        table: () => ({
          head: ['After clearing', 'Tower', ...f.farms.find((x) => x.splits.length > 1).splits.map(splitName)],
          rows: f.farms.filter((x) => x.splits.length > 1).flatMap((cp) => [...new Set(cp.trips.map((t) => t.tower))].map((t) => [{ text: tower(cp.after).short, num: false }, { text: tower(t).name, num: false }, ...cp.splits.map((sp) => {
            const trip = cp.trips.find((x) => x.tower === t && x.split === sp);
            return trip && trip[m] ? FMT.perMinute.value(trip[m].med) : '–';
          })])),
        }),
      });
    }
    const cps = towersOf().filter((t) => mine.some((sr) => figOf(sr, c).farms.some((cp) => cp.after === t.id && cp.splitBest))).map((t) => ({ id: t.id, label: t.short, tiny: t.numeral, full: `After clearing ${t.name}` }));
    const value = (sr, cat) => {
      const cp = figOf(sr, c).farms.find((x) => x.after === cat.id);
      const b = cp && cp.splitBest && cp.splitBest[m];
      return b && fin(b.gain) ? { med: b.gain } : null;
    };
    card(parent, {
      title: `How much more the best choice brings than pushing on${who}`,
      what: `At each checkpoint: the best (tower, split) pair's ${label} per minute against staying on the newest tower with the bot's split. Near 0% means pushing on is already as good as it gets; a big gap means where and how you farm matters.`,
      legend: seriesLegend(mine, 'rect'),
      draw: (body) => {
        const defs = [{ value }];
        panels(body, defs, (p, w, d) => columnChart(p, w, {
          cats: cps, series: mine, value: d.value, fmt: FMT.gain, domain: domainOf(defs, mine, cps, false) || [0, 1], height: 200,
          extra: (sr, cat) => {
            const cp = figOf(sr, c).farms.find((x) => x.after === cat.id);
            const b = cp.splitBest[m];
            return [`Best: ${tower(b.top.tower).short} with ${splitName(b.top.split)}, ${FMT.perMinute.value(b.top.value)}`, b.push ? `Pushing on: ${tower(b.push.tower).short} with the bot's split, ${FMT.perMinute.value(b.push.value)}` : null];
          },
        }));
      },
      table: () => ({
        head: ['After clearing', ...mine.flatMap((sr) => [`Best choice${mine.length > 1 ? `, ${sr.short}` : ''}`, 'Pushing on', 'Gain'])],
        rows: cps.map((cat) => [{ text: tower(cat.id).name, num: false }, ...mine.flatMap((sr) => {
          const cp = figOf(sr, c).farms.find((x) => x.after === cat.id);
          const b = cp && cp.splitBest && cp.splitBest[m];
          if (!b) return ['–', '–', '–'];
          return [{ text: `${tower(b.top.tower).short}, ${splitName(b.top.split)}: ${FMT.perMinute.value(b.top.value)}`, num: false }, b.push ? FMT.perMinute.value(b.push.value) : '–', fin(b.gain) ? FMT.gain.value(b.gain) : '–'];
        })]),
      }),
    });
  }

  /** Towers down, splits across, one blue ramp for the amount; the best cell outlined. */
  function heatmap(parent, width, cp, m) {
    const towersHere = [...new Set(cp.trips.map((t) => t.tower))];
    const nameW = 110, headH = 34, cellH = 30;
    const cellW = (width - nameW) / cp.splits.length;
    const height = headH + towersHere.length * cellH + 4;
    const svgEl = s('svg', { width, height, role: 'img', 'aria-label': 'stat splits' }, parent);
    const vals = cp.trips.map((t) => t[m] && t[m].med).filter(fin);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    const RAMP = dark ? ['#0e3d7e', '#0f4a96', '#1757ac', '#1b64be', '#2370cd', '#257de0', '#338ced', '#519ced', '#6aabf1', '#84b9f3'] : ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96'];
    const step = (v) => Math.max(0, Math.min(RAMP.length - 1, Math.round(((v - lo) / (hi - lo || 1)) * (RAMP.length - 1))));
    const best = cp.splitBest && cp.splitBest[m] && cp.splitBest[m].top;
    cp.splits.forEach((sp, j) => {
      const words = splitName(sp);
      const cx = nameW + cellW * (j + 0.5);
      const lines = words.length > 14 && words.includes(', ') ? words.split(', ') : [words];
      lines.slice(0, 2).forEach((ln, k) => s('text', { x: cx, y: headH - 8 - (lines.length - 1 - k) * 12, 'text-anchor': 'middle' }, svgEl, ln));
    });
    towersHere.forEach((t, i) => {
      const y = headH + i * cellH;
      s('text', { x: 0, y: y + cellH / 2 + 4, class: 'ink' }, svgEl, tower(t).short);
      cp.splits.forEach((sp, j) => {
        const trip = cp.trips.find((x) => x.tower === t && x.split === sp);
        const v = trip && trip[m] ? trip[m].med : null;
        const x = nameW + j * cellW;
        const words = splitName(sp);
        if (!fin(v)) return;
        const k = step(v);
        const cell = s('rect', { x: x + 1, y: y + 1, width: cellW - 2, height: cellH - 2, rx: 4, fill: RAMP[k] }, svgEl);
        const isBest = best && best.tower === t && best.split === sp;
        if (isBest) s('rect', { x: x + 1, y: y + 1, width: cellW - 2, height: cellH - 2, rx: 4, fill: 'none', stroke: 'var(--focus)', 'stroke-width': 2 }, svgEl);
        const light = dark ? k >= 7 : k < 6;
        const ink = light ? '#0b0b0b' : '#ffffff';
        const push = t === cp.newest && sp === 'bot';
        if (cellW > 46) s('text', { x: x + cellW / 2, y: y + cellH / 2 + 4, 'text-anchor': 'middle', style: `fill:${ink}`, 'font-weight': isBest ? 700 : 400 }, svgEl, `${FMT.count.value(v)}${push ? ' push' : ''}`);
        const hit = s('rect', { class: 'hit', x, y, width: cellW, height: cellH, tabindex: 0, 'aria-label': `${tower(t).name}, ${words}: ${FMT.perMinute.value(v)}` }, svgEl);
        hover(hit, {
          title: `After clearing ${tower(cp.after).short} · ${tower(t).name}`,
          rows: [{ value: FMT.perMinute.value(v), label: words }],
          extra: [spreadText(trip[m], FMT.perMinute), isBest ? 'The best choice at this checkpoint' : null, push ? 'Pushing on: the newest tower with the bot\'s split' : null],
        }, () => cell.classList.add('lift-cell'), () => cell.classList.remove('lift-cell'));
      });
    });
  }

  /* Parity ------------------------------------------------------------ */

  function parity(parent) {
    head(parent, 'Class parity', 'The two classes side by side: how long each takes per tower, and how many times longer the slower one takes. This section always shows every class, whatever the class switch says. ' + SPREAD_LINE);
    const classes = allClassIds();
    const series = seriesList((sr) => classes.filter((c) => figOf(sr, c)).length > 1);
    if (!series.length) return;
    const R = metaOf().rules;
    const classSeries = classes.map((c) => ({ key: c, label: className(c), short: className(c), color: `var(--c-${c}, var(--text-secondary))` }));
    const cats = towerCats(series, classes);
    const defs = series.map((sr) => ({ title: sr.label, value: (cs, cat) => { const f = towerFig(sr, cs.key, cat.id); return f && f.hours; } }));
    card(parent, {
      title: 'Hours to clear each tower, class by class',
      what: 'Each panel is one game; the columns are the classes. Good: the columns of a tower stand at about the same height.',
      legend: [...classSeries.map((cs) => ({ label: cs.label, color: cs.color })), { label: 'lowest to highest seed', kind: 'spread' }],
      draw: (body) => {
        const domain = domainOf(defs, classSeries, cats, true);
        panels(body, defs, (p, w, d) => columnChart(p, w, { cats, series: classSeries, value: d.value, fmt: FMT.hours, domain, title: d.title }));
      },
      table: () => ({
        head: ['Game', 'Tower', ...classSeries.map((cs) => cs.label)],
        rows: defs.flatMap((d) => cats.map((cat) => [{ text: d.title, num: false }, { text: cat.full, num: false }, ...classSeries.map((cs) => statCell(d.value(cs, cat), FMT.hours))])),
      }),
    });
    const ratio = (sr, cat) => {
      const meds = classes.map((c) => towerFig(sr, c, cat.id)).filter((f) => f && f.hours).map((f) => f.hours.med);
      return meds.length > 1 ? { med: Math.max(...meds) / Math.min(...meds) } : null;
    };
    const rdefs = [{ value: ratio }];
    card(parent, {
      title: 'How many times longer the slower class takes',
      what: `The slower class's median hours divided by the faster's, per tower. Good: close to 1x${R ? `; the rules flag ${R.parityWarn}x as worth a look and fail at ${R.parityFail}x` : ''}.`,
      legend: seriesLegend(series, 'line'),
      draw: (body) => panels(body, rdefs, (p, w, d) => lineChart(p, w, {
        cats, series, value: d.value, fmt: FMT.ratio, domain: domainOf(rdefs, series, cats, false) || [1, 1.5], zero: false, unit: 'times',
        refs: R ? [{ value: R.parityWarn, label: `worth a look (${R.parityWarn}x)` }, { value: R.parityFail, label: `fails (${R.parityFail}x)` }] : null,
        extra: (cat) => series.map((sr) => {
          const fs = classes.map((c) => [c, towerFig(sr, c, cat.id)]).filter(([, f]) => f && f.hours);
          if (fs.length < 2) return null;
          const slow = fs.reduce((a, b) => (b[1].hours.med > a[1].hours.med ? b : a));
          return `${sr.short}: the ${className(slow[0])} is slower`;
        }),
      })),
      table: () => ({ head: ['Tower', ...series.map((sr) => sr.label)], rows: cats.map((cat) => [{ text: cat.full, num: false }, ...series.map((sr) => { const v = ratio(sr, cat); return v ? FMT.ratio.value(v.med) : '–'; })]) }),
    });
  }

  /* Rules --------------------------------------------------------------- */

  function rules(parent) {
    head(parent, 'Balance rules', 'The progression rules (RULES in src/game/progression.ts) checked against these climbs, and the full balance report\'s findings when the run includes it (npm run balance). Each check says pass, worth a look, or fails, with the measured value under it.');
    const series = seriesList((sr) => sr.run.games[sr.game].rules);
    if (series.length) {
      const wrap = h('div', { class: 'tiles' }, parent);
      for (const sr of series) {
        const rows = sr.run.games[sr.game].rules;
        const cells = rows.flatMap((r) => r.cells);
        const t = h('div', { class: 'tile' }, wrap);
        h('div', { class: 'label' }, t, `Rule checks: ${sr.label}`);
        const row = h('div', { class: 'row' }, t);
        h('span', { class: 'value' }, row, String(cells.filter((c) => c.status === 'fail').length));
        h('span', { class: 'who' }, row, 'fail');
        const r2 = h('div', { class: 'row small' }, t);
        h('span', { class: 'value' }, r2, String(cells.filter((c) => c.status === 'warn').length));
        h('span', { class: 'who' }, r2, `worth a look, ${cells.filter((c) => c.status === 'pass').length} pass`);
        const use = sr.run.games[sr.game].goldUse;
        const R = sr.run.meta.rules;
        if (fin(use) && R && fin(R.goldUse)) {
          const g = h('div', { class: 'row small' }, t);
          statusBadge(g, use >= R.goldUse ? 'pass' : 'fail', `${Math.round(use * 100)}% of all gold spent (at least ${Math.round(R.goldUse * 100)}%)`);
        }
      }
      for (const sr of series) {
        const rows = sr.run.games[sr.game].rules;
        card(parent, {
          title: `Rule checks on these climbs: ${sr.label}`,
          what: 'One column per tower. Hours, parity and luck use both classes, so the class switch does not change this table.',
          draw: (body) => {
            const wrapT = h('div', { class: 'tablewrap' }, body);
            const tb = h('table', { class: 'rules' }, wrapT);
            const tr = h('tr', {}, h('thead', {}, tb));
            h('th', {}, tr, 'Rule');
            for (const r of rows) h('th', {}, tr, tower(r.tower).short);
            const tbody = h('tbody', {}, tb);
            rows[0].cells.forEach((cell0, i) => {
              const row = h('tr', {}, tbody);
              h('td', {}, row, cell0.rule);
              for (const r of rows) {
                const c = r.cells[i];
                const td = h('td', {}, row);
                if (c) statusBadge(td, c.status, null, c.value);
              }
            });
          },
        });
      }
    }
    for (const run of [mainRun(), vsRun()]) {
      if (!run || !run.balance) continue;
      const cls = state.cls;
      const findings = run.balance.findings.filter((f) => cls === 'both' || !f.classId || f.classId === cls);
      const order = { fail: 0, warn: 1, info: 2 };
      findings.sort((a, b) => order[a.level] - order[b.level]);
      const counts = { fail: 0, warn: 0, info: 0 };
      for (const f of findings) counts[f.level]++;
      card(parent, {
        title: `Balance report findings${vsRun() ? `: ${run.name}` : ''}`,
        what: `${counts.fail} fail, ${counts.warn} worth a look, ${counts.info} notes${cls !== 'both' ? ` (for the ${className(cls)} and both classes)` : ''}. A fail breaks a rule outright; "worth a look" is close to a line.`,
        draw: (body) => table(body, {
          head: ['Result', 'About', 'Class', 'Tower', 'What it says'],
          num: false,
          rows: findings.map((f) => [{ status: f.level, text: STATUS[f.level][1], num: false }, f.topic, f.classId ? className(f.classId) : 'all', f.towerId ? tower(f.towerId).short : '–', f.text]),
        }),
      });
    }
  }

  const SECTIONS = [
    { id: 'overview', title: 'Overview', has: () => anyTower((f) => f.hours), draw: overview },
    { id: 'levels', title: 'Levels', has: () => anyTower((f) => f.level), draw: levels },
    { id: 'gear', title: 'Gear', has: () => anyTower((f) => f.gearPerSession), draw: gear },
    { id: 'gold', title: 'Gold', has: () => anyTower((f) => f.goldEarned), draw: gold },
    { id: 'materials', title: 'Materials', has: () => anyFig((f) => f.materials), draw: materials },
    { id: 'farms', title: 'Where to spend time', has: () => anyFig((f) => f.farms), draw: farms },
    { id: 'parity', title: 'Class parity', has: () => allClassIds().length > 1 && anyTower((f) => f.hours), draw: parity },
    { id: 'rules', title: 'Balance rules', has: () => seriesList().some((sr) => sr.run.games[sr.game].rules) || !!(mainRun().balance || (vsRun() && vsRun().balance)), draw: rules },
  ];

  /* ---------------------------------------------------------------- */
  /* Page                                                             */
  /* ---------------------------------------------------------------- */

  function controls() {
    const seg = $('classes');
    seg.replaceChildren();
    for (const id of [...allClassIds(), 'both']) {
      const b = h('button', { type: 'button', 'aria-pressed': String(state.cls === id) }, seg, id === 'both' ? 'Both' : className(id));
      b.addEventListener('click', () => {
        state.cls = id;
        render();
      });
    }
    const label = (r) => `${r.name}${r.made ? ` (${r.made.slice(0, 10)})` : ''}`;
    const run = $('run');
    run.replaceChildren();
    for (const r of runs) h('option', { value: r.id, selected: r.id === state.run ? '' : null }, run, label(r));
    const vs = $('vs');
    vs.replaceChildren();
    h('option', { value: '' }, vs, 'nothing');
    for (const r of runs) if (r.id !== state.run) h('option', { value: r.id, selected: r.id === state.vs ? '' : null }, vs, label(r));
    vs.disabled = runs.length < 2;
  }

  function runInfo() {
    const el = $('runinfo');
    el.replaceChildren();
    for (const [what, r] of [['Run', mainRun()], ['Compared with', vsRun()]]) {
      if (!r) continue;
      const d = h('div', {}, el);
      h('span', {}, d, `${what}: `);
      h('b', {}, d, r.name);
      const bits = [];
      if (r.made) bits.push(`made ${new Date(r.made).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`);
      if (r.commit) bits.push(`code ${r.commit}`);
      for (const src of r.sources) bits.push(`${src.kind === 'rework' ? 'rework sim' : 'balance report'}${src.args.length ? ` ${src.args.join(' ')}` : ''}`);
      const g = Object.values(r.games)[0];
      const c0 = g && Object.values(g.classes)[0];
      if (c0 && c0.seeds) bits.push(`${c0.seeds} seeds per class`);
      h('span', {}, d, ` · ${bits.join(' · ')}`);
      if (r.note) h('div', {}, el, r.note);
    }
  }

  function render() {
    tip.style.display = 'none';
    const content = $('content');
    content.replaceChildren();
    if (!runs.length) {
      h('p', { class: 'empty' }, content, 'No runs saved yet. Play one with "npm run metrics:run -- <name>" (or import a sim\'s JSON), then "npm run metrics".');
      return;
    }
    if (state.cls !== 'both' && !allClassIds().includes(state.cls)) state.cls = 'both';
    const shown = SECTIONS.filter((x) => x.has());
    if (!shown.find((x) => x.id === state.section)) state.section = shown.length ? shown[0].id : 'overview';
    writeHash();
    controls();
    runInfo();
    const nav = $('nav');
    nav.replaceChildren();
    for (const sec of shown) {
      const a = h('a', { href: '#', 'aria-current': sec.id === state.section ? 'page' : null }, nav, sec.title);
      a.addEventListener('click', (e) => {
        e.preventDefault();
        state.section = sec.id;
        render();
        window.scrollTo(0, 0);
      });
    }
    const sec = shown.find((x) => x.id === state.section);
    if (sec) sec.draw(content);
  }

  function theme() {
    const btn = $('theme');
    const order = ['', 'light', 'dark'];
    const names = { '': 'follow system', light: 'light', dark: 'dark' };
    let cur = '';
    try {
      cur = localStorage.getItem('tower-metrics-theme') || '';
    } catch {
      cur = '';
    }
    const apply = () => {
      if (cur) document.documentElement.dataset.theme = cur;
      else delete document.documentElement.dataset.theme;
      btn.textContent = `Theme: ${names[cur]}`;
    };
    apply();
    btn.addEventListener('click', () => {
      cur = order[(order.indexOf(cur) + 1) % order.length];
      try {
        localStorage.setItem('tower-metrics-theme', cur);
      } catch {
        /* file:// may refuse storage */
      }
      apply();
      render();
    });
  }

  if (DATA) $('built').textContent = `Built ${new Date(DATA.built).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`;
  theme();
  readHash();
  $('run').addEventListener('change', (e) => {
    state.run = e.target.value;
    if (state.vs === state.run) state.vs = '';
    render();
  });
  $('vs').addEventListener('change', (e) => {
    state.vs = e.target.value;
    render();
  });
  window.addEventListener('hashchange', () => {
    readHash();
    render();
  });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 150);
  });
  if (!DATA) {
    $('content').textContent = 'data.js is missing: run "npm run metrics" to build it.';
    return;
  }
  render();
})();
