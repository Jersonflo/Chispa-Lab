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
      s += C.legPath('M0 0 V-6') + C.legPath('M20 0 V-6') + C.legPath('M40 0 V-6') + `<g filter="url(#drop-sm)"><rect x="-7" y="-17" width="54" height="13" rx="2" fill="url(#plastic)"/></g><path d="M10 -16 V-5 M30 -16 V-5" stroke="#0b0d0e"/>`;
      const skin = burned ? '#3a3533' : 'url(#servo-body)';
      s += `<g filter="url(#drop-sm)"><rect x="-32" y="-74" width="104" height="26" rx="4" fill="${skin}"/><rect x="-16" y="-88" width="72" height="54" rx="5" fill="${skin}"/></g>`;
      for (const x of [-24, 64]) s += `<circle cx="${x}" cy="-61" r="4.600" fill="#123c74"/><circle cx="${x}" cy="-61" r="3.500" fill="#dfe4e5"/>`;
      s += `<path d="M-13 -86.500 H53" stroke="#fff" stroke-opacity=".45" stroke-width="1.400" stroke-linecap="round"/><rect x="25" y="-80" width="27" height="38" rx="2" fill="#f4f6f7"/><rect x="25" y="-80" width="27" height="9" rx="2" fill="#20262b"/><text x="38.500" y="-73.300" font-size="5.500" font-weight="700" text-anchor="middle" fill="#fff">SERVO</text><text x="39" y="-54" class="servo-deg">${Math.round(a)}°</text>`;
      s += `<circle cx="2" cy="-61" r="17.500" fill="#174b8d"/><circle cx="2" cy="-61" r="15" fill="url(#servo-body)"/><circle cx="2" cy="-61" r="15" fill="none" stroke="#fff" stroke-opacity=".25"/>`;
      s += `<g transform="rotate(${(-a).toFixed(1)} 2 -61)"><path d="M2 -69 L38 -65 A4 4 0 0 1 38 -57 L2 -53 A8 8 0 0 1 2 -69 Z" fill="#fbfcfc" stroke="#aab3b8" stroke-width=".9" filter="url(#drop-sm)"/><path d="M4 -66 L36 -62.800" stroke="#fff" stroke-width="1.500"/>` + [17, 24, 31, 37].map((x) => `<circle cx="${x}" cy="-61" r="1.300" fill="#8b949a"/>`).join('') + '</g>';
      s += `<circle cx="2" cy="-61" r="4.400" fill="url(#steel-top)" stroke="#6f787e" stroke-width=".7"/><path d="M-.5 -63.500 L4.500 -58.500 M4.500 -63.500 L-.5 -58.500" stroke="#4e575d" stroke-width="1.200"/>`;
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
