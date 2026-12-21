/* Chispa Lab · Construcción del circuito y coordinación de la simulación.
 *
 * 1. Agrupa todos los puntos (pines, hoyos de la protoboard) que están
 *    unidos por cables, por conexiones internas o por estar en el mismo
 *    lugar (una pata de LED metida en un hoyo). Cada grupo es una "red".
 * 2. Cada componente aporta sus elementos eléctricos (stamp).
 * 3. Se resuelve el circuito y cada componente revisa si se dañó (evaluate). */
(function () {
  'use strict';
  const C = (window.Chispa = window.Chispa || {});

  function buildNetlist(state) {
    const parent = new Map();
    const add = (x) => { if (!parent.has(x)) parent.set(x, x); };
    const find = (x) => {
      let r = x;
      while (parent.get(r) !== r) r = parent.get(r);
      while (parent.get(x) !== r) { const n = parent.get(x); parent.set(x, r); x = n; }
      return r;
    };
    const union = (a, b) => {
      if (!parent.has(a) || !parent.has(b)) return;
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
    };

    const pos = new Map();
    const byKey = new Map();
    for (const comp of state.components) {
      const def = C.defs[comp.type];
      if (!def) continue;
      for (const pin of C.geom.pinsOf(comp)) {
        const id = comp.id + ':' + pin.id;
        add(id);
        const p = C.geom.pinAbs(comp, pin);
        pos.set(id, p);
        const key = Math.round(p.x) + ',' + Math.round(p.y);
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key).push(id);
      }
      if (def.groups) {
        let groups;
        if (def.staticPins) groups = def._groupsCache || (def._groupsCache = def.groups({}));
        else groups = def.groups(comp.props || {});
        for (const g of groups) for (let i = 1; i < g.length; i++) union(comp.id + ':' + g[0], comp.id + ':' + g[i]);
      }
    }
    for (const ids of byKey.values()) for (let i = 1; i < ids.length; i++) union(ids[0], ids[i]);
    for (const w of state.wires) union(w.from, w.to);

    const rootIndex = new Map();
    const pointNet = new Map();
    for (const id of parent.keys()) {
      const r = find(id);
      if (!rootIndex.has(r)) rootIndex.set(r, rootIndex.size);
      pointNet.set(id, rootIndex.get(r));
    }
    const g = pointNet.get('uno:GND_T');
    return { pointNet, netCount: rootIndex.size, groundNet: g === undefined ? -1 : g, pos };
  }

  function stampAndSolve(net, state, board, lowPin) {
    const compact = new Map();
    let nodeCount = 1;
    const nodeOfNet = (n) => {
      if (n === net.groundNet) return 0;
      if (!compact.has(n)) compact.set(n, nodeCount++);
      return compact.get(n);
    };
    const elements = [];
    for (const comp of state.components) {
      const def = C.defs[comp.type];
      if (!def || !def.stamp) continue;
      const prefix = comp.id + ':';
      const ctx = {
        board,
        pwmLow: lowPin,
        node(pinId) {
          const n = net.pointNet.get(prefix + pinId);
          return n === undefined ? nodeCount++ : nodeOfNet(n);
        },
        R(a, b, ohms, tag) { elements.push({ kind: 'R', a, b, g: 1 / ohms, tag: prefix + tag }); },
        S(a, volts, ohms, tag) { elements.push({ kind: 'S', a, g: 1 / ohms, v: volts, tag: prefix + tag }); },
        D(a, b, vf, ron, tag) { elements.push({ kind: 'D', a, b, vf, ron, tag: prefix + tag }); },
      };
      def.stamp(comp, ctx);
    }
    const sol = C.solver.solve(nodeCount, elements);
    const driven = C.solver.drivenNodes(nodeCount, elements);
    const currents = new Map();
    for (const e of elements) currents.set(e.tag, sol.current(e));
    return {
      currents,
      netV(n) {
        if (n === undefined || n === net.groundNet) return 0;
        return compact.has(n) ? sol.v[compact.get(n)] : 0;
      },
      netFloating(n) {
        if (n === net.groundNet) return false;
        return !compact.has(n) || !driven.has(compact.get(n));
      },
    };
  }

  C.sim = {
    net: null,
    netVersion: -1,
    last: null,
    dirty: true,
    live: {},

    ensureNet() {
      if (!this.net || this.netVersion !== C.state.version) {
        this.net = buildNetlist(C.state);
        this.netVersion = C.state.version;
      }
      return this.net;
    },

    markDirty() { this.dirty = true; },

    solveNow() {
      const net = this.ensureNet();
      const board = C.board;
      const state = C.state;
      const base = stampAndSolve(net, state, board, null);

      // PWM: el pin se prende y apaga muy rápido. Para el brillo se usa la
      // corriente promedio; para revisar daños se usa la corriente máxima.
      const avg = new Map(base.currents);
      if (board.powered) {
        board.pins.forEach((p, k) => {
          if (p.mode !== 'OUTPUT' || p.pwm == null || p.pwm <= 0 || p.pwm >= 255) return;
          const low = stampAndSolve(net, state, board, k);
          const duty = p.pwm / 255;
          for (const [tag, iHigh] of base.currents) {
            const iLow = low.currents.has(tag) ? low.currents.get(tag) : 0;
            avg.set(tag, avg.get(tag) - (1 - duty) * (iHigh - iLow));
          }
        });
      }
      base.avg = avg;
      this.last = base;

      const events = [];
      for (const comp of state.components) {
        const def = C.defs[comp.type];
        if (!def || !def.evaluate) continue;
        const prefix = comp.id + ':';
        const api = {
          board,
          powered: board.powered,
          current: (tag) => base.currents.get(prefix + tag) || 0,
          avg: (tag) => avg.get(prefix + tag) || 0,
          voltage: (pinId) => base.netV(net.pointNet.get(prefix + pinId)),
          floating: (pinId) => base.netFloating(net.pointNet.get(prefix + pinId)),
        };
        this.live[comp.id] = def.evaluate(comp, api, events) || {};
      }
      this.dirty = false;
      if (events.length && C.events) events.forEach((ev) => C.events.emit(ev));
    },

    /* Lectura de un pin de la placa desde el programa (digitalRead/analogRead). */
    readPin(n) {
      if (this.dirty || !this.last) this.solveNow();
      const id = 'uno:' + C.PIN.id(n);
      return { voltage: this.pointVoltage(id), floating: this.pointFloating(id) };
    },

    pointVoltage(pointId) {
      if (!this.last) return 0;
      const net = this.ensureNet();
      return this.last.netV(net.pointNet.get(pointId));
    },

    pointFloating(pointId) {
      if (!this.last) return true;
      const net = this.ensureNet();
      return this.last.netFloating(net.pointNet.get(pointId));
    },

    /* Puntos conectados eléctricamente con pointId (para resaltarlos). */
    connectedPoints(pointId) {
      const net = this.ensureNet();
      const n = net.pointNet.get(pointId);
      const out = [];
      if (n === undefined) return out;
      for (const [id, k] of net.pointNet) if (k === n) out.push(id);
      return out;
    },
  };

  C.circuit = { buildNetlist, stampAndSolve };
})();
