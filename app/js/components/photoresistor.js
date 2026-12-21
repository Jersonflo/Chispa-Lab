/* Ficha: fotorresistencia (LDR). Con más luz, menos resistencia. */
(function () {
  'use strict';
  const C = window.Chispa;
  const DARK = 200000, BRIGHT = 400;
  const ohms = (comp) => Math.round(DARK * Math.pow(BRIGHT / DARK, Math.max(0, Math.min(100, Number(comp.props.light))) / 100));
  const nice = (r) => C.fmt.ohms(Number(r.toPrecision(2)));

  C.registerComponent({
    type: 'photoresistor',
    name: 'Sensor de luz',
    dynamic: true,
    defaultProps: { light: 60 },
    control: { key: 'light', label: 'Luz', icon: '☀', min: 0, max: 100, step: 1, unit: '%' },
    bounds: { x: -4, y: -42, w: 48, h: 44 },
    help: 'Fotorresistencia (LDR). Se usa con una resistencia de 10 kΩ para que la placa pueda medir la luz. No tiene polaridad.',
    pins() {
      return [
        { id: 'a', x: 0, y: 0, label: 'Pata del sensor de luz (no tiene polaridad)' },
        { id: 'b', x: 40, y: 0, label: 'Pata del sensor de luz (no tiene polaridad)' },
      ];
    },
    render(comp) {
      const l = Number(comp.props.light) / 100;
      let s = C.legPath('M0 0 L12 -12') + C.legPath('M40 0 L28 -12');
      if (l > 0.05) s += `<circle cx="20" cy="-23" r="${(16 + 8 * l).toFixed(1)}" fill="#ffd84d" opacity="${(0.4 * l).toFixed(2)}" filter="url(#blur)"/>`;
      s += `<circle cx="20" cy="-23" r="16" fill="#d9a441" stroke="#8a611a"/><circle cx="20" cy="-23" r="13" fill="#f0c46a"/>`;
      s += `<path d="M11 -30 H28 V-26.5 H12 V-23 H28 V-19.5 H12 V-16 H29" stroke="#a8321f" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`;
      s += `<circle cx="20" cy="-23" r="16" fill="#0b1020" opacity="${(0.55 * (1 - l)).toFixed(2)}"/>`;
      return s;
    },
    stamp(comp, ctx) { ctx.R(ctx.node('a'), ctx.node('b'), ohms(comp), 'r'); },
    evaluate(comp, r) { return { current: r.current('r'), ohms: ohms(comp) }; },
    describe(comp) {
      return `Sensor de luz (fotorresistencia)\nLuz: ${comp.props.light} % → ${nice(ohms(comp))}\nCon más luz, menos resistencia. Cambia la luz con el control de abajo.`;
    },
  });
})();
