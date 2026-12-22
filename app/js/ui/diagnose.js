/* Chispa Lab · Diagnóstico sobre la mesa: marca DÓNDE está el error.
 *
 * Cada aviso que apunta a un lugar del circuito recibe un número. El mismo
 * número aparece en la pieza, pin o cable, y en la lista de avisos, como en
 * los dibujos de un manual. El más grave abre un globo con la explicación. */
(function () {
  'use strict';
  const C = window.Chispa;
  const RANK = { danger: 3, warn: 2, info: 1 };

  /* Lugares a los que apunta un aviso. */
  function targetsOf(ev) {
    if (ev.action === 'short') {
      const wires = C.circuit.shortWires(C.state);
      if (wires.length) {
        const one = wires.length === 1;
        ev.tip = one ? 'Quita el cable marcado en rojo: une 5V con GND.' : 'Revisa los cables marcados en rojo: juntos unen 5V con GND. Quita el que sobra.';
        return wires.map((id) => ({ wire: id }));
      }
    }
    if (ev.point) return [{ point: ev.point }];
    if (ev.compId && ev.compId !== 'uno') return [{ comp: ev.compId }];
    return [];
  }

  const D = (C.diagnose = {
    items: [],
    active: null,
    count: 0,
    box: null,
    hooks: null,

    init(box, hooks) {
      this.box = box;
      this.hooks = hooks;
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-do]');
        if (!b) return;
        if (b.dataset.do === 'close') this.show(null);
        else if (b.dataset.do === 'repair') hooks.repair();
        else if (b.dataset.do === 'next') this.show(this.items[(this.items.indexOf(this.active) + 1) % this.items.length]);
      });
      C.events.on((ev) => this.add(ev));
      window.addEventListener('resize', () => this.place());
    },

    add(ev) {
      if (!RANK[ev.level]) return;
      const targets = targetsOf(ev);
      if (!targets.length) return;
      const old = ev.key && this.items.find((i) => i.ev.key === ev.key);
      const item = { n: old ? old.n : ++this.count, ev, targets };
      if (old) this.items[this.items.indexOf(old)] = item;
      else this.items.push(item);
      ev.mark = item.n;
      // Se abre solo el más grave; entre iguales manda la pieza y no el pin, porque ahí se ve mejor la causa.
      const weight = (i) => RANK[i.ev.level] * 2 + (i.targets[0].point ? 0 : 1);
      if (!this.active || this.active === old || weight(item) > weight(this.active)) this.active = item;
      this.render();
    },

    clear() { this.items = []; this.active = null; this.count = 0; this.render(); },

    /* Al cambiar el circuito, lo que no es daño permanente puede estar corregido:
     * se borra la marca y el aviso vuelve a salir si el problema sigue. */
    circuitChanged() {
      if (!this.items.length) return;
      this.items = this.items.filter((i) => {
        const keep = i.ev.burned && i.targets.every((t) => this.stillDamaged(t));
        if (!keep && i.ev.key) C.events.seen.delete(i.ev.key);
        return keep;
      });
      if (!this.items.includes(this.active)) this.active = this.items[0] || null;
      this.render();
    },

    stillDamaged(t) {
      const id = t.comp || (t.point && t.point.split(':')[0]);
      const comp = C.state.components.find((c) => c.id === id);
      if (!comp || !comp.damage) return false;
      if (t.comp) return !!comp.damage.burned;
      return Object.keys(comp.damage.pins || {}).some((n) => 'uno:' + C.PIN.id(Number(n)) === t.point);
    },

    show(item) { this.active = item; this.render(); },
    showNumber(n) {
      const item = this.items.find((i) => i.n === n);
      if (!item) return false;
      this.show(item);
      C.workspace.reveal(this.anchor(item.targets[0]));
      return true;
    },

    /* Centro y tamaño del lugar señalado, en coordenadas de la mesa. */
    anchor(t) {
      if (t.point) { const p = C.workspace.pointPos(t.point); return p && { x: p.x, y: p.y, w: 20, h: 20 }; }
      if (t.wire) {
        const w = C.state.wires.find((x) => x.id === t.wire);
        const a = w && C.workspace.pointPos(w.from), b = w && C.workspace.pointPos(w.to);
        if (!a || !b) return null;
        const m = C.workspace.wireMid(a, b);
        // En un cable corto el número va al lado, para no taparlo
        if (Math.hypot(a.x - b.x, a.y - b.y) < 70) m.x += 24;
        return { x: m.x, y: m.y, w: 12, h: 12, path: C.workspace.wirePath(a, b) };
      }
      const comp = C.state.components.find((c) => c.id === t.comp);
      if (!comp) return null;
      const b = C.defs[comp.type].bounds;
      const p = C.geom.rotate(b.x, b.y, comp.rot || 0), q = C.geom.rotate(b.x + b.w, b.y + b.h, comp.rot || 0);
      return { x: comp.x + (p.x + q.x) / 2, y: comp.y + (p.y + q.y) / 2, w: Math.abs(p.x - q.x), h: Math.abs(p.y - q.y) };
    },

    render() {
      const layer = C.workspace.layers.marks;
      if (!layer) return;
      let s = '';
      const used = new Map(); // dos avisos en la misma pieza: los números van uno al lado del otro
      for (const item of this.items) {
        const cls = `mark mark-${item.ev.level}${item === this.active ? ' active' : ''}`;
        item.targets.forEach((t, i) => {
          const a = this.anchor(t);
          if (!a) return;
          const where = t.comp || t.point || t.wire;
          const shift = (used.get(where) || 0) * 22;
          used.set(where, (used.get(where) || 0) + 1);
          s += `<g class="${cls}" data-mark="${item.n}">`;
          if (a.path) s += `<path class="mark-wire" d="${a.path}"/>`;
          else if (t.point) s += `<circle class="mark-ring" cx="${a.x}" cy="${a.y}" r="12"/>`;
          else s += `<rect class="mark-ring" x="${a.x - a.w / 2 - 6}" y="${a.y - a.h / 2 - 6}" width="${a.w + 12}" height="${a.h + 12}" rx="10"/>`;
          if (i === 0 || a.path) {
            const bx = a.path ? a.x : a.x + a.w / 2 + 6 + shift, by = a.path ? a.y : a.y - a.h / 2 - 6;
            s += `<g class="mark-badge"><circle cx="${bx}" cy="${by}" r="10"/><text x="${bx}" y="${by + 4.2}">${item.n}</text></g>`;
          }
          s += '</g>';
        });
      }
      layer.innerHTML = s;
      this.renderBox();
    },

    renderBox() {
      const item = this.active;
      this.box.hidden = !item;
      if (!item) return;
      const ev = item.ev;
      this.box.className = 'callout callout-' + ev.level;
      this.box.innerHTML = `<div class="callout-head"><span class="num">${item.n}</span><strong>${C.esc(ev.title)}</strong>` +
        `<button class="icon-btn" data-do="close" aria-label="Cerrar">${C.icon('x')}</button></div>` +
        (ev.text ? `<p>${C.esc(ev.text)}</p>` : '') + (ev.data ? `<p class="data">${C.esc(ev.data)}</p>` : '') + (ev.tip ? `<p class="fix"><b>Cómo se arregla</b>${C.esc(ev.tip)}</p>` : '') +
        `<div class="callout-actions">${ev.burned ? `<button class="btn btn-small" data-do="repair">${C.icon('swap')}Poner pieza nueva</button>` : ''}` +
        `${this.items.length > 1 ? `<button class="btn btn-small btn-quiet" data-do="next">Ver otro aviso</button>` : ''}</div>`;
      this.place();
    },

    /* Pone el globo junto a la marca, sin taparla y sin salirse de la mesa. */
    place() {
      if (!this.active || !this.box || this.box.hidden) return;
      const a = this.anchor(this.active.targets[0]);
      if (!a) { this.box.hidden = true; return; }
      const stage = this.box.parentElement.getBoundingClientRect();
      const m = C.workspace.svg.getScreenCTM();
      if (!m) return;
      const cx = a.x * m.a + m.e - stage.left, cy = a.y * m.d + m.f - stage.top;
      const half = (a.h / 2 + 22) * m.d;
      const w = this.box.offsetWidth, h = this.box.offsetHeight, pad = 10;
      const above = cy - half - h - 10 >= pad || cy > stage.height / 2;
      const x = Math.max(pad, Math.min(stage.width - w - pad, cx - w / 2));
      const y = Math.max(pad, Math.min(stage.height - h - pad, above ? cy - half - h - 10 : cy + half + 10));
      this.box.style.left = x + 'px';
      this.box.style.top = y + 'px';
      this.box.dataset.side = above ? 'above' : 'below';
      this.box.style.setProperty('--arrow', Math.max(18, Math.min(w - 18, cx - x)) + 'px');
    },
  });
})();
