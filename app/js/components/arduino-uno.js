/* Ficha: placa UNO R3 compatible (SainSmart UNO del kit). */
(function () {
  'use strict';
  const C = window.Chispa;

  const W = 400, H = 250;
  const TOP_Y = 18, BOT_Y = 232;

  // Fila superior (pines digitales), de izquierda a derecha.
  const TOP = [
    ['AREF', 70, 'AREF'], ['GND_T', 90, 'GND'],
    ['D13', 110, '13'], ['D12', 130, '12'], ['D11', 150, '~11'], ['D10', 170, '~10'],
    ['D9', 190, '~9'], ['D8', 210, '8'],
    ['D7', 240, '7'], ['D6', 260, '~6'], ['D5', 280, '~5'], ['D4', 300, '4'],
    ['D3', 320, '~3'], ['D2', 340, '2'], ['D1', 360, 'TX→1'], ['D0', 380, 'RX←0'],
  ];
  // Fila inferior (alimentación y entradas analógicas).
  const BOTTOM = [
    ['IOREF', 110, 'IOREF'], ['RESET', 130, 'RESET'], ['3V3', 150, '3.3V'], ['5V', 170, '5V'],
    ['GND_1', 190, 'GND'], ['GND_2', 210, 'GND'], ['VIN', 230, 'VIN'],
    ['A0', 270, 'A0'], ['A1', 290, 'A1'], ['A2', 310, 'A2'], ['A3', 330, 'A3'], ['A4', 350, 'A4'], ['A5', 370, 'A5'],
  ];

  function pinNumber(id) {
    if (/^D\d+$/.test(id)) return Number(id.slice(1));
    if (/^A\d$/.test(id)) return 14 + Number(id.slice(1));
    return -1;
  }

  function pinLabel(id) {
    const n = pinNumber(id);
    if (n >= 0 && n <= 13) {
      let s = 'Pin digital ' + n;
      if (C.PIN.isPwm(n)) s += ' (~ PWM: puede variar el brillo)';
      if (n === 0 || n === 1) s += ' · también lo usa el USB para hablar con el PC';
      if (n === 13) s += ' · tiene el LED "L" de la placa';
      return s;
    }
    if (n >= 14) return 'Entrada analógica ' + id + ' (lee de 0 a 5 V)';
    return {
      AREF: 'AREF: referencia analógica (no la uses por ahora)',
      GND_T: 'GND: tierra o negativo (0 V)', GND_1: 'GND: tierra o negativo (0 V)', GND_2: 'GND: tierra o negativo (0 V)',
      IOREF: 'IOREF: indica el voltaje de la placa (5 V)', RESET: 'RESET: si lo conectas a GND, la placa se reinicia',
      '3V3': '3.3V: alimentación de 3.3 voltios (máx. 150 mA)', '5V': '5V: alimentación de 5 voltios',
      VIN: 'VIN: voltaje de entrada (con USB ≈ 4.6 V)',
    }[id] || id;
  }

  const SOURCES = { '5V': [5, 0.1], '3V3': [3.3, 1], VIN: [4.6, 1], IOREF: [5, 1], RESET: [5, 10000] };

  const EDGE = 'M9 0 H386 L395 9 V84 L400 90 V216 L395 222 V241 Q395 250 386 250 H9 Q0 250 0 241 V9 Q0 0 9 0 Z';

  /* Pistas de cobre: del chip a los pines, con dobleces de 45° como en una placa real. */
  function traces() {
    let up = '', down = '';
    TOP.slice(2).forEach(([, x], i) => {
      const cx = 335.6 - (13 - i) * 11.6, dx = cx - x;
      up += `M${x} 56 V62 L${cx.toFixed(1)} ${(62 + Math.abs(dx)).toFixed(1)} V134`;
    });
    BOTTOM.slice(7).forEach(([, x], i) => {
      const cx = 270 + i * 11.6 - 6, dx = Math.abs(cx - x);
      down += `M${cx.toFixed(1)} 186 V${(206 - dx * 0.5).toFixed(1)} L${x} ${(206 + dx * 0.2).toFixed(1)}`;
    });
    return `<path d="${up}${down}M60 178 V198 H150 V212M96 168 H118 V198M30 100 V130 H52 V150" stroke="#3aa3b6" stroke-opacity=".38" stroke-width="1.7" fill="none" stroke-linejoin="round"/>`;
  }

  function render(comp) {
    const b = C.board;
    const dmg = (comp.damage && comp.damage.pins) || {};
    const lOn = b.isHigh(13) && !dmg[13];
    const on = b.powered;
    const fs = (t) => (t.length > 3 ? 6 : t === 'GND' ? 7.8 : 10);
    let s = '';
    // Tarjeta: canto oscuro, cara brillante y borde claro
    s += `<g filter="url(#drop)"><path d="${EDGE}" transform="translate(0 4)" fill="#04323e"/><path d="${EDGE}" fill="url(#board)"/></g>`;
    s += `<path d="${EDGE}" fill="none" stroke="#8fe0ee" stroke-opacity=".28" stroke-width="1.2"/>` + traces();
    for (const [x, y] of [[20, 236], [384, 232], [386, 62], [40, 112]]) {
      if (y === 232) continue;
      s += `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="#cfeef4" stroke-opacity=".5" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="6.2" fill="url(#gold)"/><circle cx="${x}" cy="${y}" r="4.2" fill="#dfe4e5"/><path d="M${x - 4.2} ${y} A4.2 4.2 0 0 1 ${x + 4.2} ${y}" fill="#9aa3a7"/>`;
    }
    // USB metálico
    s += `<g filter="url(#drop-sm)"><rect x="-22" y="40" width="66" height="54" rx="2.5" fill="url(#steel)"/></g><rect x="-22" y="40" width="7" height="54" rx="2" fill="#7e888e"/><path d="M-10 53 H36 M-10 81 H36" stroke="#7f888e" stroke-width="1"/><path d="M-10 54.200 H36 M-10 82.200 H36" stroke="#fff" stroke-opacity=".7"/><rect x="2" y="60" width="16" height="5" rx="1" fill="#6f787e"/><rect x="2" y="70" width="16" height="5" rx="1" fill="#6f787e"/><rect x="44" y="48" width="3" height="6" fill="url(#gold)"/><rect x="44" y="80" width="3" height="6" fill="url(#gold)"/>`;
    // Entrada de corriente (jack)
    s += `<g filter="url(#drop-sm)"><rect x="-16" y="158" width="62" height="50" rx="4" fill="url(#jack)"/></g><rect x="-16" y="158" width="13" height="50" rx="4" fill="#0c0e10"/><path d="M-2 158 V208" stroke="#565d63" stroke-width="1"/><path d="M4 166 H42" stroke="#fff" stroke-opacity=".22" stroke-width="2" stroke-linecap="round"/>`;
    // Regletas de pines
    const strip = (x, y, w) => `<g filter="url(#drop-sm)"><rect x="${x}" y="${y}" width="${w}" height="22" rx="1.500" fill="#1a1d20"/></g><path d="M${x + 1} ${y + 1} H${x + w - 1}" stroke="#5a6167" stroke-width="1"/>`;
    s += strip(59, 7, 162) + strip(229, 7, 162) + strip(99, BOT_Y - 11, 142) + strip(259, BOT_Y - 11, 122);
    // Conector ICSP
    s += `<rect x="350" y="114" width="21" height="32" rx="1.500" fill="none" stroke="#dff3f7" stroke-opacity=".8" stroke-width=".8"/>`;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) s += `<rect x="${352 + j * 9}" y="${117 + i * 9.500}" width="8" height="8" rx="1" fill="#15181a"/><circle cx="${356 + j * 9}" cy="${121 + i * 9.500}" r="1.900" fill="url(#gold)"/>`;
    s += `<text x="360.500" y="155" class="pin-text" font-size="6">ICSP</text>`;
    // Chip principal sobre su base
    s += `<g filter="url(#drop-sm)">`;
    for (let i = 0; i < 14; i++) s += `<path d="M${182.300 + i * 11.6} 133 h5 v9 h-5z M${182.300 + i * 11.6} 179 h5 v9 h-5z" fill="url(#steel)"/>`;
    s += `<rect x="176" y="139" width="168" height="43" rx="2" fill="url(#chip)"/></g><rect x="176" y="139" width="168" height="43" rx="2" fill="none" stroke="#6b7278" stroke-opacity=".5" stroke-width=".7"/>`;
    s += `<path d="M176 154 A6.500 6.500 0 0 1 176 167 Z" fill="#0d0f11"/><circle cx="186" cy="174" r="2.200" fill="#0d0f11"/><text x="264" y="159" class="chip-text">ATMEGA328P</text><text x="264" y="171" class="chip-text" font-size="6.500" opacity=".7">CEREBRO DE LA PLACA</text>`;
    // Chip del USB
    for (let i = 0; i < 6; i++) s += `<path d="M${108.500 + i * 4} 73 v31 M103 ${78.500 + i * 4} h31" stroke="#c3cace" stroke-width="1.300"/>`;
    s += `<rect x="106" y="76" width="25" height="25" rx="1.500" fill="url(#chip)"/><circle cx="110.500" cy="80.500" r="1.300" fill="#0b0d0e"/>`;
    // Condensadores, cristal y regulador
    for (const x of [84, 108]) s += `<g filter="url(#drop-sm)"><rect x="${x - 10}" y="119" width="20" height="20" rx="3" fill="#15181a"/><circle cx="${x}" cy="129" r="9.300" fill="url(#steel-top)"/></g><path d="M${x + 3.500} 120.500 A9.300 9.300 0 0 1 ${x + 3.500} 137.500 Z" fill="#23282c"/><text x="${x - 3}" y="131.500" font-size="5.500" text-anchor="middle" fill="#4b5359" font-weight="700">47</text>`;
    s += `<g filter="url(#drop-sm)"><rect x="126" y="147" width="36" height="14" rx="7" fill="url(#steel)"/></g><rect x="129.500" y="149.500" width="29" height="9" rx="4.500" fill="none" stroke="#8b949a" stroke-width=".7"/><text x="144" y="156.500" font-size="5.500" text-anchor="middle" fill="#535c62" font-weight="600">16.000</text>`;
    s += `<g filter="url(#drop-sm)"><rect x="62" y="148" width="36" height="8" rx="1" fill="url(#steel)"/><rect x="62" y="154" width="36" height="21" rx="1.500" fill="url(#chip)"/><path d="M66 175 h5 v7 h-5z M77.500 175 h5 v7 h-5z M89 175 h5 v7 h-5z" fill="url(#steel)"/></g>`;
    // Piezas diminutas (dan escala)
    for (const [x, y, c] of [[140, 84, '#c9a46a'], [140, 92, '#c9a46a'], [152, 176, '#2a2e32'], [122, 176, '#c9a46a'], [64, 98, '#2a2e32'], [76, 98, '#c9a46a']]) s += `<rect x="${x}" y="${y}" width="9" height="4.600" rx=".6" fill="${c}"/><path d="M${x} ${y} h2 v4.600 h-2z M${x + 7} ${y} h2 v4.600 h-2z" fill="#dfe4e6"/>`;
    // Rótulos
    s += `<text x="262" y="97" class="board-title">UNO</text><text x="262" y="111" class="board-sub">R3 compatible</text>`;
    for (const [, x, t] of TOP) s += `<text x="${x}" y="${TOP_Y + 22.500}" class="pin-text" font-size="${fs(t)}">${t}</text>`;
    for (const [, x, t] of BOTTOM) s += `<text x="${x}" y="${BOT_Y - 15}" class="pin-text" font-size="${fs(t)}">${t}</text>`;
    // Luces de la placa
    const led = (x, y, color, lit, label) =>
      (lit ? `<circle cx="${x + 5}" cy="${y + 3}" r="11" fill="${color}" opacity=".35" filter="url(#soft)"/>` : '') +
      `<rect x="${x}" y="${y}" width="11" height="6" rx="1" fill="#e9edee"/><rect x="${x + 2.200}" y="${y}" width="6.600" height="6" fill="${lit ? color : '#b9c8b0'}"/>` +
      `<text x="${x + 15}" y="${y + 6}" class="pin-text" font-size="7" style="text-anchor:start">${label}</text>`;
    s += led(58, 54, '#ffb300', lOn, 'L') + led(58, 67, '#ffb300', on && b.serialActive, 'TX') + led(58, 80, '#ffb300', false, 'RX') + led(328, 92, '#4be066', on, 'ON');
    // Botón de reinicio
    s += `<g filter="url(#drop-sm)"><rect x="17" y="8" width="26" height="24" rx="2.500" fill="url(#steel)"/></g><circle cx="30" cy="20" r="7.600" fill="url(#btn-cap)" stroke="#6d1a12" stroke-width=".6"/><text x="30" y="40" class="pin-text" font-size="6">RESET</text>`;
    // Pines dañados
    for (const n of Object.keys(dmg)) {
      const id = C.PIN.id(Number(n));
      const p = TOP.find((t) => t[0] === id) || BOTTOM.find((t) => t[0] === id);
      if (!p) continue;
      const y = TOP.includes(p) ? TOP_Y : BOT_Y;
      s += `<g class="burn-mark"><circle cx="${p[1]}" cy="${y}" r="10" fill="#1c1310" opacity=".8" filter="url(#soft)"/><text x="${p[1]}" y="${y + 4}" class="burn-x">✕</text></g>`;
    }
    if (b.fault === 'short') s += `<rect x="142" y="80" width="190" height="34" rx="8" fill="#b3261e"/><text x="237" y="101" class="fault-text">SE APAGÓ PARA PROTEGERSE</text>`;
    return s;
  }

  C.registerComponent({
    type: 'uno',
    name: 'Placa UNO R3',
    fixed: true,
    staticPins: true,
    dynamic: true,
    pinShape: 'header',
    bounds: { x: -22, y: 0, w: W + 22, h: H + 4 },
    pins() {
      const out = [];
      for (const [id, x] of TOP) out.push({ id, x, y: TOP_Y, label: pinLabel(id) });
      for (const [id, x] of BOTTOM) out.push({ id, x, y: BOT_Y, label: pinLabel(id) });
      return out;
    },
    groups() { return [['GND_T', 'GND_1', 'GND_2']]; },
    render,

    stamp(comp, ctx) {
      const b = ctx.board;
      if (!b.powered) return;
      const dmg = (comp.damage && comp.damage.pins) || {};
      for (let n = 0; n < C.PIN.COUNT; n++) {
        if (dmg[n]) continue;
        const p = b.pins[n];
        const node = ctx.node(C.PIN.id(n));
        if (p.mode === 'OUTPUT') {
          let high = p.pwm != null ? p.pwm > 0 : !!p.value;
          if (ctx.pwmLow === n) high = false;
          ctx.S(node, high ? 5 : 0, 25, 'pin' + n);
        } else if (p.mode === 'INPUT_PULLUP' || (p.mode === 'INPUT' && p.value)) {
          ctx.S(node, 5, 35000, 'pull' + n);
        }
      }
      for (const id in SOURCES) ctx.S(ctx.node(id), SOURCES[id][0], SOURCES[id][1], id);
    },

    evaluate(comp, r, events) {
      if (!r.powered) return {};
      comp.damage = comp.damage || {};
      const dmg = (comp.damage.pins = comp.damage.pins || {});
      for (let n = 0; n < C.PIN.COUNT; n++) {
        if (dmg[n] || r.board.pins[n].mode !== 'OUTPUT') continue;
        const i = Math.abs(r.current('pin' + n));
        const name = C.PIN.label(n);
        if (i > 0.04) {
          dmg[n] = true;
          events.push({
            level: 'danger', key: 'pin-burn-' + n, compId: comp.id, point: 'uno:' + C.PIN.id(n), burned: true,
            title: `¡Se dañó el pin ${name} de la placa!`,
            text: 'Salió demasiada corriente porque nada la frenaba. En la vida real ese pin ya no serviría más.',
            data: `Pasaron ${C.fmt.mA(i)}. Un pin aguanta 40 mA.`,
            tip: 'Pon siempre una resistencia en el camino.',
          });
        } else if (i > 0.02) {
          events.push({
            level: 'warn', key: 'pin-high-' + n, compId: comp.id, point: 'uno:' + C.PIN.id(n),
            title: `El pin ${name} está trabajando al límite`,
            text: 'Funciona, pero está haciendo más esfuerzo del recomendado.',
            data: `Pasan ${C.fmt.mA(i)}. Lo recomendado son 20 mA.`,
            tip: 'Usa una resistencia más grande (por ejemplo 220 Ω o 1 kΩ).',
          });
        }
      }
      const i5 = r.current('5V');
      if (i5 > 0.9) {
        events.push({
          level: 'danger', key: 'short-5v', compId: comp.id, point: 'uno:5V', action: 'short',
          title: '¡Cortocircuito! La placa se apagó',
          text: 'La energía (5V) quedó unida directo con el regreso (GND). La placa se apagó sola para protegerse.',
          tip: 'Revisa que ningún cable una 5V con GND, ni el riel + con el riel −.',
        });
      } else if (i5 > 0.45) {
        events.push({
          level: 'warn', key: 'high-5v', compId: comp.id, point: 'uno:5V',
          title: 'El pin 5V está entregando mucha corriente',
          text: `Salen ${C.fmt.mA(i5)}. Por USB la placa da máximo unos 500 mA.`,
        });
      }
      const i33 = r.current('3V3');
      if (i33 > 0.15) {
        events.push({
          level: 'danger', key: 'short-3v3', compId: comp.id, point: 'uno:3V3',
          title: 'El pin 3.3V está sobrecargado',
          text: `Salen ${C.fmt.mA(i33)} y el pin 3.3V aguanta unos 150 mA. Puede estar en cortocircuito con GND.`,
        });
      }
      if (Math.abs(r.current('RESET')) > 0.0004) {
        events.push({ level: 'info', key: 'reset-gnd', compId: comp.id, point: 'uno:RESET', title: 'RESET está conectado a GND', text: 'En una placa real esto la mantiene reiniciada y el programa no corre.' });
      }
      return {};
    },

    describe(comp, live, pointId) {
      return 'Placa UNO R3 (compatible). Pasa el mouse por un pin para ver qué es.';
    },
  });

  C.UNO = { TOP, BOTTOM, pinNumber };
})();
