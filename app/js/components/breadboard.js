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
      let s = `<g filter="url(#drop)"><rect x="0" y="5" width="${W}" height="${H}" rx="9" fill="#b9c1c4"/><rect x="0" y="0" width="${W}" height="${H}" rx="9" fill="url(#bb-base)"/></g>`;
      s += `<rect x=".6" y=".6" width="${W - 1.200}" height="${H - 1.200}" rx="8.500" fill="none" stroke="#fff" stroke-width="1.200"/><path d="M0 68 H${W} M0 ${H - 68} H${W}" stroke="#d3d9db"/><path d="M0 69 H${W} M0 ${H - 67} H${W}" stroke="#fff"/>`;
      s += `<rect x="0" y="177" width="${W}" height="14" fill="url(#bb-gap)"/>`;
      // Los hoyos que están unidos por dentro comparten fondo gris
      for (let c = 0; c < COLS; c++) s += `<rect x="${X0 + c * P - 7}" y="77" width="14" height="94" rx="5" fill="#e9edee"/><rect x="${X0 + c * P - 7}" y="197" width="14" height="94" rx="5" fill="#e9edee"/>`;
      const rail = (y, bg, color, ly) => `<rect x="${X0 - 10}" y="${y - 8}" width="${(COLS - 1) * P + 20}" height="16" rx="5" fill="${bg}"/><path d="M${X0 - 10} ${ly} H${X0 + (COLS - 1) * P + 10}" stroke="${color}" stroke-width="2.200" stroke-linecap="round"/>`;
      s += rail(24, '#e6eef9', '#2f6fd0', 10) + rail(44, '#fae9e7', '#d23b2e', 58) + rail(324, '#fae9e7', '#d23b2e', 310) + rail(344, '#e6eef9', '#2f6fd0', 358);
      const sign = (y, t, color) => `<text x="10" y="${y + 5}" class="bb-sign" fill="${color}">${t}</text><text x="${W - 10}" y="${y + 5}" class="bb-sign" fill="${color}">${t}</text>`;
      s += sign(24, '−', '#2f6fd0') + sign(44, '+', '#d23b2e') + sign(324, '+', '#d23b2e') + sign(344, '−', '#2f6fd0');
      for (let c = 0; c < COLS; c++) {
        const x = X0 + c * P;
        s += `<text x="${x}" y="75.500" class="bb-num">${c + 1}</text><text x="${x}" y="299" class="bb-num">${c + 1}</text>`;
      }
      for (const [row, y] of ROWS) {
        if (row.length > 1) continue;
        s += `<text x="12" y="${y + 3.500}" class="bb-letter">${row}</text><text x="${W - 12}" y="${y + 3.500}" class="bb-letter">${row}</text>`;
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
