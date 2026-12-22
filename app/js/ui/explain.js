/* Chispa Lab · Cuenta en español sencillo qué hace el programa, línea por línea.
 * Los tiempos y los límites se pueden cambiar ahí mismo, sin tocar el código. */
(function () {
  'use strict';
  const C = window.Chispa;
  const esc = (s) => C.esc(s);

  function explain(code) {
    const lines = C.interpreter.stripComments(code).split('\n');
    const names = {}; // const int led = 13  →  names.led = '13'
    for (const ln of lines) { const m = ln.match(/^\s*(?:const\s+)?(?:int|byte)\s+(\w+)\s*=\s*(A[0-5]|\d+)\s*;/); if (m) names[m[1]] = m[2]; }
    const src = lines.join('\n');
    const isPin = (v) => new RegExp(`(?:pinMode|digitalWrite|digitalRead|analogRead|analogWrite|tone|attach)\\s*\\(\\s*${v}\\b`).test(src);
    const out = [];
    let depth = 0, inTable = false;

    const nm = (v) => `<b>${esc(v.trim())}</b>`;
    const pin = (v) => { v = v.trim(); return names[v] ? nm(v) : /^(\d+|A[0-5])$/.test(v) ? `el pin <b>${v}</b>` : nm(v); };
    // Número que se puede editar: guarda en qué línea y posición está
    const field = (li, text, from, kind) => {
      const at = lines[li].indexOf(text, from);
      const val = kind === 'time' ? Number(text) / 1000 : Number(text);
      return `<input type="number" step="${kind === 'time' ? 0.1 : 1}" min="${kind === 'time' ? 0 : -9999}" value="${val}" data-line="${li}" data-at="${at}" data-len="${text.length}" data-kind="${kind}" aria-label="${kind === 'time' ? 'Segundos' : 'Límite'}">`;
    };
    const cond = (li, c) => {
      const m = c.match(/^\s*([\w.]+)\s*(==|!=|<=|>=|<|>)\s*(-?[\w.]+)\s*$/);
      if (!m) return `se cumple <code>${esc(c.trim())}</code>`;
      const word = { '==': 'es igual a', '!=': 'es distinto de', '<': 'es menor que', '>': 'es mayor que', '<=': 'es máximo', '>=': 'es mínimo' }[m[2]];
      if (m[3] === 'HIGH') return `${nm(m[1])} recibe energía`;
      if (m[3] === 'LOW') return `${nm(m[1])} no recibe energía`;
      return `${nm(m[1])} ${word} ${/^\d+$/.test(m[3]) ? field(li, m[3], lines[li].indexOf(m[2]) + m[2].length, 'num') : nm(m[3])}`;
    };

    const RULES = [
      [/^#include\s*<Servo\.h>/, () => 'Trae las instrucciones para mover servomotores'],
      [/^Servo\s+(\w+)/, (m) => `${nm(m[1])} es un servomotor`],
      [/^(?:const\s+)?\w+\s+(\w+)\s*(?:\[[^\]]*\])+\s*=/, (m) => `${nm(m[1])} es una lista de valores`],
      [/^(?:const\s+)?(?:unsigned\s+)?(?:int|byte|long|float)\s+(\w+)\s*=\s*(A[0-5]|\d+)\s*;/, (m) => (isPin(m[1]) ? `${nm(m[1])} está en el pin <b>${m[2]}</b>` : `${nm(m[1])} empieza en ${m[2]}`)],
      [/^pinMode\s*\(\s*(.+?)\s*,\s*OUTPUT/, (m) => `${pin(m[1])} va a recibir órdenes de la placa`],
      [/^pinMode\s*\(\s*(.+?)\s*,\s*INPUT/, (m) => `${pin(m[1])} le va a dar información a la placa`],
      [/^Serial\.begin/, () => 'Prepara los mensajes de la placa'],
      [/^Serial\.print(?:ln)?\s*\((.*)\)\s*;/, (m) => (/^\s*["']/.test(m[1]) ? `Escribe ${esc(m[1].trim())} en los mensajes` : `Escribe el valor de ${nm(m[1] || 'una línea vacía')} en los mensajes`)],
      [/^digitalWrite\s*\(\s*(.+?)\s*,\s*(?:HIGH|1)\s*\)/, (m) => `Prende ${pin(m[1])}`, 'on'],
      [/^digitalWrite\s*\(\s*(.+?)\s*,\s*(?:LOW|0)\s*\)/, (m) => `Apaga ${pin(m[1])}`, 'off'],
      [/^digitalWrite\s*\(\s*(.+?)\s*,\s*(.+)\)\s*;/, (m) => `Prende o apaga ${pin(m[1])} según ${nm(m[2])}`],
      [/^analogWrite\s*\(\s*(.+?)\s*,\s*(.+)\)\s*;/, (m) => `Le da a ${pin(m[1])} una fuerza de ${nm(m[2])} (0 es nada, 255 es todo)`, 'on'],
      [/^delay\s*\(\s*(\d+)\s*\)/, (m, li) => `Espera ${field(li, m[1], lines[li].indexOf('delay'), 'time')} segundos`, 'wait'],
      [/^delay\s*\(\s*(.+?)\s*\)\s*;/, (m) => `Espera ${nm(m[1])} milésimas de segundo`, 'wait'],
      [/^(?:\w+\s+)?(\w+)\s*=\s*digitalRead\s*\(\s*(.+?)\s*\)/, (m) => `Mira ${pin(m[2])} y lo guarda en ${nm(m[1])}: 1 si recibe energía, 0 si no`, 'read'],
      [/^(?:\w+\s+)?(\w+)\s*=\s*analogRead\s*\(\s*(.+?)\s*\)/, (m) => `Mide ${pin(m[2])} y lo guarda en ${nm(m[1])}: un número de 0 a 1023`, 'read'],
      [/^(?:\w+\s+)?(\w+)\s*=\s*map\s*\(\s*(\w+)\s*,[^,]+,[^,]+,\s*([^,]+),\s*([^,)]+)\)/, (m) => `Pasa ${nm(m[2])} a una escala de ${esc(m[3].trim())} a ${esc(m[4].trim())} y lo guarda en ${nm(m[1])}`],
      [/^(\w+)\.attach\s*\(\s*(.+?)\s*\)/, (m) => `${nm(m[1])} está en ${pin(m[2])}`],
      [/^(\w+)\.write\s*\(\s*(.+?)\s*\)\s*;/, (m) => `Gira ${nm(m[1])} hasta ${nm(m[2])} grados`, 'on'],
      [/^tone\s*\(\s*(.+?)\s*,\s*([^,)]+)/, (m) => `Hace sonar ${pin(m[1])} con el tono ${nm(m[2])}`, 'on'],
      [/^noTone\s*\(\s*(.+?)\s*\)/, (m) => `Calla ${pin(m[1])}`, 'off'],
      [/^(?:}\s*)?else\s+if\s*\((.*)\)\s*\{?\s*$/, (m, li) => `Si no, pero ${cond(li, m[1])}:`],
      [/^(?:}\s*)?else\b/, () => 'Si no:'],
      [/^if\s*\((.*)\)\s*\{?\s*$/, (m, li) => `Si ${cond(li, m[1])}:`, 'read'],
      [/^for\s*\(\s*(?:\w+\s+)?(\w+)\s*=\s*(-?\w+)\s*;\s*\w+\s*(<=|<|>=|>)\s*(\w+)\s*;\s*([^)]*)\)/, (m) => {
        const one = /\+\+/.test(m[5]) && /^\d+$/.test(m[2] + m[4]);
        const n = Number(m[4]) - Number(m[2]) + (m[3] === '<=' ? 1 : 0);
        return one ? `Repite ${n} veces, contando con ${nm(m[1])}:` : `Repite cambiando ${nm(m[1])} de ${esc(m[2])} a ${esc(m[4])}:`;
      }],
      [/^while\s*\((.*)\)/, (m, li) => `Mientras ${cond(li, m[1])}:`],
      [/^(\w+)\s*=\s*-\s*\1\s*;/, (m) => `${nm(m[1])} cambia de dirección`],
      [/^(\w+)\s*=\s*\1\s*\+\s*(.+);/, (m) => `Le suma ${nm(m[2])} a ${nm(m[1])}`],
      [/^(\w+)\s*\+\+\s*;/, (m) => `Le suma 1 a ${nm(m[1])}`],
      [/^(?:(?:int|long|float|byte)\s+)?(\w+)\s*=\s*(.+);/, (m) => `Calcula ${nm(m[1])} con <code>${esc(m[2])}</code>`],
      [/^(\w+)\s*\((.*)\)\s*;/, (m) => `Usa la receta ${nm(m[1])}${m[2].trim() ? ` con ${nm(m[2])}` : ''}`],
    ];

    lines.forEach((raw, li) => {
      const t = raw.trim();
      const opens = (raw.match(/\{/g) || []).length, closes = (raw.match(/\}/g) || []).length;
      if (inTable) { if (/;\s*$/.test(t)) inTable = false; depth += opens - closes; return; }
      const lead = (t.match(/^}+/) || [''])[0].length;
      const level = Math.max(0, depth - lead - 1);
      const before = depth;
      depth += opens - closes;
      if (!t || /^[{}();\s]*$/.test(t)) return;
      const fn = before === 0 && t.match(/^\w+\s+(\w+)\s*\([^)]*\)\s*\{?/);
      if (fn) {
        const title = fn[1] === 'setup' ? 'Al encender, una sola vez' : fn[1] === 'loop' ? 'Después, repite sin parar' : `Receta: ${esc(fn[1])}`;
        out.push({ line: li + 1, head: title, id: fn[1] });
        return;
      }
      if (before === 0 && !out.length) out.push({ line: li + 1, head: 'Con qué trabaja', id: 'vars' });
      if (/=\s*\{/.test(t) && !/;\s*$/.test(t)) inTable = true;
      for (const [re, say, kind] of RULES) {
        const m = t.match(re);
        if (m) { out.push({ line: li + 1, level, html: say(m, li), kind }); return; }
      }
      out.push({ line: li + 1, level, html: `<code>${esc(t)}</code>` });
    });
    return out;
  }

  C.explain = {
    explain,
    box: null,
    code: null,
    init(box, onEdit, goTo) {
      this.box = box;
      box.addEventListener('change', (e) => {
        const f = e.target;
        if (!f.dataset.line) return;
        const n = Number(f.value);
        if (f.value === '' || !isFinite(n)) { this.render(this.code, true); return; }
        const lines = this.code.split('\n');
        const at = Number(f.dataset.at), text = String(Math.round(f.dataset.kind === 'time' ? Math.max(0, n) * 1000 : n));
        const ln = lines[f.dataset.line];
        lines[f.dataset.line] = ln.slice(0, at) + text + ln.slice(at + Number(f.dataset.len));
        onEdit(lines.join('\n'));
      });
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) goTo(Number(b.dataset.go)); });
    },
    render(code, force) {
      if (code === this.code && !force) return;
      this.code = code;
      const list = explain(code);
      this.box.innerHTML = list.map((s) => (s.head
        ? `<h3 class="ex-head">${s.head}</h3>`
        : `<div class="ex-row${s.kind ? ' ex-' + s.kind : ''}" data-row="${s.line}" style="--lv:${s.level}"><span>${s.html}</span><button class="ex-go" data-go="${s.line}" title="Ver esta línea en el código" aria-label="Ver la línea ${s.line} en el código">${C.icon('code')}</button></div>`)).join('');
    },
    mark(line) {
      if (line === this.now) return;
      this.now = line;
      this.box.querySelectorAll('.now').forEach((r) => r.classList.remove('now'));
      const row = line && this.box.querySelector(`[data-row="${line}"]`);
      if (row) row.classList.add('now');
    },
  };
})();
