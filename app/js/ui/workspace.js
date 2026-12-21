/* Chispa Lab · Mesa de trabajo: dibuja la placa, la protoboard, los
 * componentes y los cables; permite moverlos, girarlos y conectarlos. */
(function () {
  'use strict';
  const C = window.Chispa;
  const NS = 'http://www.w3.org/2000/svg';

  /* Degradados y filtros compartidos por todos los dibujos. */
  C.svgDefs = function () {
    return `
      <filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
      <filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2"/></filter>
      <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="drop" x="-10%" y="-10%" width="125%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#3b2f1e" flood-opacity=".22"/></filter>
      <filter id="drop-sm" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-color="#000" flood-opacity=".3"/></filter>
      <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="#d8d2c4"/></pattern>
      <linearGradient id="res-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dfb6"/><stop offset="1" stop-color="#d9bf8a"/></linearGradient>
      <linearGradient id="res-hot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3b48c"/><stop offset="1" stop-color="#d9784a"/></linearGradient>
      <linearGradient id="cyl-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
      <linearGradient id="btn-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f47"/><stop offset="1" stop-color="#1d2025"/></linearGradient>
      <radialGradient id="btn-cap" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ff7a63"/><stop offset=".6" stop-color="#e0402d"/><stop offset="1" stop-color="#a3261a"/></radialGradient>
      <linearGradient id="pot-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f7fd0"/><stop offset="1" stop-color="#22528f"/></linearGradient>
      <linearGradient id="servo-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b82d6"/><stop offset="1" stop-color="#235ea6"/></linearGradient>
      <linearGradient id="board" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a8494"/><stop offset="1" stop-color="#0f6170"/></linearGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e7eb"/><stop offset=".5" stop-color="#aeb5bd"/><stop offset="1" stop-color="#d0d5da"/></linearGradient>
      <linearGradient id="jack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3d42"/><stop offset="1" stop-color="#141518"/></linearGradient>
      <linearGradient id="chip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34373d"/><stop offset="1" stop-color="#1a1c20"/></linearGradient>
      <linearGradient id="bb-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf9f4"/><stop offset="1" stop-color="#ece6da"/></linearGradient>
      <linearGradient id="bb-gap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfc8ba"/><stop offset="1" stop-color="#e6e0d4"/></linearGradient>
      ${C.ledDefs ? C.ledDefs() : ''}`;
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
      for (const name of ['boards', 'parts', 'wires', 'preview']) {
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
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const bend = Math.min(40, d * 0.18);
      const mx = (a.x + b.x) / 2 - (dy / (d || 1)) * bend;
      const my = (a.y + b.y) / 2 + (dx / (d || 1)) * bend * (dx < 0 ? -1 : 1) - bend * 0.3;
      return `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`;
    },

    renderWires() {
      let s = '';
      for (const w of C.state.wires) {
        const a = this.pointPos(w.from), b = this.pointPos(w.to);
        if (!a || !b) continue;
        const d = this.wirePath(a, b);
        const sel = this.isSel('wire', w.id) ? ' selected' : '';
        s += `<g class="wire${sel}" data-wire="${w.id}"><path class="wire-hit" d="${d}"/><path class="wire-shadow" d="${d}"/><path class="wire-core" d="${d}" stroke="${w.color}"/><path class="wire-shine" d="${d}"/>` +
          `<circle class="wire-end" cx="${a.x}" cy="${a.y}" r="3.6" fill="${w.color}"/><circle class="wire-tip" cx="${a.x}" cy="${a.y}" r="1.6"/>` +
          `<circle class="wire-end" cx="${b.x}" cy="${b.y}" r="3.6" fill="${w.color}"/><circle class="wire-tip" cx="${b.x}" cy="${b.y}" r="1.6"/></g>`;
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
      const m = 24;
      this.view = { x: x0 - m, y: Math.min(y0, 40) - m, w: x1 - x0 + 2 * m, h: y1 - Math.min(y0, 40) + 2 * m };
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
