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
    control: { key: 'light', label: 'Luz', icon: 'sun', min: 0, max: 100, step: 1, unit: '%' },
    flowPath: () => [[0, 0], [12, -12], [28, -12], [40, 0]],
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
      if (l > 0.05) s += `<circle cx="20" cy="-24" r="${(20 + 14 * l).toFixed(1)}" fill="url(#halo-yellow)" opacity="${(0.8 * l).toFixed(2)}"/>`;
      s += `<g filter="url(#drop-sm)"><circle cx="20" cy="-24" r="17" fill="#b98f4b"/><circle cx="20" cy="-24.500" r="16" fill="url(#ldr-face)"/></g>`;
      s += '<path d="M8.500 -33.500 H29.500 A2.300 2.300 0 0 1 29.500 -29 H9.500 A2.300 2.300 0 0 0 9.500 -24.500 H30.500 A2.300 2.300 0 0 1 30.500 -20 H9.500 A2.300 2.300 0 0 0 9.500 -15.500 H29" stroke="#b5432c" stroke-width="2.200" fill="none" stroke-linecap="round"/><circle cx="20" cy="-37" r="1.800" fill="url(#steel-top)"/><circle cx="20" cy="-11.800" r="1.800" fill="url(#steel-top)"/>';
      s += `<circle cx="20" cy="-24.500" r="16" fill="#0d1a2b" opacity="${(0.55 * (1 - l)).toFixed(2)}"/><circle cx="20" cy="-24.500" r="16" fill="url(#glass)"/>`;
      return s;
    },
    stamp(comp, ctx) { ctx.R(ctx.node('a'), ctx.node('b'), ohms(comp), 'r'); },
    evaluate(comp, r) { return { current: r.current('r'), ohms: ohms(comp) }; },
    describe(comp) {
      return `Sensor de luz (fotorresistencia)\nLuz: ${comp.props.light} % → ${nice(ohms(comp))}\nCon más luz, menos resistencia. Cambia la luz con el control de abajo.`;
    },
  });
})();
