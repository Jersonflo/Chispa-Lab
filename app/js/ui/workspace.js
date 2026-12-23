/* Chispa Lab · Mesa de trabajo: dibuja la placa, la protoboard, los
 * componentes y los cables; permite moverlos, girarlos y conectarlos. */
(function () {
  'use strict';
  const C = window.Chispa;
  const NS = 'http://www.w3.org/2000/svg';

  /* Degradados y filtros compartidos por todos los dibujos. */
  C.svgDefs = function () {
    const lin = (id, stops, dir) => `<linearGradient id="${id}" ${dir || 'x1="0" y1="0" x2="0" y2="1"'}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
    const rad = (id, stops, at) => `<radialGradient id="${id}" ${at || ''}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</radialGradient>`;
    const LEFT = 'x1="0" y1="0" x2="1" y2="0"', DIAG = 'x1="0" y1="0" x2="1" y2="1"', LIT = 'cx="36%" cy="28%" r="78%"';
    return `
      <filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2"/></filter>
      <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="drop" x="-10%" y="-10%" width="125%" height="135%"><feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="#1b262c" flood-opacity=".22"/><feDropShadow dx="0" dy="9" stdDeviation="9" flood-color="#1b262c" flood-opacity=".2"/></filter>
      <filter id="drop-sm" x="-30%" y="-30%" width="160%" height="175%"><feDropShadow dx="1" dy="2.5" stdDeviation="1.8" flood-color="#10181c" flood-opacity=".38"/></filter>
      <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="#e3e7e8"/><path d="M20 0V100M40 0V100M60 0V100M80 0V100M0 20H100M0 40H100M0 60H100M0 80H100" stroke="#dbe0e1" stroke-width=".7"/><path d="M0 0H100M0 0V100" stroke="#d1d7d9" stroke-width="1.4"/></pattern>` +
      lin('res-body', [[0, '#cdb386'], [0.22, '#f4e4c1'], [0.5, '#e0c796'], [1, '#a98a55']]) +
      lin('res-hot', [[0, '#d98a5c'], [0.25, '#f7c2a0'], [1, '#b2532b']]) +
      lin('cyl-shade', [[0, '#000', 0.12], [0.18, '#fff', 0.55], [0.36, '#fff', 0], [0.68, '#000', 0], [1, '#000', 0.4]]) +
      lin('steel', [[0, '#fbfcfc'], [0.3, '#cfd5d9'], [0.55, '#a5adb3'], [0.8, '#c9cfd3'], [1, '#8b949a']]) +
      lin('steel-h', [[0, '#8f989e'], [0.18, '#e9edef'], [0.45, '#bcc4c9'], [0.8, '#dde2e4'], [1, '#8a9399']], LEFT) +
      lin('metal', [[0, '#eef1f3'], [0.5, '#aeb5bd'], [1, '#d4d9dd']]) +
      rad('steel-top', [[0, '#ffffff'], [0.55, '#ccd2d6'], [1, '#8d969c']], LIT) +
      lin('gold', [[0, '#ffe9a8'], [0.5, '#d9a93f'], [1, '#a87817']]) +
      lin('plastic', [[0, '#4b5157'], [0.12, '#30353a'], [0.85, '#1d2125'], [1, '#0f1214']]) +
      rad('plastic-round', [[0, '#565d64'], [0.45, '#2b3035'], [1, '#101316']], LIT) +
      lin('jack', [[0, '#17191c'], [0.2, '#4a5056'], [0.45, '#24282c'], [1, '#0b0d0e']]) +
      lin('chip', [[0, '#43494f'], [0.08, '#2b3034'], [1, '#17191c']]) +
      rad('btn-cap', [[0, '#ff9a86'], [0.45, '#dd3f2c'], [1, '#8d1c10']], LIT) +
      lin('servo-body', [[0, '#5d9be8'], [0.1, '#2f74cf'], [0.85, '#1d569f'], [1, '#123c74']]) +
      lin('board', [[0, '#11809a'], [0.55, '#0b6479'], [1, '#07495a']], DIAG) +
      lin('bb-base', [[0, '#ffffff'], [1, '#f3f5f5']]) +
      lin('bb-gap', [[0, '#b9c1c4'], [0.35, '#d9dee0'], [1, '#eef1f1']]) +
      lin('hole', [[0, '#14181b'], [1, '#4b545a']]) +
      rad('ldr-face', [[0, '#fdf1d6'], [0.7, '#ecd4a0'], [1, '#c9a566']], LIT) +
      lin('glass', [[0, '#fff', 0.5], [0.5, '#fff', 0], [1, '#fff', 0.1]], DIAG) +
      (C.ledDefs ? C.ledDefs() : '');
  };

  const W = (C.workspace = {
    svg: null,
    layers: {},
    selected: null, // {kind:'comp'|'wire', id}
    wireStart: null,
    wireColor: '#f2b705',
    drag: null,
    bodyMarkup: {},
    pointEls: new Map(),
    hl: [],

    init(svg, hooks) {
      this.svg = svg;
      this.hooks = hooks;
      svg.innerHTML = `<defs>${C.svgDefs()}</defs>
        <rect x="-3000" y="-3000" width="8000" height="8000" fill="url(#grid)" class="bg"/>`;
      for (const name of ['boards', 'ghost', 'parts', 'wires', 'flow', 'ghostwire', 'preview', 'marks']) {
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'layer-' + name);
        svg.appendChild(g);
        this.layers[name] = g;
      }
      svg.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
      svg.addEventListener('pointerdown', (e) => this.onDown(e));
      window.addEventListener('pointermove', (e) => this.onMove(e));
      window.addEventListener('pointerup', (e) => this.onUp(e));
      svg.addEventListener('pointerover', (e) => this.onOver(e));
      svg.addEventListener('pointerout', (e) => this.onOut(e));
      window.addEventListener('keydown', (e) => this.onKey(e));
    },

    /* ---------- Dibujo ---------- */

    renderAll() {
      this.layers.boards.innerHTML = '';
      this.layers.parts.innerHTML = '';
      this.bodyMarkup = {};
      this.pointEls = new Map();
      for (const comp of C.state.components) {
        const def = C.defs[comp.type];
        if (!def) continue;
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('class', 'comp' + (def.fixed ? ' fixed' : '') + (this.isSel('comp', comp.id) ? ' selected' : ''));
        g.dataset.comp = comp.id;
        g.setAttribute('transform', this.transformOf(comp));
        const markup = def.render(comp, C.sim.live[comp.id] || {});
        this.bodyMarkup[comp.id] = markup;
        let hit = '';
        if (!def.fixed && def.bounds) {
          const b = def.bounds;
          hit = `<rect class="hit" x="${b.x - 4}" y="${b.y - 4}" width="${b.w + 8}" height="${b.h + 8}" rx="6"/>`;
        }
        g.innerHTML = hit + `<g class="body">${markup}</g><g class="pins"></g>`;
        const pinsG = g.querySelector('.pins');
        const shape = def.pinShape || 'leg';
        let pm = '';
        for (const pin of C.geom.pinsOf(comp)) {
          const pid = comp.id + ':' + pin.id;
          if (shape === 'hole') pm += `<rect class="pt hole" data-point="${pid}" x="${pin.x - 4}" y="${pin.y - 4}" width="8" height="8" rx="1.5"/>`;
          else if (shape === 'header') pm += `<rect class="pt header" data-point="${pid}" x="${pin.x - 6}" y="${pin.y - 6}" width="12" height="12" rx="2"/>`;
          else pm += `<circle class="pt legend" data-point="${pid}" cx="${pin.x}" cy="${pin.y}" r="4.5"/>`;
        }
        pinsG.innerHTML = pm;
        pinsG.querySelectorAll('[data-point]').forEach((el) => this.pointEls.set(el.dataset.point, el));
        (def.fixed ? this.layers.boards : this.layers.parts).appendChild(g);
      }
      this.renderWires();
      this.refreshOccupied();
      this.applyHints();
      C.diagnose.render();
      C.builder.render();
    },

    transformOf(comp) { return `translate(${comp.x},${comp.y}) rotate(${comp.rot || 0})`; },

    renderLive() {
      for (const comp of C.state.components) {
        const def = C.defs[comp.type];
        if (!def || !def.dynamic) continue;
        const markup = def.render(comp, C.sim.live[comp.id] || {});
        if (markup === this.bodyMarkup[comp.id]) continue;
        this.bodyMarkup[comp.id] = markup;
        const g = this.svg.querySelector(`[data-comp="${comp.id}"] > .body`);
        if (g) g.innerHTML = markup;
      }
    },

    pointPos(pointId) {
      const [cid, pin] = pointId.split(':');
      const comp = C.state.components.find((c) => c.id === cid);
      if (!comp) return null;
      const p = C.geom.pinsOf(comp).find((x) => x.id === pin);
      return p ? C.geom.pinAbs(comp, p) : null;
    },

    wirePath(a, b) {
      const lane = this.lane(a, b);
      if (lane) return lane.d;
      if (this.upright(a, b)) {
        const k = (b.y - a.y) * 0.45;
        return `M${a.x} ${a.y} C${a.x} ${a.y + k} ${b.x} ${b.y - k} ${b.x} ${b.y}`;
      }
      const c = this.wireBend(a, b);
      return `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`;
    },

    // Cables que suben de la placa a la protoboard: salen y llegan derechos.
    upright(a, b) { return Math.abs(a.y - b.y) > 60 && Math.abs(a.y - b.y) > Math.abs(a.x - b.x) * 0.25; },

    /* Los pines de abajo de la placa (5V, GND, A0…) dan la vuelta por la derecha
     * para no taparla. Cada pin tiene su carril y así no se cruzan. */
    lane(a, b) {
      const uno = C.state.components.find((c) => c.type === 'uno');
      const bb = C.state.components.find((c) => c.type === 'breadboard');
      if (!uno || !bb || bb.y + 368 > uno.y) return null;
      const low = (p) => Math.abs(p.y - uno.y - 232) < 1 && p.x > uno.x + 100 && p.x < uno.x + 380;
      const s = low(a) && b.y < uno.y ? a : low(b) && a.y < uno.y ? b : null;
      if (!s) return null;
      const t = s === a ? b : a;
      const k = (uno.x + 370 - s.x) / 20;
      const Y = s.y + 34 + k * 5, X = uno.x + 416 + k * 6, top = uno.y - 4;
      const mid = { x: X, y: uno.y + 110 };
      const d = s === a
        ? `M${s.x} ${s.y} V${Y - 9} Q${s.x} ${Y} ${s.x + 9} ${Y} H${X - 9} Q${X} ${Y} ${X} ${Y - 9} V${top} C${X} ${top - 46} ${t.x} ${t.y + 56} ${t.x} ${t.y}`
        : `M${t.x} ${t.y} C${t.x} ${t.y + 56} ${X} ${top - 46} ${X} ${top} V${Y - 9} Q${X} ${Y} ${X - 9} ${Y} H${s.x + 9} Q${s.x} ${Y} ${s.x} ${Y - 9} V${s.y}`;
      return { d, mid };
    },

    // Punto por donde pasa el cable a mitad de camino.
    wireMid(a, b) {
      const lane = this.lane(a, b);
      if (lane) return lane.mid;
      if (this.upright(a, b)) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const c = this.wireBend(a, b);
      return { x: (a.x + 2 * c.x + b.x) / 4, y: (a.y + 2 * c.y + b.y) / 4 };
    },

    wireBend(a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const bend = Math.min(40, d * 0.18);
      const mx = (a.x + b.x) / 2 - (dy / (d || 1)) * bend;
      const my = (a.y + b.y) / 2 + (dx / (d || 1)) * bend * (dx < 0 ? -1 : 1) - bend * 0.3;
      return { x: mx, y: my };
    },

    /* Un cable con sus dos puntas. */
    wireSvg(w, a, b) {
      // Punta del cable: conector negro si sale derecho, o solo la punta en los puentes cortos
      const plug = (p, q, color) => {
        const lane = this.lane(p, q);
        if (!lane && !this.upright(p, q)) return `<circle class="wire-end" cx="${p.x}" cy="${p.y}" r="4" fill="${color}"/><circle class="wire-tip" cx="${p.x}" cy="${p.y}" r="1.7"/>`;
        const down = lane ? true : q.y > p.y;
        return `<rect class="wire-plug" x="${p.x - 4.6}" y="${down ? p.y - 3 : p.y - 17}" width="9.2" height="20" rx="1.8"/><rect class="wire-plug-shine" x="${p.x - 2.8}" y="${down ? p.y - 1 : p.y - 15}" width="1.5" height="16" rx=".7"/>`;
      };
      const d = this.wirePath(a, b);
      return `<path class="wire-hit" d="${d}"/><path class="wire-shadow" d="${d}"/><path class="wire-core" d="${d}" stroke="${w.color}"/><path class="wire-shine" d="${d}"/>` +
        plug(a, b, w.color) + plug(b, a, w.color);
    },

    renderWires() {
      let s = '';
      for (const w of C.state.wires) {
        const a = this.pointPos(w.from), b = this.pointPos(w.to);
        if (!a || !b) continue;
        s += `<g class="wire${this.isSel('wire', w.id) ? ' selected' : ''}" data-wire="${w.id}">${this.wireSvg(w, a, b)}</g>`;
      }
      this.layers.wires.innerHTML = s;
    },

    // Marca los hoyos/pines que tienen algo conectado.
    refreshOccupied() {
      this.pointEls.forEach((el) => el.classList.remove('used'));
      const mark = (id) => { const el = this.pointEls.get(id); if (el) el.classList.add('used'); };
      for (const w of C.state.wires) { mark(w.from); mark(w.to); }
      const fixedByKey = new Map();
      for (const comp of C.state.components) {
        if (!C.defs[comp.type].fixed) continue;
        for (const p of C.geom.pinsOf(comp)) {
          const a = C.geom.pinAbs(comp, p);
          fixedByKey.set(Math.round(a.x) + ',' + Math.round(a.y), comp.id + ':' + p.id);
        }
      }
      for (const comp of C.state.components) {
        if (C.defs[comp.type].fixed) continue;
        for (const p of C.geom.pinsOf(comp)) {
          const a = C.geom.pinAbs(comp, p);
          const hit = fixedByKey.get(Math.round(a.x) + ',' + Math.round(a.y));
          const own = this.pointEls.get(comp.id + ':' + p.id);
          if (hit) { mark(hit); if (own) own.classList.add('seated'); } else if (own) own.classList.remove('seated');
        }
      }
    },

    isSel(kind, id) { return this.selected && this.selected.kind === kind && this.selected.id === id; },

    select(sel) {
      this.selected = sel;
      this.svg.querySelectorAll('.selected').forEach((el) => el.classList.remove('selected'));
      if (sel) {
        const el = this.svg.querySelector(sel.kind === 'comp' ? `[data-comp="${sel.id}"]` : `[data-wire="${sel.id}"]`);
        if (el) el.classList.add('selected');
      }
      this.hooks.onSelect(sel);
    },

    /* ---------- Interacción ---------- */

    toSvg(e) {
      const pt = this.svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(this.svg.getScreenCTM().inverse());
    },

    onDown(e) {
      if (e.button !== 0) return;
      const t = e.target;
      const press = t.closest('[data-press]');
      const compEl = t.closest('[data-comp]');
      if (press && compEl) {
        const comp = C.state.components.find((c) => c.id === compEl.dataset.comp);
        comp._pressed = true;
        this.pressed = comp;
        C.sim.markDirty();
        this.renderLive();
        e.preventDefault();
        return;
      }
      // Los hoyos y pines tienen prioridad sobre los cables que pasan por encima.
      let pt = t.closest('[data-point]');
      if (!pt && (t.closest('[data-wire]') || (this.wireStart && compEl))) {
        pt = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.dataset && el.dataset.point) || null;
      }
      if (pt) {
        this.clickPoint(pt.dataset.point);
        e.preventDefault();
        return;
      }
      const wireEl = t.closest('[data-wire]');
      if (wireEl) { this.cancelWire(); this.select({ kind: 'wire', id: wireEl.dataset.wire }); return; }
      if (compEl) {
        const comp = C.state.components.find((c) => c.id === compEl.dataset.comp);
        const def = C.defs[comp.type];
        this.cancelWire();
        if (def.fixed) { this.select(null); return; }
        this.select({ kind: 'comp', id: comp.id });
        const p = this.toSvg(e);
        this.drag = { comp, dx: p.x - comp.x, dy: p.y - comp.y, moved: false, startX: comp.x, startY: comp.y };
        compEl.classList.add('dragging');
        e.preventDefault();
        return;
      }
      this.cancelWire();
      this.select(null);
      // Arrastrar el fondo mueve la vista
      this.pan = { sx: e.clientX, sy: e.clientY, vx: this.view.x, vy: this.view.y };
      this.svg.classList.add('panning');
    },

    /* ---------- Zoom y desplazamiento ---------- */

    view: { x: 8, y: 24, w: 1114, h: 466 },

    applyView() {
      const v = this.view;
      this.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
      if (C.diagnose) C.diagnose.place();
    },

    scale() {
      return Math.min(this.svg.clientWidth / this.view.w, this.svg.clientHeight / this.view.h) || 1;
    },

    zoomAt(factor, p) {
      const v = this.view;
      const nw = Math.min(2600, Math.max(260, v.w * factor));
      const f = nw / v.w;
      v.x = p.x - (p.x - v.x) * f;
      v.y = p.y - (p.y - v.y) * f;
      v.w = nw;
      v.h *= f;
      this.applyView();
    },

    zoom(factor) {
      const v = this.view;
      this.zoomAt(factor, { x: v.x + v.w / 2, y: v.y + v.h / 2 });
    },

    fit() {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const comp of C.state.components) {
        const b = C.defs[comp.type].bounds;
        if (!b) continue;
        for (const [px, py] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) {
          const r = C.geom.rotate(px, py, comp.rot || 0);
          x0 = Math.min(x0, comp.x + r.x); y0 = Math.min(y0, comp.y + r.y);
          x1 = Math.max(x1, comp.x + r.x); y1 = Math.max(y1, comp.y + r.y);
        }
      }
      if (!isFinite(x0)) return;
      const m = 22;
      const wires = C.state.wires.concat(((C.guide.lesson && C.builder.plan) || []).filter((s) => s.wire).map((s) => s.wire));
      if (wires.some((w) => { const a = this.pointPos(w.from), b = this.pointPos(w.to); return a && b && this.lane(a, b); })) { y1 += 66; x1 = Math.max(x1, 660); }
      this.view = { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
      this.applyView();
    },

    onWheel(e) {
      e.preventDefault();
      this.zoomAt(e.deltaY > 0 ? 1.12 : 1 / 1.12, this.toSvg(e));
    },

    onMove(e) {
      if (this.pan) {
        const s = this.scale();
        this.view.x = this.pan.vx - (e.clientX - this.pan.sx) / s;
        this.view.y = this.pan.vy - (e.clientY - this.pan.sy) / s;
        this.applyView();
        return;
      }
      if (this.drag) {
        const p = this.toSvg(e);
        const c = this.drag.comp;
        c.x = p.x - this.drag.dx;
        c.y = p.y - this.drag.dy;
        if (Math.abs(c.x - this.drag.startX) + Math.abs(c.y - this.drag.startY) > 3) this.drag.moved = true;
        const g = this.svg.querySelector(`[data-comp="${c.id}"]`);
        if (g) g.setAttribute('transform', this.transformOf(c));
        this.renderWires();
        C.diagnose.render();
        return;
      }
      if (this.wireStart) {
        const a = this.pointPos(this.wireStart);
        const b = this.toSvg(e);
        this.layers.preview.innerHTML = `<path class="wire-preview" d="${this.wirePath(a, b)}" stroke="${this.wireColor}"/>`;
      }
      if (this.tipVisible) this.hooks.moveTip(e);
    },

    onUp() {
      if (this.pan) { this.pan = null; this.svg.classList.remove('panning'); }
      if (this.pressed) {
        this.pressed._pressed = false;
        this.pressed = null;
        C.sim.markDirty();
        this.renderLive();
      }
      if (!this.drag) return;
      const { comp, moved } = this.drag;
      this.drag = null;
      const g = this.svg.querySelector(`[data-comp="${comp.id}"]`);
      if (g) g.classList.remove('dragging');
      if (moved) {
        this.snap(comp);
        this.hooks.onChange();
      }
    },

    // Encaja el componente en el hoyo o pin más cercano.
    snap(comp) {
      if (C.builder.snapTo(comp)) return;
      const pins = C.geom.pinsOf(comp);
      let best = null, bestD = 14;
      for (const pin of pins) {
        const a = C.geom.pinAbs(comp, pin);
        for (const other of C.state.components) {
          if (!C.defs[other.type].fixed) continue;
          for (const op of C.geom.pinsOf(other)) {
            const b = C.geom.pinAbs(other, op);
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < bestD) { bestD = d; best = { dx: b.x - a.x, dy: b.y - a.y }; }
          }
        }
      }
      if (best) { comp.x += best.dx; comp.y += best.dy; }
      else { comp.x = Math.round(comp.x / 10) * 10; comp.y = Math.round(comp.y / 10) * 10; }
    },

    clickPoint(pointId) {
      if (!this.wireStart) {
        this.wireStart = pointId;
        this.select(null);
        this.svg.classList.add('wiring');
        const el = this.pointEls.get(pointId);
        if (el) el.classList.add('wire-origin');
        this.hooks.onWiring(true);
        return;
      }
      if (pointId !== this.wireStart) {
        const dup = C.state.wires.some((w) => (w.from === this.wireStart && w.to === pointId) || (w.to === this.wireStart && w.from === pointId));
        if (!dup) {
          const id = 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
          C.state.wires.push({ id, from: this.wireStart, to: pointId, color: this.wireColor });
          this.cancelWire();
          this.hooks.onChange();
          this.select({ kind: 'wire', id });
          return;
        }
      }
      this.cancelWire();
    },

    cancelWire() {
      if (!this.wireStart) return;
      const el = this.pointEls.get(this.wireStart);
      if (el) el.classList.remove('wire-origin');
      this.wireStart = null;
      this.layers.preview.innerHTML = '';
      this.svg.classList.remove('wiring');
      this.hooks.onWiring(false);
    },

    onKey(e) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      if (e.key === 'Escape') { this.cancelWire(); this.select(null); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected) { e.preventDefault(); this.hooks.onDelete(this.selected); }
      else if ((e.key === 'r' || e.key === 'R') && this.selected && this.selected.kind === 'comp') { this.hooks.onRotate(this.selected.id); }
    },

    /* ---------- Ayudas visuales ---------- */

    onOver(e) {
      const pt = e.target.closest('[data-point]');
      const compEl = e.target.closest('[data-comp]');
      const wireEl = e.target.closest('[data-wire]');
      if (pt) {
        this.highlight(C.sim.connectedPoints(pt.dataset.point));
        this.tipVisible = true;
        this.hooks.showTip(e, { point: pt.dataset.point });
      } else if (wireEl) {
        this.tipVisible = true;
        this.hooks.showTip(e, { wire: wireEl.dataset.wire });
      } else if (compEl) {
        const comp = C.state.components.find((c) => c.id === compEl.dataset.comp);
        if (comp && !C.defs[comp.type].fixed) {
          this.tipVisible = true;
          this.hooks.showTip(e, { comp: comp.id });
        }
      }
    },

    onOut(e) {
      const to = e.relatedTarget;
      if (to && e.target.closest('[data-point]') === (to.closest && to.closest('[data-point]'))) return;
      this.highlight([]);
      this.tipVisible = false;
      this.hooks.hideTip();
    },

    /* Mueve la vista si el lugar señalado quedó fuera de la pantalla. */
    reveal(p) {
      if (!p) return;
      const v = this.view;
      if (p.x > v.x + 40 && p.x < v.x + v.w - 40 && p.y > v.y + 40 && p.y < v.y + v.h - 40) return;
      v.x = p.x - v.w / 2;
      v.y = p.y - v.h / 2;
      this.applyView();
    },

    /* Pines y patas que la lección pide conectar ahora: palpitan en amarillo. */
    setHints(points) {
      const key = points.join();
      if (key === this.hintKey) return;
      this.hintKey = key;
      this.hints = points;
      this.applyHints();
    },
    applyHints() {
      this.pointEls.forEach((el) => el.classList.remove('hint'));
      for (const id of this.hints || []) { const el = this.pointEls.get(id); if (el) el.classList.add('hint'); }
    },

    highlight(ids) {
      for (const el of this.hl) el.classList.remove('hl');
      this.hl = [];
      for (const id of ids) {
        const el = this.pointEls.get(id);
        if (el) { el.classList.add('hl'); this.hl.push(el); }
      }
    },

    flash(compId) {
      const g = this.svg.querySelector(`[data-comp="${compId}"]`);
      if (!g) return;
      g.classList.remove('flash');
      void g.getBBox();
      g.classList.add('flash');
      setTimeout(() => g.classList.remove('flash'), 1600);
    },
  });
})();
