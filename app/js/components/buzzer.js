/* Ficha: zumbador. El kit trae dos: pasivo (necesita tone) y activo (suena solo). */
(function () {
  'use strict';
  const C = window.Chispa;
  const isActive = (comp) => comp.props.kind === 'active';

  C.registerComponent({
    type: 'buzzer',
    name: 'Zumbador',
    dynamic: true,
    defaultProps: { kind: 'passive' },
    editable: [{
      key: 'kind', label: 'Tipo', kind: 'choice',
      options: [{ value: 'passive', label: 'Pasivo' }, { value: 'active', label: 'Activo' }],
      note: 'Pasivo: toca notas con tone(). Activo: suena solo al recibir 5V, siempre con el mismo tono.',
    }],
    flowPath: () => [[0, 0], [8, -10], [32, -10], [40, 0]],
    bounds: { x: -6, y: -56, w: 52, h: 58 },
    help: 'La pata + va al pin de la placa y la − a GND.',
    pins() {
      return [
        { id: 'p', x: 0, y: 0, label: 'Zumbador (+): va al pin de la placa' },
        { id: 'n', x: 40, y: 0, label: 'Zumbador (−): va a GND' },
      ];
    },
    render(comp, live) {
      const on = !!(live && live.sound);
      let s = C.legPath('M0 0 L8 -10') + C.legPath('M40 0 L32 -10');
      s += `<g filter="url(#drop-sm)"><circle cx="20" cy="-29.500" r="24" fill="#0c0e10"/><circle cx="20" cy="-31" r="24" fill="url(#plastic-round)"/></g><circle cx="20" cy="-31" r="22.800" fill="none" stroke="#fff" stroke-opacity=".16"/>`;
      s += `<circle cx="20" cy="-31" r="16.500" fill="none" stroke="#0a0c0d" stroke-width="1.600"/><circle cx="20" cy="-30.300" r="16.500" fill="none" stroke="#7c858b" stroke-opacity=".35" stroke-width=".8"/>`;
      s += `<circle cx="20" cy="-31" r="5" fill="#050607"/><path d="M15.200 -29.500 A5 5 0 0 0 24.800 -29.500" stroke="#8b949a" stroke-opacity=".6" fill="none"/><path d="M4 -43 A20.500 20.500 0 0 1 15 -51" stroke="#fff" stroke-opacity=".35" stroke-width="2.200" stroke-linecap="round" fill="none"/>`;
      s += `<text x="3.500" y="-14" class="buzz-sign">+</text><text x="20" y="-39.500" class="buzz-kind">${isActive(comp) ? 'ACTIVO' : 'PASIVO'}</text>`;
      if (on) s += `<g class="sound-waves"><path d="M46 -42 q7 11 0 22"/><path d="M52 -48 q11 17 0 34"/><path d="M-6 -42 q-7 11 0 22"/><path d="M-12 -48 q-11 17 0 34"/></g>`;
      return s;
    },
    stamp(comp, ctx) {
      if (isActive(comp)) ctx.D(ctx.node('p'), ctx.node('n'), 1.5, 180, 'b');
      else ctx.R(ctx.node('p'), ctx.node('n'), 300, 'b');
    },
    evaluate(comp, r, events) {
      if (!r.powered) return {};
      const v = r.voltage('p') - r.voltage('n');
      const i = Math.abs(r.current('b'));
      const sig = r.signal('p', 'n');
      if (isActive(comp)) {
        if (v < -2) {
          events.push({
            level: 'info', key: 'buzz-rev-' + comp.id, compId: comp.id, title: 'El zumbador está al revés',
            text: 'El zumbador activo solo suena en un sentido.', tip: 'La pata + va al pin de la placa y la − a GND.',
          });
        }
        return { voltage: v, sound: i > 0.004 ? { freq: 2300 } : null };
      }
      if (sig && sig.freq && Math.abs(v) > 1) return { voltage: v, sound: { freq: sig.freq } };
      if (Math.abs(v) > 3) {
        events.push({
          level: 'info', key: 'buzz-dc-' + comp.id, compId: comp.id, title: 'El zumbador pasivo no suena solo',
          text: 'Recibe 5V fijos, pero el zumbador pasivo necesita una señal que suba y baje muy rápido.',
          tip: 'Usa tone(pin, 440); en el código, o cambia el tipo a "Activo".',
        });
      }
      return { voltage: v, sound: null };
    },
    describe(comp, live) {
      let s = `Zumbador ${isActive(comp) ? 'activo: suena al recibir 5V' : 'pasivo: suena con tone(pin, frecuencia)'}.`;
      if (live && live.sound) s += `\nSonando a ${Math.round(live.sound.freq)} Hz`;
      return s;
    },
  });
})();
