/* Chispa Lab · Armado guiado: como un manual de armar, una cosa a la vez.
 *
 * Toma la solución de la lección y la convierte en pasos sueltos ("pon esta
 * pieza aquí", "lleva un cable de aquí a aquí"). El paso actual se dibuja en
 * la mesa como una silueta. Un paso cuenta como hecho si la pieza quedó
 * conectada a las mismas columnas, aunque no esté en el hoyo exacto. */
(function () {
  'use strict';
  const C = window.Chispa;
  const SWAP = { resistor: ['a', 'b'], photoresistor: ['a', 'b'] }; // da igual de qué lado queden
  const COLOR = { '#f2b705': 'amarillo', '#d63a2f': 'rojo', '#222222': 'negro', '#222': 'negro', '#2f80ed': 'azul', '#1fae4b': 'verde', '#f07c1a': 'naranja', '#8a43c9': 'morado', '#e9eef2': 'blanco' };
  const LED = { red: 'rojo', orange: 'naranja', yellow: 'amarillo', green: 'verde', blue: 'azul', white: 'blanco' };

  function partText(c) {
    switch (c.type) {
      case 'led': return [`el LED ${LED[c.props.color]}`, 'La pata larga (+) queda a la izquierda. Al revés no prende.'];
      case 'resistor': return [`la resistencia de ${C.fmt.ohms(c.props.ohms)}`, c.props.ohms > 2000 ? 'Mantiene quieta la señal, para que la placa no lea cualquier cosa.' : 'Frena la corriente para que la luz no se queme.'];
      case 'button': return ['el pulsador', 'Va montado sobre el canal del centro, mitad arriba y mitad abajo.'];
      case 'potentiometer': return ['el potenciómetro', 'Es una perilla, como la del volumen de un radio.'];
      case 'buzzer': return ['el zumbador', 'Es un parlante pequeño. La pata + queda a la izquierda.'];
      case 'photoresistor': return ['el sensor de luz', 'Le avisa a la placa si hay luz o está oscuro.'];
      case 'lm35': return ['el sensor de temperatura', 'La cara con letras queda hacia ti. Al revés se quema.'];
      case 'servo': return ['el servomotor', 'Es un motor que gira hasta el ángulo que le pidas.'];
      case 'sevenseg': return ['el display', 'Va montado sobre el canal del centro. Son siete luces que forman un número.'];
      default: return [C.defs[c.type].name, ''];
    }
  }
  function placeText(pt) {
    const [id, pin] = pt.split(':');
    if (id === 'uno') {
      if (pin.startsWith('GND')) return 'el hoyo GND de la placa';
      if (pin === '5V') return 'el hoyo 5V de la placa';
      return `el hoyo ${pin.replace('D', '')} de la placa`;
    }
    const rail = { tn: 'la línea azul (−) de arriba', tp: 'la línea roja (+) de arriba', bp: 'la línea roja (+) de abajo', bn: 'la línea azul (−) de abajo' }[pin.slice(0, 2)];
    return rail || `el hoyo ${pin}`;
  }
  function wireWhy(w) {
    const ends = w.from + ' ' + w.to;
    if (/GND|:[tb]n/.test(ends)) return 'La línea azul (−) es el camino de regreso de la corriente. Sin regreso, nada funciona.';
    if (/uno:5V|:[tb]p/.test(ends)) return 'La línea roja (+) reparte la energía de la placa.';
    if (/uno:A/.test(ends)) return 'Por aquí la placa mide lo que dice el sensor.';
    return 'Por aquí la placa se comunica con la pieza.';
  }

  const B = (C.builder = {
    plan: null,
    state: null,
    key: null,

    set(lesson) {
      this.key = null;
      this.state = null;
      this.plan = lesson ? this.planOf(lesson) : null;
    },

    /* Pasos sueltos para armar una lección (también los usa la guía de la mesa real). */
    planOf(lesson) {
      const sol = C.lessonSolution(lesson);
      return sol.components.filter((c) => !C.defs[c.type].fixed).map((c) => {
        const [name, why] = partText(c);
        return { kind: 'part', comp: c, title: `Pon ${name}`, why };
      }).concat(sol.wires.map((w) => ({
        kind: 'wire', wire: w, title: `Cable ${COLOR[w.color] || ''}: de ${placeText(w.from)} a ${placeText(w.to)}`.replace(/\b(de|a) el /g, (m, p) => (p === 'a' ? 'al ' : 'del ')), why: wireWhy(w),
      })));
    },

    /* Qué pasos están hechos y cuál sigue. Solo se recalcula si cambió el circuito. */
    status() {
      if (!this.plan) return null;
      if (this.key === C.state.version) return this.state;
      this.key = C.state.version;
      const net = C.sim.ensureNet();
      const holes = new Map();
      for (const c of C.state.components) {
        if (!C.defs[c.type].fixed) continue;
        for (const p of C.geom.pinsOf(c)) { const a = C.geom.pinAbs(c, p); holes.set(Math.round(a.x) + ',' + Math.round(a.y), c.id + ':' + p.id); }
      }
      const taken = new Set(), idOf = { uno: 'uno', bb: 'bb' };
      const sameProps = (s, c) => ['color', 'kind', 'common'].every((k) => s.props[k] === c.props[k]) && (!s.props.ohms || Math.abs(c.props.ohms / s.props.ohms - 1) < 0.25);
      const target = (s) => {
        const t = {};
        for (const p of C.geom.pinsOf(s)) { const a = C.geom.pinAbs(s, p); t[p.id] = holes.get(Math.round(a.x) + ',' + Math.round(a.y)); }
        return t;
      };
      const parts = this.plan.filter((x) => x.kind === 'part');
      for (const step of parts) {
        const t = target(step.comp);
        const seated = (c, swap) => Object.keys(t).every((p) => {
          const own = swap ? swap[1 - swap.indexOf(p)] : p;
          return net.pointNet.get(c.id + ':' + own) === net.pointNet.get(t[p]);
        });
        const hit = C.state.components.find((c) => c.type === step.comp.type && !taken.has(c.id) && sameProps(step.comp, c) &&
          (seated(c) || (SWAP[c.type] && seated(c, SWAP[c.type]))));
        step.holes = Object.values(t);
        step.done = !!hit;
        if (hit) { taken.add(hit.id); idOf[step.comp.id] = hit.id; }
      }
      for (const step of parts) {
        const loose = step.done ? null : C.state.components.find((c) => c.type === step.comp.type && !taken.has(c.id));
        step.loose = loose ? loose.id : null;
      }
      for (const step of this.plan) {
        if (step.kind !== 'wire') continue;
        const map = (pt) => { const [id, pin] = pt.split(':'); return idOf[id] ? idOf[id] + ':' + pin : null; };
        step.from = map(step.wire.from);
        step.to = map(step.wire.to);
        step.done = !!step.from && !!step.to && net.pointNet.get(step.from) === net.pointNet.get(step.to);
      }
      const i = this.plan.findIndex((s) => !s.done);
      this.state = { i, total: this.plan.length, step: i < 0 ? null : this.plan[i] };
      return this.state;
    },

    current() { const s = this.status(); return s && s.step; },

    /* Pieza que el paso actual espera (para resaltarla en la lista y darle su valor). */
    wants(type) {
      const s = this.current();
      return s && s.kind === 'part' && s.comp.type === type ? s.comp : null;
    },

    doIt() {
      const s = this.current();
      if (!s) return null;
      if (s.kind === 'wire') {
        C.state.wires.push({ id: 'w' + Date.now().toString(36), from: s.from, to: s.to, color: s.wire.color });
        return null;
      }
      let c = C.state.components.find((x) => x.id === s.loose);
      if (!c) {
        let n = 1;
        while (C.state.components.some((x) => x.id === s.comp.type + n)) n++;
        c = { id: s.comp.type + n, type: s.comp.type };
        C.state.components.push(c);
      }
      Object.assign(c, { x: s.comp.x, y: s.comp.y, rot: s.comp.rot || 0, props: { ...s.comp.props } });
      return c.id;
    },

    /* Si sueltas la pieza cerca de su silueta, encaja sola. */
    snapTo(comp) {
      const t = this.wants(comp.type);
      if (!t || Math.hypot(comp.x - t.x, comp.y - t.y) > 48) return false;
      comp.x = t.x; comp.y = t.y; comp.rot = t.rot || 0;
      return true;
    },

    render() {
      const layer = C.workspace.layers.ghost, over = C.workspace.layers.ghostwire;
      layer.innerHTML = over.innerHTML = '';
      const s = C.board.powered ? null : this.current();
      if (!s) return;
      if (s.kind === 'part') {
        const def = C.defs[s.comp.type], b = def.bounds;
        layer.innerHTML = `<g transform="${C.workspace.transformOf(s.comp)}"><g class="ghost">${def.render(s.comp, {})}</g><rect class="ghost-box" x="${b.x - 4}" y="${b.y - 4}" width="${b.w + 8}" height="${b.h + 8}" rx="8"/></g>`;
        return;
      }
      const a = C.workspace.pointPos(s.from), b = C.workspace.pointPos(s.to);
      if (!a || !b) return;
      const d = C.workspace.wirePath(a, b);
      const end = (p, n) => `<g class="ghost-end"><circle cx="${p.x}" cy="${p.y}" r="11"/><text x="${p.x}" y="${p.y + 4.3}">${n}</text></g>`;
      over.innerHTML = `<path class="ghost-wire-back" d="${d}"/><path class="ghost-wire" d="${d}" stroke="${s.wire.color}"/>` + end(a, 1) + end(b, 2);
    },
  });
})();
