/* Chispa Lab · Dibuja la corriente: puntos que avanzan por los cables,
 * por dentro de la protoboard y a través de las piezas. */
(function () {
  'use strict';
  const C = window.Chispa;
  const NS = 'http://www.w3.org/2000/svg';
  const MIN = 6e-5; // menos de esto no se dibuja
  const GAP = 16;
  // Una pieza o un pin aguantan poco. Los cables de 5V y GND juntan la corriente de todas: ahí es normal que pase más.
  const isPin = (pt) => /^uno:[DA]\d/.test(pt);
  const tooMuch = (s) => Math.abs(s.i) > (s.kind === 'wire' || s.kind === 'strip' ? (isPin(s.a) || isPin(s.b) ? 0.03 : 0.2) : 0.03);
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const speed = (i) => Math.min(130, 14 + 30 * Math.log10(Math.abs(i) / 5e-5)); // más corriente, más rápido

  function pathOf(seg) {
    const W = C.workspace;
    const a = W.pointPos(seg.a), b = W.pointPos(seg.b);
    if (!a || !b) return null;
    if (seg.kind === 'wire') return W.wirePath(a, b);
    if (seg.kind === 'strip') return Math.hypot(a.x - b.x, a.y - b.y) < 2 ? null : `M${a.x} ${a.y}L${b.x} ${b.y}`;
    const comp = C.state.components.find((c) => c.id === seg.a.split(':')[0]);
    const def = C.defs[comp.type];
    if (!def.flowPath) return null;
    // La ruta está en las coordenadas de la pieza: se pasa a las de la mesa
    return def.flowPath(seg.a.split(':')[1]).map(([x, y], k) => { const p = C.geom.rotate(x, y, comp.rot || 0); return (k ? 'L' : 'M') + (comp.x + p.x) + ' ' + (comp.y + p.y); }).join('');
  }

  C.flowView = {
    on: true,
    items: new Map(),
    version: -1,

    clear() { this.items.clear(); if (C.workspace.layers.flow) C.workspace.layers.flow.innerHTML = ''; },

    update() {
      const layer = C.workspace.layers.flow;
      if (this.version !== C.state.version) { this.clear(); this.version = C.state.version; }
      const segs = this.on ? C.sim.flow().filter((s) => Math.abs(s.i) > MIN) : [];
      const seen = new Set();
      for (const s of segs) {
        const key = s.kind + s.a + s.b;
        if (seen.has(key)) continue;
        let it = this.items.get(key);
        if (!it) {
          const d = pathOf(s);
          if (!d) continue;
          const g = document.createElementNS(NS, 'g');
          g.innerHTML = `<path class="flow-halo" d="${d}"/><path class="flow-dot" d="${d}"/>`;
          layer.appendChild(g);
          it = { g, phase: 0, paths: [...g.children] };
          this.items.set(key, it);
        }
        seen.add(key);
        it.v = Math.sign(s.i) * speed(s.i);
        it.g.setAttribute('class', tooMuch(s) ? 'flow hot' : 'flow');
      }
      for (const [key, it] of this.items) if (!seen.has(key)) { it.g.remove(); this.items.delete(key); }
      document.querySelector('#flow-note').hidden = !this.items.size;
    },

    step(dt) {
      if (still) return;
      for (const it of this.items.values()) {
        it.phase = (it.phase + it.v * dt) % GAP;
        for (const p of it.paths) p.setAttribute('stroke-dashoffset', (-it.phase).toFixed(2));
      }
    },
  };
})();
