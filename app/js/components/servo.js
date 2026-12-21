/* Ficha: servomotor pequeño (gira de 0 a 180 grados). */
(function () {
  'use strict';
  const C = window.Chispa;
  const SPEED = 400; // grados por segundo

  C.registerComponent({
    type: 'servo',
    name: 'Servomotor',
    dynamic: true,
    defaultProps: {},
    bounds: { x: -34, y: -104, w: 108, h: 106 },
    help: 'Cable café: GND. Cable rojo: 5V. Cable naranja: señal, a un pin de la placa. Se maneja con la librería Servo.',
    pins() {
      return [
        { id: 'g', x: 0, y: 0, label: 'Servo, cable café: va a GND' },
        { id: 'v', x: 20, y: 0, label: 'Servo, cable rojo: va a 5V' },
        { id: 's', x: 40, y: 0, label: 'Servo, cable naranja: señal, va a un pin de la placa' },
      ];
    },
    render(comp) {
      const burned = comp.damage && comp.damage.burned;
      const a = comp._angle === undefined ? 90 : comp._angle;
      let s = '';
      for (const [x, color] of [[0, '#7a4a21'], [20, '#d63a2f'], [40, '#f07c1a']]) {
        s += `<path d="M${x} -12 C${x} -24 ${14 + x * 0.3} -22 ${14 + x * 0.3} -36" stroke="${color}" stroke-width="4" fill="none"/>`;
      }
      s += C.legPath('M0 0 V-6') + C.legPath('M20 0 V-6') + C.legPath('M40 0 V-6') + `<rect x="-7" y="-16" width="54" height="11" rx="2" fill="#1d1f23"/>`;
      s += `<rect x="-30" y="-72" width="100" height="26" rx="3" fill="${burned ? '#2d2a29' : '#245fa8'}"/><circle cx="-23" cy="-59" r="3.5" fill="#f3f0e9"/><circle cx="63" cy="-59" r="3.5" fill="#f3f0e9"/>`;
      s += `<rect x="-15" y="-86" width="70" height="52" rx="5" fill="${burned ? '#3a3533' : 'url(#servo-body)'}" stroke="#173f73"/>`;
      s += `<circle cx="2" cy="-60" r="17" fill="#1b4f91" stroke="#173f73"/>`;
      s += `<g transform="rotate(${(-a).toFixed(1)} 2 -60)"><path d="M2 -67 L38 -63.5 A3.5 3.5 0 0 1 38 -56.5 L2 -53 A7 7 0 0 1 2 -67 Z" fill="#fafafa" stroke="#aeb5bd"/><circle cx="36" cy="-60" r="1.4" fill="#8b929a"/></g>`;
      s += `<circle cx="2" cy="-60" r="3.4" fill="url(#metal)" stroke="#6f767e"/><text x="36" y="-39" class="servo-deg">${Math.round(a)}°</text>`;
      if (burned) s += C.smoke(20, -90);
      return s;
    },
    stamp(comp, ctx) {
      if (comp.damage && comp.damage.burned) return;
      ctx.R(ctx.node('v'), ctx.node('g'), comp._moving ? 30 : 500, 'm'); // al moverse consume mucho más
      ctx.R(ctx.node('s'), ctx.node('g'), 100000, 's');
    },
    evaluate(comp, r, events) {
      if (comp.damage && comp.damage.burned) return { burned: true };
      if (!r.powered) return {};
      const v = r.voltage('v') - r.voltage('g');
      if (v < -3) {
        comp.damage = { burned: true };
        events.push({
          level: 'danger', key: 'servo-burn-' + comp.id, compId: comp.id, burned: true, title: '¡Se dañó el servomotor!',
          text: 'Recibió la energía al revés: 5V en el cable café y GND en el rojo.', tip: 'Café a GND, rojo a 5V, naranja al pin de señal.',
        });
        return { burned: true };
      }
      const sig = r.signal('s', 'g');
      const hasAngle = sig && sig.servo != null;
      if (hasAngle && v < 4) {
        events.push({
          level: 'warn', key: 'servo-power-' + comp.id, compId: comp.id, title: 'El servo recibe la señal, pero no energía',
          text: 'Le falta 5V en el cable rojo o GND en el café.', tip: 'Conecta rojo a 5V y café a GND.',
        });
      }
      return { voltage: v, target: hasAngle && v > 4 ? sig.servo : undefined };
    },
    animate(comp, live, dt) {
      const cur = comp._angle === undefined ? 90 : comp._angle;
      const target = live && live.target !== undefined ? live.target : cur;
      const moving = Math.abs(target - cur) > 0.5;
      if (moving !== !!comp._moving) { comp._moving = moving; C.sim.markDirty(); }
      if (target === cur) return false;
      const step = SPEED * dt;
      comp._angle = Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step;
      return true;
    },
    describe(comp, live) {
      if (comp.damage && comp.damage.burned) return 'Servomotor: DAÑADO. Usa "Reemplazar dañados".';
      return `Servomotor en ${Math.round(comp._angle === undefined ? 90 : comp._angle)}°\n` +
        (live && live.voltage > 4 ? 'Con energía.' : 'Café: GND · Rojo: 5V · Naranja: señal');
    },
  });
})();
