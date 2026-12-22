/* Chispa Lab · Solucionador eléctrico (análisis nodal simplificado).
 *
 * Elementos que entiende:
 *   R: resistencia entre nodos a y b            {kind:'R', a, b, g}
 *   S: fuente de voltaje v con resistencia
 *      interna hacia tierra (modelo de Norton)   {kind:'S', a, g, v}
 *   D: diodo/LED por tramos: apagado o
 *      encendido con voltaje vf y resistencia ron {kind:'D', a, b, vf, ron}
 * El nodo 0 es tierra (GND, 0 V). */
(function () {
  'use strict';
  const C = (window.Chispa = window.Chispa || {});

  const LEAK = 1e-9; // conductancia mínima para que ningún nodo quede "suelto"

  function solveLinear(A, b) {
    const n = b.length;
    for (let col = 0; col < n; col++) {
      let piv = col;
      let best = Math.abs(A[col][col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(A[r][col]);
        if (v > best) { best = v; piv = r; }
      }
      if (best < 1e-18) continue;
      if (piv !== col) {
        const t = A[col]; A[col] = A[piv]; A[piv] = t;
        const tb = b[col]; b[col] = b[piv]; b[piv] = tb;
      }
      const d = A[col][col];
      for (let r = col + 1; r < n; r++) {
        const f = A[r][col] / d;
        if (f === 0) continue;
        const rowR = A[r], rowC = A[col];
        for (let k = col; k < n; k++) rowR[k] -= f * rowC[k];
        b[r] -= f * b[col];
      }
    }
    const x = new Float64Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = b[r];
      for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
      x[r] = Math.abs(A[r][r]) < 1e-18 ? 0 : s / A[r][r];
    }
    return x;
  }

  function solve(nodeCount, elements) {
    const n = nodeCount - 1;
    const diodes = elements.filter((e) => e.kind === 'D');
    diodes.forEach((d) => { d.on = false; });
    let v = new Float64Array(nodeCount);

    for (let iter = 0; iter < 40; iter++) {
      const A = [];
      for (let i = 0; i < n; i++) { const row = new Float64Array(n); row[i] = LEAK; A.push(row); }
      const b = new Float64Array(n);
      const G = (i, j, val) => { if (i > 0 && j > 0) A[i - 1][j - 1] += val; };
      const I = (i, val) => { if (i > 0) b[i - 1] += val; };
      const stampG = (a, c, g) => { G(a, a, g); G(c, c, g); G(a, c, -g); G(c, a, -g); };

      for (const e of elements) {
        if (e.kind === 'R') stampG(e.a, e.b, e.g);
        else if (e.kind === 'S') { G(e.a, e.a, e.g); I(e.a, e.g * e.v); }
        else if (e.kind === 'D') {
          if (e.on) {
            const g = 1 / e.ron;
            stampG(e.a, e.b, g);
            I(e.a, e.vf * g);
            I(e.b, -e.vf * g);
          } else stampG(e.a, e.b, LEAK);
        }
      }
      const x = n > 0 ? solveLinear(A, b) : new Float64Array(0);
      v = new Float64Array(nodeCount);
      for (let i = 0; i < n; i++) v[i + 1] = x[i];

      // Ajusta el estado de los diodos; enciende primero el más "forzado".
      let worst = null, worstOver = 1e-6;
      let changed = false;
      for (const d of diodes) {
        const vd = v[d.a] - v[d.b];
        if (d.on && vd < d.vf - 1e-6) { d.on = false; changed = true; }
        else if (!d.on && vd - d.vf > worstOver) { worstOver = vd - d.vf; worst = d; }
      }
      if (worst) { worst.on = true; changed = true; }
      if (!changed) break;
    }

    function current(e) {
      if (e.kind === 'R') return e.g * (v[e.a] - v[e.b]);
      if (e.kind === 'S') return e.g * (e.v - v[e.a]);
      if (e.kind === 'D') return e.on ? (v[e.a] - v[e.b] - e.vf) / e.ron : 0;
      return 0;
    }

    return { v, current };
  }

  /* Devuelve el conjunto de nodos que tienen un camino conductor hacia
   * alguna fuente o hacia tierra. Un pin de entrada fuera de este conjunto
   * está "flotando". */
  function drivenNodes(nodeCount, elements) {
    const adj = Array.from({ length: nodeCount }, () => []);
    const roots = new Set([0]);
    for (const e of elements) {
      if (e.kind === 'S') roots.add(e.a);
      else if (e.kind === 'R' || (e.kind === 'D' && e.on)) { adj[e.a].push(e.b); adj[e.b].push(e.a); }
    }
    const seen = new Set(roots);
    const stack = [...roots];
    while (stack.length) {
      const k = stack.pop();
      for (const m of adj[k]) if (!seen.has(m)) { seen.add(m); stack.push(m); }
    }
    return seen;
  }

  C.solver = { solve, solveLinear, drivenNodes };
})();
