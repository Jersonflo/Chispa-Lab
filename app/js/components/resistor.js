/* Ficha: resistencia de 1/4 W. Un solo componente; el valor se escribe en sus propiedades. */
(function () {
  'use strict';
  const C = window.Chispa;

  const BAND = ['#1b1b1b', '#7a4a21', '#d1302a', '#f07c1a', '#f2d000', '#2c9a3c', '#2f60d6', '#8a43c9', '#8c8c8c', '#f6f6f6'];
  const BAND_NAMES = ['negro', 'café', 'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'violeta', 'gris', 'blanco'];
  const GOLD = '#c9a23a', SILVER = '#c3c7cc';
  const P_MAX = 0.25; // vatios que aguanta
  const MIN_OHMS = 1, MAX_OHMS = 10e6;
  const COMMON = [100, 220, 330, 470, 1000, 2200, 4700, 10000, 100000];

  // Bandas de color: 2 cifras + multiplicador (exp puede ser -1 = dorado, -2 = plateado)
  function bands(ohms) {
    let exp = Math.floor(Math.log10(ohms)) - 1;
    let digits = Math.round(ohms / Math.pow(10, exp));
    if (digits >= 100) { digits = Math.round(digits / 10); exp += 1; }
    return [Math.floor(digits / 10), digits % 10, exp];
  }
  const multColor = (exp) => (exp === -1 ? GOLD : exp === -2 ? SILVER : BAND[Math.max(0, Math.min(9, exp))]);
  const multName = (exp) => (exp === -1 ? 'dorado' : exp === -2 ? 'plateado' : BAND_NAMES[Math.max(0, Math.min(9, exp))]);

  function bandText(ohms) {
    const [d1, d2, e] = bands(ohms);
    return `${BAND_NAMES[d1]}, ${BAND_NAMES[d2]}, ${multName(e)}`;
  }

  const BODY = 'M19 -5.5 Q18 -8.5 22.5 -8.5 H30 Q32 -6 34 -6 H46 Q48 -6 50 -8.5 H57.5 Q62 -8.5 61 -5.5 V5.5 Q62 8.5 57.5 8.5 H50 Q48 6 46 6 H34 Q32 6 30 8.5 H22.5 Q18 8.5 19 5.5 Z';

  C.registerComponent({
    type: 'resistor',
    name: 'Resistencia',
    dynamic: true,
    defaultProps: { ohms: 220 },
    editable: [{ key: 'ohms', label: 'Valor', kind: 'ohms', common: COMMON, min: MIN_OHMS, max: MAX_OHMS }],
    flowPath: () => [[0, 0], [80, 0]],
    bounds: { x: -2, y: -22, w: 84, h: 32 },
    pins() {
      return [
        { id: 'a', x: 0, y: 0, label: 'Pata de la resistencia (no tiene polaridad)' },
        { id: 'b', x: 80, y: 0, label: 'Pata de la resistencia (no tiene polaridad)' },
      ];
    },
    render(comp, live) {
      const ohms = comp.props.ohms;
      const burned = comp.damage && comp.damage.burned;
      const hot = !burned && live && live.power > P_MAX * 0.6;
      let s = C.legPath('M0 0 H20') + C.legPath('M60 0 H80');
      s += `<path d="${BODY}" filter="url(#drop-sm)" fill="${burned ? '#3a302b' : hot ? 'url(#res-hot)' : 'url(#res-body)'}"/>`;
      if (!burned) {
        const [d1, d2, m] = bands(ohms);
        s += `<rect x="23" y="-8.5" width="3.6" height="17" fill="${BAND[d1]}"/>`;
        s += `<rect x="35" y="-6" width="3.6" height="12" fill="${BAND[d2]}"/>`;
        s += `<rect x="41.5" y="-6" width="3.6" height="12" fill="${multColor(m)}"/>`;
        s += `<rect x="54" y="-8.5" width="3.6" height="17" fill="${GOLD}"/>`;
      }
      s += `<path d="${BODY}" fill="url(#cyl-shade)" stroke="#6e5528" stroke-opacity=".55" stroke-width=".6"/><path d="M23 -6.200 H29.500 M35 -4 H45 M51 -6.200 H57" stroke="#fff" stroke-opacity=".55" stroke-width="1.300" stroke-linecap="round"/>`;
      if (burned) s += C.smoke(40, -14);
      // Valor escrito (siempre derecho, aunque la resistencia esté girada)
      s += `<text x="40" y="-13" class="part-value" transform="rotate(${-(comp.rot || 0)} 40 -15)">${C.fmt.ohms(ohms)}</text>`;
      return s;
    },
    stamp(comp, ctx) {
      if (comp.damage && comp.damage.burned) return;
      ctx.R(ctx.node('a'), ctx.node('b'), comp.props.ohms, 'r');
    },
    evaluate(comp, r, events) {
      if (comp.damage && comp.damage.burned) return { burned: true };
      const i = r.current('r');
      const ohms = comp.props.ohms;
      const power = i * i * ohms;
      if (power > P_MAX * 2) {
        comp.damage = { burned: true };
        events.push({
          level: 'danger', key: 'res-burn-' + comp.id, compId: comp.id, burned: true,
          title: `¡Se quemó la resistencia de ${C.fmt.ohms(ohms)}!`,
          text: 'Pasó tanta corriente que se calentó hasta quemarse.',
          data: `Recibió ${C.fmt.W(power)}. Aguanta 250 mW.`,
          tip: 'Una resistencia muy pequeña conectada entre 5V y GND se recalienta. Usa un valor más grande.',
        });
        return { burned: true };
      }
      if (power > P_MAX) {
        events.push({
          level: 'warn', key: 'res-hot-' + comp.id, compId: comp.id,
          title: `La resistencia de ${C.fmt.ohms(ohms)} se está calentando`,
          text: `Disipa ${C.fmt.W(power)} y aguanta 0.25 W.`,
        });
      }
      return { current: r.avg('r'), power, voltage: Math.abs(r.voltage('a') - r.voltage('b')) };
    },
    describe(comp, live) {
      const ohms = C.fmt.ohms(comp.props.ohms);
      const colors = 'Colores: ' + bandText(comp.props.ohms);
      if (comp.damage && comp.damage.burned) return `Resistencia ${ohms}: QUEMADA.`;
      if (!live || live.current === undefined) return `Resistencia de ${ohms}\n${colors}\nLimita la corriente. No importa hacia qué lado se ponga.`;
      return `Resistencia ${ohms}\nCorriente: ${C.fmt.mA(live.current)}\nPotencia: ${C.fmt.W(live.power)} (aguanta 250 mW)`;
    },
  });

  C.resistor = { bands, bandText, MIN_OHMS, MAX_OHMS };
})();
