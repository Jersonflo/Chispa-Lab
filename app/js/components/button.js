/* Ficha: pulsador de 4 patas (como el del kit). Se monta sobre el canal central. */
(function () {
  'use strict';
  const C = window.Chispa;

  C.registerComponent({
    type: 'button',
    name: 'Pulsador',
    dynamic: true,
    defaultProps: {},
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
      s += `<rect x="4" y="4" width="32" height="32" rx="3" fill="url(#btn-base)" stroke="#0d0e10"/>`;
      s += `<rect x="7.5" y="7.5" width="25" height="25" rx="2" fill="none" stroke="#c3c8cf" stroke-width="1.6"/>`;
      for (const [x, y] of [[9.5, 9.5], [30.5, 9.5], [9.5, 30.5], [30.5, 30.5]]) s += `<circle cx="${x}" cy="${y}" r="1.4" fill="#7b8189"/>`;
      if (!p) s += `<circle cx="20" cy="22" r="10.5" fill="rgba(0,0,0,.35)"/>`;
      s += `<circle cx="20" cy="${p ? 21 : 20}" r="${p ? 8.5 : 9.5}" fill="url(#btn-cap)" stroke="#6d1a12" stroke-width=".8" data-press="1" class="press-cap"/>`;
      if (!p) s += `<ellipse cx="17" cy="16" rx="4" ry="2.2" fill="#fff" opacity=".35" pointer-events="none"/>`;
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
