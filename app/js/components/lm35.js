/* Ficha: sensor de temperatura LM35. Entrega 10 mV por cada °C. */
(function () {
  'use strict';
  const C = window.Chispa;

  C.registerComponent({
    type: 'lm35',
    name: 'Sensor de temperatura',
    dynamic: true,
    defaultProps: { temp: 25 },
    control: { key: 'temp', label: 'Temperatura', icon: '🌡', min: 2, max: 100, step: 1, unit: '°C' },
    bounds: { x: -6, y: -46, w: 52, h: 48 },
    help: 'LM35. Mirando la cara plana (la del texto): 5V a la izquierda, señal en el centro, GND a la derecha. ¡Al revés se quema!',
    pins() {
      return [
        { id: 'v', x: 0, y: 0, label: 'LM35, izquierda: va a 5V' },
        { id: 'o', x: 20, y: 0, label: 'LM35, centro: señal, va a una entrada analógica (A0 a A5)' },
        { id: 'g', x: 40, y: 0, label: 'LM35, derecha: va a GND' },
      ];
    },
    render(comp) {
      const burned = comp.damage && comp.damage.burned;
      let s = C.legPath('M0 0 L10 -12 V-16') + C.legPath('M20 0 V-16') + C.legPath('M40 0 L30 -12 V-16');
      s += `<path d="M0 -15 V-34 Q0 -44 20 -44 Q40 -44 40 -34 V-15 Z" fill="${burned ? '#4a2f24' : 'url(#chip)'}" stroke="#0b0c0e"/>`;
      s += `<rect x="3" y="-35" width="34" height="18" rx="1.5" fill="#2a2d32"/><text x="20" y="-23" class="lm-text">LM35</text>`;
      if (burned) s += C.smoke(20, -48);
      return s;
    },
    // ¿Está bien alimentado? Solo entonces entrega señal.
    sense(comp, r) {
      const on = !(comp.damage && comp.damage.burned) && r.powered && !r.floating('v') && !r.floating('g') && r.voltage('v') - r.voltage('g') > 3.5;
      const was = !!comp._on;
      comp._on = on;
      return on !== was;
    },
    stamp(comp, ctx) {
      if (comp.damage && comp.damage.burned) return;
      ctx.R(ctx.node('v'), ctx.node('g'), 50000, 'q');
      if (comp._on) ctx.S(ctx.node('o'), Number(comp.props.temp) / 100, 100, 'out');
    },
    evaluate(comp, r, events) {
      if (comp.damage && comp.damage.burned) return { burned: true };
      if (r.powered && r.voltage('g') - r.voltage('v') > 1.5) {
        comp.damage = { burned: true };
        events.push({
          level: 'danger', key: 'lm-burn-' + comp.id, compId: comp.id, burned: true,
          title: '¡Se quemó el sensor de temperatura!',
          text: 'Lo conectaste al revés: 5V quedó en la pata de GND. En la vida real se calienta tanto que quema los dedos.',
          tip: 'Mira la cara plana con el texto: 5V a la izquierda, señal al centro, GND a la derecha.',
        });
        return { burned: true };
      }
      return { on: !!comp._on, voltage: r.voltage('o') };
    },
    describe(comp, live) {
      if (comp.damage && comp.damage.burned) return 'Sensor LM35: QUEMADO. Usa "Reemplazar dañados".';
      let s = `Sensor de temperatura LM35: ${comp.props.temp} °C\nEntrega 0.01 V por cada grado. Cambia la temperatura con el control de abajo.`;
      if (live && live.on) s += `\nSeñal: ${C.fmt.V(live.voltage)}`;
      else if (live) s += '\nAún no recibe 5V y GND.';
      return s;
    },
  });
})();
