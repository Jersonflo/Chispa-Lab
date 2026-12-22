/* Ficha: pulsador de 4 patas (como el del kit). Se monta sobre el canal central. */
(function () {
  'use strict';
  const C = window.Chispa;

  C.registerComponent({
    type: 'button',
    name: 'Pulsador',
    dynamic: true,
    defaultProps: {},
    flowPath: () => [[0, 0], [20, 20], [40, 0]],
    bounds: { x: -4, y: -4, w: 48, h: 48 },
    help: 'Tiene 4 patas. Las dos de la izquierda siempre están unidas entre sí, y las dos de la derecha también. Al presionar se unen los dos lados.',
    pins() {
      return [
        { id: 'a', x: 0, y: 0, label: 'Pulsador, lado izquierdo (unida a la pata de enfrente)' },
        { id: 'b', x: 40, y: 0, label: 'Pulsador, lado derecho (unida a la pata de enfrente)' },
        { id: 'a2', x: 0, y: 40, label: 'Pulsador, lado izquierdo (unida a la pata de enfrente)' },
        { id: 'b2', x: 40, y: 40, label: 'Pulsador, lado derecho (unida a la pata de enfrente)' },
      ];
    },
    groups() { return [['a', 'a2'], ['b', 'b2']]; },
    render(comp) {
      const p = !!comp._pressed;
      let s = C.legPath('M0 0 L7 7') + C.legPath('M40 0 L33 7') + C.legPath('M0 40 L7 33') + C.legPath('M40 40 L33 33');
      s += `<g filter="url(#drop-sm)"><rect x="3" y="3" width="34" height="34" rx="3.500" fill="url(#plastic)"/></g><rect x="5" y="5" width="30" height="30" rx="2.500" fill="url(#steel)"/><rect x="5.500" y="5.500" width="29" height="29" rx="2.200" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".8"/>`;
      for (const [x, y] of [[9, 9], [31, 9], [9, 31], [31, 31]]) s += `<circle cx="${x}" cy="${y}" r="2.300" fill="#23282c"/><circle cx="${x - 0.500}" cy="${y - 0.600}" r=".8" fill="#8a9298"/>`;
      s += `<circle cx="20" cy="20" r="12" fill="#6f787e"/><circle cx="20" cy="20" r="11" fill="#1a1d20"/>`;
      if (!p) s += `<circle cx="21" cy="23" r="10" fill="#000" opacity=".35" filter="url(#soft)"/>`;
      s += `<circle cx="20" cy="${p ? 20.500 : 19.500}" r="${p ? 8.800 : 9.800}" fill="url(#btn-cap)" stroke="#5f130b" stroke-width=".7" data-press="1" class="press-cap"/>`;
      s += `<circle cx="20" cy="${p ? 20.500 : 19.500}" r="${p ? 6 : 6.800}" fill="none" stroke="#fff" stroke-opacity=".2" pointer-events="none"/><path d="M13.500 16.500 A8 8 0 0 1 19 12.200" stroke="#fff" stroke-opacity="${p ? 0.25 : 0.7}" stroke-width="2" stroke-linecap="round" fill="none" pointer-events="none"/>`;
      return s;
    },
    stamp(comp, ctx) {
      if (comp._pressed) ctx.R(ctx.node('a'), ctx.node('b'), 0.05, 'sw');
    },
    evaluate() { return {}; },
    describe() {
      return 'Pulsador: mantén presionado el botón rojo con el mouse.\nMientras lo presionas, une su lado izquierdo con el derecho.';
    },
  });
})();
