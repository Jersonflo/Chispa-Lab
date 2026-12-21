/* Ficha: pulsador (versión simplificada de 2 patas). */
(function () {
  'use strict';
  const C = window.Chispa;

  C.registerComponent({
    type: 'button',
    name: 'Pulsador',
    dynamic: true,
    defaultProps: {},
    bounds: { x: 2, y: -42, w: 36, h: 44 },
    pins() {
      return [
        { id: 'a', x: 0, y: 0, label: 'Pata del pulsador' },
        { id: 'b', x: 40, y: 0, label: 'Pata del pulsador' },
      ];
    },
    render(comp) {
      const p = !!comp._pressed;
      let s = C.legPath('M0 0 L5 -9') + C.legPath('M40 0 L35 -9');
      s += `<rect x="4" y="-40" width="32" height="32" rx="3" fill="url(#btn-base)" stroke="#0d0e10"/>`;
      s += `<rect x="7.5" y="-36.5" width="25" height="25" rx="2" fill="none" stroke="#c3c8cf" stroke-width="1.6"/>`;
      for (const [x, y] of [[9.5, -34.5], [30.5, -34.5], [9.5, -13.5], [30.5, -13.5]]) s += `<circle cx="${x}" cy="${y}" r="1.4" fill="#7b8189"/>`;
      if (!p) s += `<circle cx="20" cy="-22" r="10.5" fill="rgba(0,0,0,.35)"/>`;
      s += `<circle cx="20" cy="${p ? -23 : -24}" r="${p ? 8.5 : 9.5}" fill="url(#btn-cap)" stroke="#6d1a12" stroke-width=".8" data-press="1" class="press-cap"/>`;
      if (!p) s += `<ellipse cx="17" cy="-28" rx="4" ry="2.2" fill="#fff" opacity=".35" pointer-events="none"/>`;
      return s;
    },
    stamp(comp, ctx) {
      if (comp._pressed) ctx.R(ctx.node('a'), ctx.node('b'), 0.05, 'sw');
    },
    evaluate() { return {}; },
    describe() {
      return 'Pulsador: mantén presionado el botón rojo con el mouse.\nMientras lo presionas, une sus dos patas.';
    },
  });
})();
