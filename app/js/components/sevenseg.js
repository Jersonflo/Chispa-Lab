/* Ficha: display de 7 segmentos de 1 dígito (10 patas, cátodo o ánodo común). */
(function () {
  'use strict';
  const C = window.Chispa;
  const VF = 1.9, RON = 15, I_MAX = 0.030;
  // Patas, de izquierda a derecha, mirando el display de frente
  const TOP = ['g', 'f', 'com', 'a', 'b'];
  const BOTTOM = ['e', 'd', 'com2', 'c', 'dp'];
  const SEGS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
  const SHAPE = {
    a: 'M24 30 L28 26 H54 L58 30 L54 34 H28 Z',
    b: 'M59 31 L63 35 V54 L59 58 L55 54 V35 Z',
    c: 'M59 62 L63 66 V85 L59 89 L55 85 V66 Z',
    d: 'M24 90 L28 86 H54 L58 90 L54 94 H28 Z',
    e: 'M23 62 L27 66 V85 L23 89 L19 85 V66 Z',
    f: 'M23 31 L27 35 V54 L23 58 L19 54 V35 Z',
    g: 'M24 60 L28 56 H54 L58 60 L54 64 H28 Z',
  };
  const isAnode = (comp) => comp.props.common === 'anode';
  const burnedSegs = (comp) => (comp.damage && comp.damage.segs) || {};

  C.registerComponent({
    type: 'sevenseg',
    name: 'Display de 7 segmentos',
    dynamic: true,
    defaultProps: { common: 'cathode' },
    editable: [{
      key: 'common', label: 'Tipo', kind: 'choice',
      options: [{ value: 'cathode', label: 'Cátodo común (a GND)' }, { value: 'anode', label: 'Ánodo común (a 5V)' }],
      note: 'Cátodo común: cada segmento enciende con HIGH. Ánodo común: enciende con LOW.',
    }],
    bounds: { x: -10, y: -2, w: 100, h: 124 },
    help: 'Son 7 LEDs en forma de número. Cada segmento (a–g) necesita su propia resistencia de 220 Ω. COM va a GND.',
    pins(props) {
      const com = props.common === 'anode' ? 'COM (común): va a 5V' : 'COM (común): va a GND';
      const label = (id) => (id.startsWith('com') ? com : id === 'dp' ? 'Punto decimal' : `Segmento "${id}": con resistencia de 220 Ω a un pin`);
      return TOP.map((id, i) => ({ id, x: i * 20, y: 0, label: label(id) }))
        .concat(BOTTOM.map((id, i) => ({ id, x: i * 20, y: 120, label: label(id) })));
    },
    groups() { return [['com', 'com2']]; },
    render(comp, live) {
      const br = (live && live.br) || {};
      const dead = burnedSegs(comp);
      let s = '';
      for (let i = 0; i < 5; i++) s += C.legPath(`M${i * 20} 0 V12`) + C.legPath(`M${i * 20} 120 V108`);
      s += `<g filter="url(#drop-sm)"><rect x="-9" y="8" width="98" height="104" rx="4" fill="url(#plastic)"/></g><rect x="-5" y="12" width="90" height="96" rx="2.500" fill="#202428"/><path d="M-4 13 H84" stroke="#fff" stroke-opacity=".25"/>`;
      TOP.forEach((id, i) => { s += `<text x="${i * 20}" y="19" class="seg-label">${id.startsWith('com') ? 'COM' : id}</text>`; });
      BOTTOM.forEach((id, i) => { s += `<text x="${i * 20}" y="106" class="seg-label">${id.startsWith('com') ? 'COM' : id}</text>`; });
      for (const id of SEGS) {
        const b = br[id] || 0;
        const fill = dead[id] ? '#0c0c0d' : b > 0.02 ? '#ff3a24' : '#3d4348';
        const op = b > 0.02 ? (0.35 + 0.65 * b).toFixed(2) : 1;
        const glow = b > 0.3 ? ' filter="url(#glow)"' : '';
        s += id === 'dp' ? `<circle cx="72" cy="90" r="4" fill="${fill}" opacity="${op}"${glow}/>` : `<path d="${SHAPE[id]}" fill="${fill}" opacity="${op}"${glow}/>`;
      }
      s += '<path d="M-5 14.500 Q-5 12 -2.500 12 H52 L18 108 H-2.500 Q-5 108 -5 105.500 Z" fill="#fff" opacity=".045"/>';
      if (Object.keys(dead).length) s += C.smoke(40, 20);
      return s;
    },
    stamp(comp, ctx) {
      const dead = burnedSegs(comp);
      for (const id of SEGS) {
        if (dead[id]) continue;
        if (isAnode(comp)) ctx.D(ctx.node('com'), ctx.node(id), VF, RON, id);
        else ctx.D(ctx.node(id), ctx.node('com'), VF, RON, id);
      }
    },
    evaluate(comp, r, events) {
      const br = {};
      for (const id of SEGS) {
        if (burnedSegs(comp)[id]) continue;
        if (r.current(id) > I_MAX) {
          comp.damage = comp.damage || {};
          comp.damage.burned = true;
          (comp.damage.segs = comp.damage.segs || {})[id] = true;
          events.push({
            level: 'danger', key: 'seg-burn-' + comp.id, compId: comp.id, burned: true,
            title: `¡Se quemó el segmento "${id}" del display!`,
            text: 'Cada raya del número es un LED, y a este le llegó más corriente de la que aguanta.',
            data: `Pasaron ${C.fmt.mA(r.current(id))}. Cada segmento aguanta 20 mA.`,
            tip: 'Pon una resistencia de 220 Ω entre cada segmento y su pin.',
          });
          continue;
        }
        const avg = r.avg(id);
        if (avg > 0.0002) br[id] = Math.min(1, 0.15 + avg / 0.011);
      }
      return { br };
    },
    describe(comp, live) {
      const on = live && live.br ? Object.keys(live.br) : [];
      return `Display de 7 segmentos (${isAnode(comp) ? 'ánodo común: COM a 5V' : 'cátodo común: COM a GND'})\n` +
        (on.length ? 'Encendidos: ' + on.join(', ') : 'Cada segmento necesita su resistencia de 220 Ω.');
    },
  });
})();
