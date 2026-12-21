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

  function render(comp) {
    const b = C.board;
    const dmg = (comp.damage && comp.damage.pins) || {};
    const lOn = b.isHigh(13) && !dmg[13];
    const on = b.powered;
    const fs = (t) => (t.length > 3 ? 6 : 8);
    let s = '';
    // Conector USB (metálico) y jack de alimentación
    s += `<rect x="-18" y="38" width="62" height="56" rx="3" fill="url(#metal)" stroke="#858c94"/>`;
    s += `<rect x="-12" y="46" width="14" height="40" rx="2" fill="#9aa1a9" opacity=".6"/>`;
    s += `<rect x="-14" y="156" width="56" height="52" rx="5" fill="url(#jack)"/><circle cx="2" cy="182" r="9" fill="#0c0d0f" stroke="#3d4046"/><circle cx="2" cy="182" r="3" fill="#8f969e"/>`;
    // Placa
    s += `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="url(#board)" stroke="#0b4a54" stroke-width="2" filter="url(#drop)"/>`;
    s += `<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="7" fill="none" stroke="#ffffff" stroke-opacity=".12"/>`;
    for (const [x, y] of [[16, 236], [388, 236], [388, 62], [36, 112]]) {
      s += `<circle cx="${x}" cy="${y}" r="6" fill="#f3f0e9" stroke="#d9b45a" stroke-width="2.2"/>`;
    }
    // Pistas decorativas
    s += `<path d="M110 48 C140 70 160 100 175 140 M150 48 C170 80 200 100 220 130 M300 48 C300 80 290 100 290 130 M340 196 C330 210 300 214 280 220" stroke="#5fb3bf" stroke-opacity=".25" stroke-width="2" fill="none"/>`;
    // Regletas de pines
    s += `<rect x="58" y="6" width="${W - 62}" height="24" rx="3" fill="#17181b"/>`;
    s += `<rect x="98" y="${BOT_Y - 12}" width="${W - 102}" height="24" rx="3" fill="#17181b"/>`;
    s += `<rect x="225" y="8" width="2" height="20" fill="#14707e"/><rect x="255" y="${BOT_Y - 10}" width="2" height="20" fill="#14707e"/>`;
    // ICSP
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) s += `<rect x="${352 + j * 9}" y="${118 + i * 9}" width="6" height="6" rx="1" fill="#17181b" stroke="#c9a24a" stroke-width=".8"/>`;
    s += `<text x="361" y="152" class="pin-text" font-size="6">ICSP</text>`;
    // Chip principal
    s += `<rect x="175" y="138" width="168" height="44" rx="3" fill="url(#chip)" filter="url(#drop-sm)"/>`;
    for (let i = 0; i < 14; i++) {
      s += `<rect x="${180 + i * 11.6}" y="132" width="5" height="6" fill="url(#metal)"/>`;
      s += `<rect x="${180 + i * 11.6}" y="182" width="5" height="6" fill="url(#metal)"/>`;
    }
    s += `<circle cx="184" cy="160" r="3" fill="#0f1012"/><text x="262" y="164" class="chip-text">ATMEGA328P</text>`;
    // Cristal, condensadores y regulador
    s += `<rect x="128" y="148" width="30" height="13" rx="6.5" fill="url(#metal)" stroke="#7d848c"/><text x="143" y="157.5" class="chip-text" font-size="6" fill="#555">16.000</text>`;
    s += `<circle cx="84" cy="128" r="9" fill="url(#metal)" stroke="#7d848c"/><circle cx="84" cy="128" r="5" fill="none" stroke="#7d848c"/>`;
    s += `<circle cx="106" cy="128" r="9" fill="url(#metal)" stroke="#7d848c"/><circle cx="106" cy="128" r="5" fill="none" stroke="#7d848c"/>`;
    s += `<rect x="62" y="150" width="34" height="22" rx="2" fill="url(#chip)"/><rect x="66" y="172" width="26" height="6" fill="url(#metal)"/>`;
    // Rótulos
    s += `<text x="252" y="96" class="board-title">UNO</text><text x="252" y="112" class="board-sub">R3 · compatible · 5 V</text>`;
    for (const [, x, t] of TOP) s += `<text x="${x}" y="${TOP_Y + 22}" class="pin-text" font-size="${fs(t)}">${t}</text>`;
    for (const [, x, t] of BOTTOM) s += `<text x="${x}" y="${BOT_Y - 16}" class="pin-text" font-size="${fs(t)}">${t}</text>`;
    s += `<text x="${W - 80}" y="${BOT_Y - 28}" class="pin-label-group">ENTRADAS ANALÓGICAS</text>`;
    s += `<text x="165" y="${BOT_Y - 28}" class="pin-label-group">ALIMENTACIÓN</text>`;
    s += `<text x="${W - 110}" y="${TOP_Y + 34}" class="pin-label-group">DIGITALES (~ = PWM)</text>`;
    // LEDs de la placa
    const led = (x, y, color, lit, label) =>
      `<rect x="${x}" y="${y}" width="10" height="6" rx="1.5" fill="${lit ? color : '#2f4a4f'}" stroke="rgba(0,0,0,.3)" ${lit ? 'filter="url(#glow)"' : ''}/>` +
      `<text x="${x + 18}" y="${y + 6}" class="pin-text" font-size="7" text-anchor="start">${label}</text>`;
    s += led(60, 52, '#ffb300', lOn, 'L');
    s += led(60, 66, '#ffb300', on && b.serialActive, 'TX');
    s += led(60, 80, '#ffb300', false, 'RX');
    s += led(330, 92, '#5cff6b', on, 'ON');
    // Botón reset
    s += `<rect x="20" y="10" width="24" height="24" rx="3" fill="url(#metal)" stroke="#7d848c"/><circle cx="32" cy="22" r="7.5" fill="url(#btn-cap)"/><text x="32" y="44" class="pin-text" font-size="6">RESET</text>`;
    // Pines dañados
    for (const n of Object.keys(dmg)) {
      const id = C.PIN.id(Number(n));
      const p = TOP.find((t) => t[0] === id) || BOTTOM.find((t) => t[0] === id);
      if (!p) continue;
      const y = TOP.includes(p) ? TOP_Y : BOT_Y;
      s += `<g class="burn-mark"><circle cx="${p[1]}" cy="${y}" r="9" fill="rgba(40,30,25,.65)"/><text x="${p[1]}" y="${y + 4}" class="burn-x">✕</text></g>`;
    }
    if (b.fault === 'short') {
      s += `<rect x="120" y="60" width="200" height="34" rx="6" fill="rgba(180,30,30,.9)"/><text x="220" y="82" class="fault-text">APAGADA POR CORTOCIRCUITO</text>`;
    }
    return s;
  }

  C.registerComponent({
    type: 'uno',
    name: 'Placa UNO R3',
    fixed: true,
    staticPins: true,
    dynamic: true,
    pinShape: 'header',
    bounds: { x: -16, y: 0, w: W + 16, h: H },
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
            level: 'danger', key: 'pin-burn-' + n, compId: comp.id, burned: true,
            title: `¡Se dañó el pin ${name} de la placa!`,
            text: `Salieron ${C.fmt.mA(i)} por el pin y cada pin aguanta máximo 40 mA (lo seguro es 20 mA). ` +
              `Pasa cuando el pin se conecta directo a GND, a 5V o a un LED sin resistencia.`,
            tip: 'En la vida real ese pin ya no funcionaría. Usa siempre una resistencia en serie.',
          });
        } else if (i > 0.02) {
          events.push({
            level: 'warn', key: 'pin-high-' + n, compId: comp.id,
            title: `El pin ${name} está trabajando al límite`,
            text: `Está entregando ${C.fmt.mA(i)}. Lo recomendado es máximo 20 mA por pin.`,
            tip: 'Usa una resistencia más grande (por ejemplo 220 Ω o 1 kΩ).',
          });
        }
      }
      const i5 = r.current('5V');
      if (i5 > 0.9) {
        events.push({
          level: 'danger', key: 'short-5v', compId: comp.id, action: 'short',
          title: '¡Cortocircuito! La placa se apagó',
          text: `Por el pin 5V salieron ${(i5).toFixed(1)} A: está conectado directo a GND (o casi) sin nada en medio. ` +
            'La placa tiene un fusible que corta la corriente del USB para protegerse.',
          tip: 'Revisa que ningún cable una 5V con GND, ni el riel + con el riel −.',
        });
      } else if (i5 > 0.45) {
        events.push({
          level: 'warn', key: 'high-5v', compId: comp.id,
          title: 'El pin 5V está entregando mucha corriente',
          text: `Salen ${C.fmt.mA(i5)}. Por USB la placa da máximo unos 500 mA.`,
        });
      }
      const i33 = r.current('3V3');
      if (i33 > 0.15) {
        events.push({
          level: 'danger', key: 'short-3v3', compId: comp.id,
          title: 'El pin 3.3V está sobrecargado',
          text: `Salen ${C.fmt.mA(i33)} y el pin 3.3V aguanta unos 150 mA. Puede estar en cortocircuito con GND.`,
        });
      }
      if (Math.abs(r.current('RESET')) > 0.0004) {
        events.push({ level: 'info', key: 'reset-gnd', compId: comp.id, title: 'RESET está conectado a GND', text: 'En una placa real esto la mantiene reiniciada y el programa no corre.' });
      }
      return {};
    },

    describe(comp, live, pointId) {
      return 'Placa UNO R3 (compatible). Pasa el mouse por un pin para ver qué es.';
    },
  });

  C.UNO = { TOP, BOTTOM, pinNumber };
})();
