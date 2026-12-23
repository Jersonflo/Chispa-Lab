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
    white: { name: 'Blanco', light: '#ffffff', fill: '#e6ecf1', dark: '#a9b4be', glow: '#ffdf8f', vf: 3.0 },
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
    flowPath: () => [[0, 0], [2, -9], [6, -22], [14, -22], [18, -9], [20, 0]],
    bounds: { x: -8, y: -52, w: 36, h: 55 },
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
      let s = C.legPath('M0 0 V-6 L4 -11') + C.legPath('M20 0 V-6 L16 -11');
      const dome = 'M-4 -13 V-35.500 A14 14 0 0 1 24 -35.500 V-13 Z';
      if (b > 0.02) s += `<circle cx="10" cy="-32" r="${(34 + 22 * b).toFixed(1)}" fill="url(#halo-${key})" opacity="${(0.35 + 0.65 * b).toFixed(2)}"/>`;
      // Base, con el lado plano en la pata corta
      s += `<g filter="url(#drop-sm)"><path d="M-7 -13 Q-7 -9 -3 -9 H22 V-15 H-7 Z" fill="${burned ? '#231c19' : c.dark}"/><path d="${dome}" fill="${burned ? 'url(#led-burned)' : `url(#led-${key})`}"/></g>`;
      // Lo que se ve por dentro: el yunque, el poste y el reflector
      s += `<g opacity="${burned ? 0.5 : 0.42}" fill="${burned ? '#000' : c.dark}"><path d="M3 -13 V-24 H6 V-13 Z"/><path d="M11 -13 V-22 L6.500 -28 H16.500 V-13 Z"/></g>`;
      if (b > 0.02) {
        s += `<path d="${dome}" fill="${c.glow}" opacity="${(0.5 * b).toFixed(2)}"/><ellipse cx="10" cy="-30" rx="9" ry="10" fill="#fff" opacity="${(0.85 * b).toFixed(2)}" filter="url(#soft)"/>`;
      }
      s += `<path d="${dome}" fill="url(#led-shade)"/>`;
      if (!burned) s += `<path d="M-.5 -17 V-34 Q0 -42 5.500 -45" stroke="#fff" stroke-opacity=".75" stroke-width="2.600" stroke-linecap="round" fill="none"/><path d="M21 -18 V-33" stroke="#fff" stroke-opacity=".28" stroke-width="1.400" stroke-linecap="round"/>`;
      else s += `<path d="M4 -46 L10 -37 L6 -30 L12 -22" stroke="#000" stroke-width="1.100" fill="none" opacity=".75"/>` + smoke(10, -50);
      s += `<path d="M-7 -13 H22" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/><text x="-13" y="1" class="polarity">+</text>`;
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
          text: `Le llegó ${peak > 0.038 ? `casi ${Math.round(peak / 0.02)} veces la` : 'más'} corriente ${peak > 0.038 ? 'que aguanta' : 'de la que aguanta'}.`,
          data: `Pasaron ${C.fmt.mA(peak)}. Un LED aguanta 20 mA.`,
          tip: 'Pon una resistencia de 220 Ω entre el pin y la pata larga del LED. Ella frena la corriente.',
        });
        return { burned: true };
      }
      if (peak > I_WARN) {
        events.push({
          level: 'warn', key: 'led-hot-' + comp.id, compId: comp.id,
          title: `El LED ${name} está al límite`,
          text: 'Funciona, pero se calienta y dura menos.',
          data: `Pasan ${C.fmt.mA(peak)}. Un LED aguanta 20 mA.`,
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
      if (!live || live.current === undefined) return `LED ${name}\nLa pata larga (+) va hacia el pin; la corta (−) hacia GND.`;
      return `LED ${name}\n${live.brightness > 0.05 ? 'Está prendido' : 'Está apagado'}\nCorriente: ${C.fmt.mA(live.current)} (lo ideal es de 10 a 20)`;
    },
  });

  /* Degradados que usan los LEDs (se agregan al SVG de la mesa de trabajo). */
  C.ledDefs = function () {
    let s = '';
    for (const [k, c] of Object.entries(COLORS)) {
      s += `<radialGradient id="led-${k}" cx="38%" cy="30%" r="85%"><stop offset="0" stop-color="${c.light}"/><stop offset=".45" stop-color="${c.fill}"/><stop offset="1" stop-color="${c.dark}"/></radialGradient>` +
        `<radialGradient id="halo-${k}"><stop offset=".1" stop-color="${c.glow}" stop-opacity=".75"/><stop offset=".45" stop-color="${c.glow}" stop-opacity=".28"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>`;
    }
    s += '<linearGradient id="led-shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".25" stop-color="#fff" stop-opacity=".1"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>';
    s += `<radialGradient id="led-burned" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#6b5a52"/><stop offset="1" stop-color="#1e1916"/></radialGradient>`;
    return s;
  };
})();
