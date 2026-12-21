/* Ficha: protoboard de 30 columnas (como la del kit). */
(function () {
  'use strict';
  const C = window.Chispa;

  const P = 20, X0 = 30, COLS = 30, W = 640, H = 368;
  const ROWS = [
    ['tn', 24], ['tp', 44],
    ['a', 84], ['b', 104], ['c', 124], ['d', 144], ['e', 164],
    ['f', 204], ['g', 224], ['h', 244], ['i', 264], ['j', 284],
    ['bp', 324], ['bn', 344],
  ];
  const TOP_HALF = ['a', 'b', 'c', 'd', 'e'];
  const BOT_HALF = ['f', 'g', 'h', 'i', 'j'];
  const RAIL_NAMES = {
    tn: 'Riel − de arriba (azul): toda la fila está conectada. Úsalo para GND.',
    tp: 'Riel + de arriba (rojo): toda la fila está conectada. Úsalo para 5V.',
    bp: 'Riel + de abajo (rojo): toda la fila está conectada. Úsalo para 5V.',
    bn: 'Riel − de abajo (azul): toda la fila está conectada. Úsalo para GND.',
  };

  function label(row, col) {
    if (RAIL_NAMES[row]) return RAIL_NAMES[row];
    const half = TOP_HALF.includes(row) ? 'a–e' : 'f–j';
    return `Hoyo ${row}${col}: conectado con los hoyos ${half} de la columna ${col}`;
  }

  C.registerComponent({
    type: 'breadboard',
    name: 'Protoboard',
    fixed: true,
    staticPins: true,
    pinShape: 'hole',
    bounds: { x: 0, y: 0, w: W, h: H },
    pins() {
      const out = [];
      for (const [row, y] of ROWS) {
        for (let c = 0; c < COLS; c++) out.push({ id: row + (c + 1), x: X0 + c * P, y, label: label(row, c + 1) });
      }
      return out;
    },
    groups() {
      const g = [];
      for (let c = 1; c <= COLS; c++) {
        g.push(TOP_HALF.map((r) => r + c));
        g.push(BOT_HALF.map((r) => r + c));
      }
      for (const rail of ['tn', 'tp', 'bp', 'bn']) g.push(Array.from({ length: COLS }, (_, i) => rail + (i + 1)));
      return g;
    },
    render() {
      let s = `<rect x="0" y="0" width="${W}" height="${H}" rx="9" fill="url(#bb-base)" stroke="#d2cabb" stroke-width="1.5" filter="url(#drop)"/>`;
      s += `<rect x="6" y="4" width="${W - 12}" height="60" rx="5" fill="#f6f2ea" stroke="#e7e1d5"/>`;
      s += `<rect x="6" y="${H - 64}" width="${W - 12}" height="60" rx="5" fill="#f6f2ea" stroke="#e7e1d5"/>`;
      s += `<rect x="6" y="178" width="${W - 12}" height="12" rx="3" fill="url(#bb-gap)"/>`;
      const line = (y, color) => `<line x1="${X0 - 8}" y1="${y}" x2="${X0 + (COLS - 1) * P + 8}" y2="${y}" stroke="${color}" stroke-width="2"/>`;
      s += line(10, '#2f6fd6') + line(58, '#d63a2f') + line(310, '#d63a2f') + line(358, '#2f6fd6');
      const sign = (y, t, color) => `<text x="12" y="${y + 4}" class="bb-sign" fill="${color}">${t}</text><text x="${W - 12}" y="${y + 4}" class="bb-sign" fill="${color}">${t}</text>`;
      s += sign(24, '−', '#2f6fd6') + sign(44, '+', '#d63a2f') + sign(324, '+', '#d63a2f') + sign(344, '−', '#2f6fd6');
      for (let c = 0; c < COLS; c++) {
        const x = X0 + c * P;
        s += `<text x="${x}" y="72" class="bb-num">${c + 1}</text><text x="${x}" y="301" class="bb-num">${c + 1}</text>`;
      }
      for (const [row, y] of ROWS) {
        if (row.length > 1) continue;
        s += `<text x="12" y="${y + 3}" class="bb-letter">${row}</text><text x="${W - 12}" y="${y + 3}" class="bb-letter">${row}</text>`;
      }
      return s;
    },
  });

  C.BB = {
    P, X0, ROWS,
    /* Posición del hoyo dentro de la protoboard (sin sumar su ubicación). */
    local(row, col) {
      const r = ROWS.find((x) => x[0] === row);
      return { x: X0 + (col - 1) * P, y: r[1] };
    },
  };
})();
