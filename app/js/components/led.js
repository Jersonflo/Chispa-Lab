/* Ficha: LED de 5 mm. Un solo componente; el color se elige en sus propiedades. */
(function () {
  'use strict';
  const C = window.Chispa;

  // vf: voltaje que "consume" el LED al encenderse (depende del color)
  const COLORS = {
    red: { name: 'Rojo', light: '#ff9d92', fill: '#e2382d', dark: '#8f1810', glow: '#ff4a36', vf: 1.9 },
    orange: { name: 'Naranja', light: '#ffc28a', fill: '#f27a1a', dark: '#9a4306', glow: '#ff9a3c', vf: 2.0 },
    yellow: { name: 'Amarillo', light: '#fff3a6', fill: '#f4c80c', dark: '#9b7d00', glow: '#ffe24d', vf: 2.0 },
    green: { name: 'Verde', light: '#a6f5bd', fill: '#22b04f', dark: '#0d6329', glow: '#4dff7c', vf: 2.1 },
    blue: { name: 'Azul', light: '#a9c8ff', fill: '#2f6fe0', dark: '#163d8f', glow: '#5c9dff', vf: 3.0 },
    white: { name: 'Blanco', light: '#ffffff', fill: '#e6ecf1', dark: '#a9b4be', glow: '#ffffff', vf: 3.0 },
  };
  C.LED_COLORS = COLORS;

  const RON = 15; // resistencia interna aproximada del LED encendido (Ω)
  const I_MAX = 0.030; // por encima de esto el LED se quema
  const I_WARN = 0.022;

  const colorKey = (comp) => (COLORS[comp.props && comp.props.color] ? comp.props.color : 'red');
  const colorOf = (comp) => COLORS[colorKey(comp)];

  function smoke(x, y) {
    return `<g class="smoke"><circle cx="${x}" cy="${y}" r="5"/><circle cx="${x + 5}" cy="${y - 6}" r="4"/><circle cx="${x - 3}" cy="${y - 12}" r="6"/></g>`;
  }
  C.smoke = smoke;

  // Pata metálica con brillo
  C.legPath = (d) => `<path d="${d}" class="leg"/><path d="${d}" class="leg-shine"/>`;

  C.registerComponent({
    type: 'led',
    name: 'LED',
    dynamic: true,
    defaultProps: { color: 'red' },
    editable: [{ key: 'color', label: 'Color', kind: 'color', options: Object.keys(COLORS).map((k) => ({ value: k, label: COLORS[k].name, swatch: COLORS[k].fill })) }],
    bounds: { x: -8, y: -44, w: 36, h: 46 },
    pins() {
      return [
        { id: 'A', x: 0, y: 0, label: 'Ánodo (+): la pata larga. Va hacia el pin o hacia 5V.' },
        { id: 'K', x: 20, y: 0, label: 'Cátodo (−): la pata corta, lado plano. Va hacia GND.' },
      ];
    },
    render(comp, live) {
      const key = colorKey(comp);
      const c = COLORS[key];
      const burned = comp.damage && comp.damage.burned;
      const b = burned ? 0 : (live && live.brightness) || 0;
      let s = '';
      // Patas: el ánodo (+) tiene un doblez porque es más larga
      s += C.legPath('M0 0 V-7 L4 -12 V-21') + C.legPath('M20 0 V-21');
      if (b > 0.02) {
        s += `<circle cx="10" cy="-31" r="${(14 + 18 * b).toFixed(1)}" fill="${c.glow}" opacity="${(0.18 + 0.5 * b).toFixed(2)}" filter="url(#blur)"/>`;
      }
      const domeFill = burned ? 'url(#led-burned)' : `url(#led-${key})`;
      // Base con lado plano en el cátodo
      s += `<path d="M-1 -20 H19 V-24 H-1 Z" fill="${burned ? '#2b2421' : c.dark}" opacity=".9"/>`;
      s += `<path d="M1 -22 V-33 A9 9 0 0 1 19 -33 V-22 Z" fill="${domeFill}" fill-opacity="${burned ? 1 : (0.82 + 0.18 * b).toFixed(2)}" stroke="${burned ? '#1a1412' : c.dark}" stroke-opacity=".55" stroke-width=".8"/>`;
      // Piezas internas del LED (se ven a través del plástico)
      s += `<path d="M6 -22 V-27 H9" stroke="#000" stroke-opacity=".28" stroke-width="1.4" fill="none"/><path d="M14 -22 V-29 L11 -30" stroke="#000" stroke-opacity=".28" stroke-width="1.6" fill="none"/>`;
      if (b > 0.02) {
        s += `<path d="M1 -22 V-33 A9 9 0 0 1 19 -33 V-22 Z" fill="${c.glow}" opacity="${(0.55 * b).toFixed(2)}"/>`;
        s += `<circle cx="10" cy="-30" r="5" fill="#fff" opacity="${(0.75 * b).toFixed(2)}" filter="url(#soft)"/>`;
      }
      if (!burned) s += `<ellipse cx="5.5" cy="-33" rx="2" ry="4.5" fill="#fff" opacity=".55"/>`;
      else s += `<path d="M7 -38 L10 -31 L8 -26" stroke="#000" stroke-width=".8" fill="none" opacity=".6"/>` + smoke(10, -42);
      s += `<text x="-7" y="-6" class="polarity">+</text>`;
      return s;
    },
    stamp(comp, ctx) {
      if (comp.damage && comp.damage.burned) return;
      ctx.D(ctx.node('A'), ctx.node('K'), colorOf(comp).vf, RON, 'led');
    },
    evaluate(comp, r, events) {
      const c = colorOf(comp);
      const name = c.name.toLowerCase();
      if (comp.damage && comp.damage.burned) return { burned: true };
      const peak = r.current('led');
      const avg = r.avg('led');
      const vd = r.voltage('A') - r.voltage('K');
      if (peak > I_MAX) {
        comp.damage = { burned: true };
        events.push({
          level: 'danger', key: 'led-burn-' + comp.id, compId: comp.id, burned: true,
          title: `¡Se quemó el LED ${name}!`,
          text: `Le llegaron ${C.fmt.mA(peak)} y un LED aguanta unos 20 mA.`,
          tip: 'Pon una resistencia de 220 Ω en serie con el LED (entre el pin y la pata larga).',
        });
        return { burned: true };
      }
      if (peak > I_WARN) {
        events.push({
          level: 'warn', key: 'led-hot-' + comp.id, compId: comp.id,
          title: `El LED ${name} está al límite`,
          text: `Recibe ${C.fmt.mA(peak)}. Funciona, pero se calienta y dura menos.`,
          tip: 'Usa una resistencia un poco más grande.',
        });
      }
      if (r.powered && -vd > 1.2) {
        events.push({
          level: 'info', key: 'led-reverse-' + comp.id, compId: comp.id,
          title: `El LED ${name} está al revés`,
          text: 'Un LED solo deja pasar la corriente en un sentido, por eso no enciende.',
          tip: 'Gíralo: la pata larga (+) va hacia el pin o 5V, y la corta (−) hacia GND.',
        });
      }
      return { current: avg, peak, voltage: vd, brightness: avg > 0.0002 ? Math.min(1, 0.15 + avg / 0.011) : 0 };
    },
    describe(comp, live) {
      const name = colorOf(comp).name.toLowerCase();
      if (comp.damage && comp.damage.burned) return `LED ${name}: QUEMADO. Usa "Reemplazar dañados".`;
      if (!live || live.current === undefined) return `LED ${name}. La pata larga (+) va hacia el pin; la corta (−) hacia GND.`;
      return `LED ${name}\nCorriente: ${C.fmt.mA(live.current)} (ideal: 10–20 mA)\nVoltaje: ${C.fmt.V(live.voltage)}`;
    },
  });

  /* Degradados que usan los LEDs (se agregan al SVG de la mesa de trabajo). */
  C.ledDefs = function () {
    let s = '';
    for (const [k, c] of Object.entries(COLORS)) {
      s += `<radialGradient id="led-${k}" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="${c.light}"/><stop offset=".5" stop-color="${c.fill}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>`;
    }
    s += `<radialGradient id="led-burned" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#6b5a52"/><stop offset="1" stop-color="#1e1916"/></radialGradient>`;
    return s;
  };
})();
