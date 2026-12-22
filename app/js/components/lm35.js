/* Ficha: sensor de temperatura LM35. Entrega 10 mV por cada °C. */
(function () {
  'use strict';
  const C = window.Chispa;

  C.registerComponent({
    type: 'lm35',
    name: 'Sensor de temperatura',
    dynamic: true,
    defaultProps: { temp: 25 },
    control: { key: 'temp', label: 'Temperatura', icon: 'thermo', min: 2, max: 100, step: 1, unit: '°C' },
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
      s += `<g filter="url(#drop-sm)"><path d="M-1 -14 V-33 Q-1 -46 20 -46 Q41 -46 41 -33 V-14 Z" fill="${burned ? '#4a2f24' : 'url(#plastic)'}"/></g>`;
      s += `<path d="M2.500 -15.500 V-34 Q2.500 -36 4.500 -36 H35.500 Q37.500 -36 37.500 -34 V-15.500 Z" fill="${burned ? '#33201a' : '#282d31'}" stroke="#fff" stroke-opacity=".12" stroke-width=".8"/><path d="M5 -40 Q11 -43.500 20 -43.500" stroke="#fff" stroke-opacity=".3" stroke-width="1.600" fill="none" stroke-linecap="round"/><text x="20" y="-25" class="lm-text">LM35</text><text x="20" y="-18" class="lm-text" font-size="5" opacity=".7">TEMP</text>`;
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
