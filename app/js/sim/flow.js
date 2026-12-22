/* Chispa Lab · Por dónde va la corriente y cuánta pasa.
 *
 * El circuito ya resuelto dice cuánta corriente entra y sale por cada pata.
 * Aquí se reparte esa corriente entre los cables y las láminas de metal que
 * la protoboard tiene por dentro, para poder dibujarla en movimiento.
 * Cada tramo es { kind, a, b, i }: i > 0 si va de a hacia b (de + a −). */
(function () {
  'use strict';
  const C = (window.Chispa = window.Chispa || {});

  function compute(state, net, sol) {
    const inject = new Map(); // corriente que cada pata entrega al circuito
    const put = (pt, i) => inject.set(pt, (inject.get(pt) || 0) + i);
    const out = [];
    for (const e of sol.elements) {
      const i = sol.avg.get(e.tag) || 0;
      const id = e.tag.split(':')[0];
      if (e.kind === 'S') {
        put(e.pins[0], i);
        put(id === 'uno' ? 'uno:GND_T' : id + ':g', -i); // lo que sale de la fuente vuelve por GND
      } else {
        put(e.pins[0], -i);
        put(e.pins[1], i);
        if (Math.abs(i) > 1e-9) out.push({ kind: 'part', a: e.pins[0], b: e.pins[1], i });
      }
    }

    // Puntos en uso: patas, extremos de cables y los hoyos donde están metidos
    const index = new Map(), links = [];
    const node = (pt) => { if (!index.has(pt)) index.set(pt, index.size); return index.get(pt); };
    const link = (a, b, ohms, seg) => links.push({ a: node(a), b: node(b), g: 1 / ohms, seg });
    const holeAt = new Map(), used = new Set();
    const fixed = state.components.filter((c) => C.defs[c.type] && C.defs[c.type].fixed);
    for (const c of fixed) for (const p of C.geom.pinsOf(c)) {
      const at = net.pos.get(c.id + ':' + p.id);
      holeAt.set(Math.round(at.x) + ',' + Math.round(at.y), c.id + ':' + p.id);
    }
    for (const c of state.components) {
      if (fixed.includes(c)) continue;
      for (const p of C.geom.pinsOf(c)) {
        const pt = c.id + ':' + p.id, at = net.pos.get(pt);
        const hole = holeAt.get(Math.round(at.x) + ',' + Math.round(at.y));
        if (hole) { link(pt, hole, 0.001); used.add(hole); }
      }
    }
    for (const w of state.wires) {
      if (!net.pos.has(w.from) || !net.pos.has(w.to)) continue;
      link(w.from, w.to, 0.02, { kind: 'wire', id: w.id, a: w.from, b: w.to });
      used.add(w.from); used.add(w.to);
    }
    used.add('uno:GND_T');
    for (const c of state.components) {
      const def = C.defs[c.type];
      if (!def || !def.groups) continue;
      const groups = def.staticPins ? def._groupsCache || (def._groupsCache = def.groups({})) : def.groups(c.props || {});
      for (const g of groups) {
        const pts = g.map((p) => c.id + ':' + p).filter((pt) => !def.fixed || used.has(pt));
        for (let k = 1; k < pts.length; k++) {
          const p = net.pos.get(pts[k - 1]), q = net.pos.get(pts[k]);
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          link(pts[k - 1], pts[k], 0.0002 * d + 0.001, c.type === 'uno' ? null : { kind: 'strip', a: pts[k - 1], b: pts[k] });
        }
      }
    }
    for (const pt of inject.keys()) node(pt);

    // Reparto: mismas leyes que el circuito grande, con resistencias muy pequeñas
    const n = index.size;
    const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
    const root = Array.from({ length: n }, (_, k) => k);
    const find = (k) => { while (root[k] !== k) k = root[k]; return k; };
    for (const l of links) {
      A[l.a][l.a] += l.g; A[l.b][l.b] += l.g; A[l.a][l.b] -= l.g; A[l.b][l.a] -= l.g;
      root[find(l.a)] = find(l.b);
    }
    for (let k = 0; k < n; k++) if (find(k) === k) A[k][k] += 1;
    for (const [pt, i] of inject) b[index.get(pt)] += i;
    const v = C.solver.solveLinear(A, b);
    for (const l of links) if (l.seg) out.push({ ...l.seg, i: l.g * (v[l.a] - v[l.b]) });
    return out;
  }

  C.flow = { compute };
})();
