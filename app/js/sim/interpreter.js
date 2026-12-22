/* Chispa Lab · Intérprete del lenguaje Arduino (un subconjunto de C/C++).
 *
 * Convierte el código del usuario a JavaScript y lo ejecuta paso a paso.
 * Antes revisa errores típicos de principiante (punto y coma, llaves,
 * mayúsculas) y los explica en español con el número de línea. */
(function () {
  'use strict';
  const C = (window.Chispa = window.Chispa || {});

  const TYPE_WORDS = 'void|int|long|float|double|bool|boolean|byte|char|word|short|String|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t|unsigned';
  const INT_TYPES = new Set(['int', 'long', 'byte', 'short', 'word', 'unsigned', 'uint8_t', 'uint16_t', 'uint32_t', 'int8_t', 'int16_t', 'int32_t', 'size_t', 'char']);

  const KNOWN = [
    'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'delayMicroseconds',
    'millis', 'micros', 'Serial', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN',
    'setup', 'loop', 'map', 'constrain', 'random', 'randomSeed', 'println', 'print', 'begin',
    'void', 'int', 'float', 'boolean', 'String', 'true', 'false', 'if', 'else', 'for', 'while', 'return',
  ];
  const KNOWN_LC = new Map(KNOWN.map((k) => [k.toLowerCase(), k]));

  class ChispaError extends Error {
    constructor(msg, line) { super(msg); this.line = line; this.chispa = true; }
  }
  const STOP = { stop: true };

  /* ---------- Limpieza del texto ---------- */

  // Quita comentarios conservando los saltos de línea (para que los números de línea coincidan).
  function stripComments(src) {
    let out = '';
    let i = 0;
    const n = src.length;
    while (i < n) {
      const ch = src[i], nx = src[i + 1];
      if (ch === '"' || ch === "'") {
        const q = ch;
        out += ch; i++;
        while (i < n && src[i] !== q && src[i] !== '\n') {
          if (src[i] === '\\' && i + 1 < n) { out += src[i] + src[i + 1]; i += 2; continue; }
          out += src[i++];
        }
        if (i < n && src[i] === q) out += src[i++];
      } else if (ch === '/' && nx === '/') {
        while (i < n && src[i] !== '\n') { out += ' '; i++; }
      } else if (ch === '/' && nx === '*') {
        out += '  '; i += 2;
        while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; }
        if (i < n) { out += '  '; i += 2; }
      } else { out += ch; i++; }
    }
    return out;
  }

  // Reemplaza el contenido de los textos "..." por guiones bajos (misma longitud).
  function maskStrings(s) {
    return s.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => m[0] + '_'.repeat(m.length - 2) + m[0]);
  }

  /* ---------- Revisión de errores de principiante ---------- */

  function check(clean) {
    const errors = [];
    const masked = maskStrings(clean);
    const lines = masked.split('\n');

    // Llaves y paréntesis. También anota, para cada línea, si termina
    // dentro de un paréntesis o de una lista de valores { 1, 2, 3 }.
    const stack = [];
    const pairs = { ')': '(', '}': '{', ']': '[' };
    const names = { '(': 'paréntesis', '{': 'llave', '[': 'corchete' };
    const closeOf = { '(': ')', '{': '}', '[': ']' };
    const insideList = [];
    let prevChar = '';
    lines.forEach((ln, li) => {
      for (const ch of ln) {
        if (ch === '(' || ch === '[') stack.push({ ch, line: li + 1, list: true });
        else if (ch === '{') stack.push({ ch, line: li + 1, list: prevChar === '=' || prevChar === ',' || prevChar === '{' });
        else if (pairs[ch]) {
          const top = stack.pop();
          if (!top) errors.push({ line: li + 1, msg: `Sobra un "${ch}": no hay nada abierto que cerrar.` });
          else if (top.ch !== pairs[ch]) errors.push({ line: li + 1, msg: `Se cerró con "${ch}" pero se esperaba "${closeOf[top.ch]}" (se abrió en la línea ${top.line}).` });
        }
        if (!/\s/.test(ch)) prevChar = ch;
      }
      insideList[li] = stack.length > 0 && stack[stack.length - 1].list;
    });
    for (const open of stack) errors.push({ line: open.line, msg: `Falta cerrar ${names[open.ch] === 'llave' ? 'una llave' : 'un ' + names[open.ch]} "${closeOf[open.ch]}" que se abrió aquí.` });

    // Punto y coma
    const nextNonBlank = (i) => { for (let k = i + 1; k < lines.length; k++) if (lines[k].trim()) return lines[k].trim(); return ''; };
    lines.forEach((ln, li) => {
      const t = ln.trim();
      if (!t || t.startsWith('#') || insideList[li]) return;
      if (/[;{}(\[,:]$/.test(t)) return;
      if (/(&&|\|\||[+\-*/%=<>!?&|^])$/.test(t)) return;
      if (/^(if|else|for|while|switch|do)\b/.test(t) || /^}\s*else\b/.test(t)) return;
      if (/^(case\b|default\b)/.test(t)) return;
      if (/^[{]/.test(nextNonBlank(li))) return;
      if (/^[.?:+\-*/%&|]/.test(nextNonBlank(li))) return;
      errors.push({ line: li + 1, msg: 'Falta el punto y coma ";" al final de esta línea.' });
    });

    // Mayúsculas/minúsculas en palabras conocidas
    lines.forEach((ln, li) => {
      const words = ln.match(/[A-Za-z_]\w*/g) || [];
      for (const w of words) {
        const k = KNOWN_LC.get(w.toLowerCase());
        if (k && k !== w) {
          errors.push({ line: li + 1, msg: `Escribiste "${w}" pero es "${k}". El lenguaje distingue mayúsculas de minúsculas.` });
          break;
        }
      }
    });

    if (!/\bvoid\s+setup\s*\(/.test(masked)) errors.push({ line: 1, msg: 'Falta la función "void setup() { ... }". Ahí va lo que se hace una sola vez al encender.' });
    if (!/\bvoid\s+loop\s*\(/.test(masked)) errors.push({ line: 1, msg: 'Falta la función "void loop() { ... }". Ahí va lo que se repite una y otra vez.' });

    errors.sort((a, b) => a.line - b.line);
    return errors;
  }

  /* ---------- Traducción a JavaScript ---------- */

  function matchClose(s, openIdx, open, close) {
    let depth = 0;
    for (let i = openIdx; i < s.length; i++) {
      const ch = s[i];
      if (ch === '"' || ch === "'") { // saltar textos
        const q = ch; i++;
        while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; i++; }
        continue;
      }
      if (ch === open) depth++;
      else if (ch === close) { depth--; if (depth === 0) return i; }
    }
    return -1;
  }

  function splitTopLevel(expr) {
    let depth = 0;
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth--;
      else if (ch === ',' && depth === 0) return true;
      else if (ch === '"' || ch === "'") { const q = ch; i++; while (i < expr.length && expr[i] !== q) { if (expr[i] === '\\') i++; i++; } }
    }
    return false;
  }

  function transpile(clean) {
    // Los textos "..." se guardan aparte para no modificarlos por error.
    const strs = [];
    let s = clean.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => {
      strs.push(m);
      return m[0] + '@@S' + (strs.length - 1) + '@@' + m[0];
    });
    const includes = [];
    const funcs = [];
    const intVars = new Set();

    // Objetos de la librería Servo: Servo motor;
    s = s.replace(/\bServo\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*;/g, (mm, list) =>
      `let ${list.split(',').map((x) => `${x.trim()} = new Servo()`).join(', ')};`);

    s = s.replace(/^[ \t]*#include[^\n]*/gm, (m) => { includes.push(m.trim()); return ''; });
    s = s.replace(/^[ \t]*#define[ \t]+(\w+)[ \t]+([^\n]+)/gm, 'const $1 = $2;');

    // Conversiones de tipo: (int) x
    s = s.replace(/\(\s*(?:unsigned\s+)?(?:int|long|float|double|byte|char|bool|boolean|word|short)\s*\)/g, '');

    // Prototipos de funciones: void parpadear(int n);
    s = s.replace(new RegExp(`\\b(?:${TYPE_WORDS})(?:[ \\t]+(?:${TYPE_WORDS}))*[ \\t]+(\\w+)[ \\t]*\\(([^()]*)\\)[ \\t]*;`, 'g'), '');

    // Definiciones de funciones → async function
    s = s.replace(new RegExp(`\\b(?:static\\s+|inline\\s+)*(?:${TYPE_WORDS})(?:\\s+(?:${TYPE_WORDS}))*\\s+(\\w+)\\s*\\(([^()]*)\\)(\\s*)\\{`, 'g'), (m, name, params, ws) => {
      if (['if', 'for', 'while', 'switch', 'return'].includes(name)) return m;
      funcs.push(name);
      const ps = params.split(',').map((p) => p.trim()).filter((p) => p && p !== 'void').map((p) => {
        const mm = p.match(/(\w+)\s*(\[\s*\])?\s*$/);
        return mm ? mm[1] : p;
      });
      return `async function ${name}(${ps.join(', ')})${ws}{`;
    });

    // Arreglos de texto: char msg[] = "hola";
    s = s.replace(/\b(?:const\s+)?(?:unsigned\s+)?char\s+(\w+)\s*\[\s*\w*\s*\]\s*=\s*"/g, 'let $1 = "');

    // Arreglos con valores: int leds[] = {2, 3, 4};
    const arrRe = new RegExp(`\\b(const\\s+)?(?:unsigned\\s+)?(?:${TYPE_WORDS})\\s+(\\w+)\\s*(?:\\[\\s*\\w*\\s*\\])+\\s*=\\s*\\{`, 'g');
    let m;
    while ((m = arrRe.exec(s))) {
      const braceIdx = m.index + m[0].length - 1;
      const end = matchClose(s, braceIdx, '{', '}');
      if (end < 0) break;
      const inner = s.slice(braceIdx + 1, end).replace(/\{/g, '[').replace(/\}/g, ']');
      const head = `${m[1] ? 'const' : 'let'} ${m[2]} = [`;
      s = s.slice(0, m.index) + head + inner + ']' + s.slice(end + 1);
      arrRe.lastIndex = m.index + head.length;
    }
    // Arreglos sin valores: int lecturas[10];
    s = s.replace(new RegExp(`\\b(?:unsigned\\s+)?(?:${TYPE_WORDS})\\s+(\\w+)\\s*\\[\\s*(\\w+)\\s*\\]\\s*;`, 'g'), 'let $1 = new Array($2).fill(0);');

    // Variables sin valor inicial: int contador;  → empieza en 0
    s = s.replace(new RegExp(`\\b(const\\s+)?(?:static\\s+|volatile\\s+)*(?:unsigned\\s+|signed\\s+)?(?:long\\s+)?(${TYPE_WORDS})\\s+([A-Za-z_]\\w*(?:\\s*,\\s*[A-Za-z_]\\w*)*)\\s*;`, 'g'),
      (mm, isConst, type, list) => {
        const init = type === 'String' ? '""' : (type === 'bool' || type === 'boolean') ? 'false' : '0';
        const names = list.split(',').map((x) => x.trim());
        if (INT_TYPES.has(type) || type === 'long') names.forEach((n) => intVars.add(n));
        return `let ${names.map((n) => `${n} = ${init}`).join(', ')};`;
      });

    // Declaraciones con valor: int led = 13;  float t = 2.5;
    s = s.replace(new RegExp(`\\b(const\\s+)?(?:static\\s+|volatile\\s+)*(?:unsigned\\s+|signed\\s+)?(?:long\\s+)?(${TYPE_WORDS})\\b(?=\\s+([A-Za-z_]\\w*))`, 'g'),
      (mm, isConst, type, name) => {
        if (INT_TYPES.has(type) || type === 'long') intVars.add(name);
        return isConst ? 'const' : 'let';
      });

    // Números binarios: B1010 → 0b1010
    s = s.replace(/\bB([01]{1,8})\b/g, '0b$1');

    // En variables enteras, la división no deja decimales (como en Arduino).
    for (const name of intVars) {
      const re = new RegExp(`((?:\\blet\\s+|\\bconst\\s+)?(?<![\\w.])${name}\\s*)(=|\\/=)(?!=)([^;]*);`, 'g');
      s = s.replace(re, (mm, lhs, op, expr) => {
        if (splitTopLevel(expr)) return mm;
        if (/^\s*new Array/.test(expr) || /^\s*\[/.test(expr)) return mm;
        if (op === '/=') return `${lhs}= __int(${name} / (${expr}));`;
        return `${lhs}= __int(${expr});`;
      });
    }

    // Esperas: delay(...) y funciones propias necesitan "await"
    s = s.replace(/(?<![\w.$])(delay|delayMicroseconds)\s*\(/g, 'await $1(');
    for (const f of funcs) {
      s = s.replace(new RegExp(`(?<!function\\s+)(?<![\\w.$])${f}\\s*\\(`, 'g'), `await ${f}(`);
    }

    s = injectTicks(s);
    s = s.replace(/(["'])@@S(\d+)@@\1/g, (mm, q, i) => strs[Number(i)]);
    return { code: s, includes: includes.map((inc) => inc.replace(/(["'])@@S(\d+)@@\1/g, (mm, q, i) => strs[Number(i)])), funcs };
  }

  // Dentro de cada ciclo for/while se agrega una pausa mínima para que la
  // página no se congele y el botón Detener funcione siempre.
  function injectTicks(s) {
    let out = s;
    const re = /\b(for|while)\s*\(/g;
    let m;
    while ((m = re.exec(out))) {
      const parenIdx = m.index + m[0].length - 1;
      const end = matchClose(out, parenIdx, '(', ')');
      if (end < 0) break;
      let k = end + 1;
      while (k < out.length && /[ \t\r\n]/.test(out[k])) k++;
      const before = out.slice(0, m.index).replace(/\s+$/, '');
      const isDoWhileTail = m[1] === 'while' && before.endsWith('}') && isDoBlock(out, before.length - 1);
      if (isDoWhileTail) { re.lastIndex = end + 1; continue; }
      if (out[k] === '{') {
        out = out.slice(0, k + 1) + ' await __tick();' + out.slice(k + 1);
        re.lastIndex = k + 1;
      } else if (out[k] === ';') {
        out = out.slice(0, k) + '{ await __tick(); }' + out.slice(k + 1);
        re.lastIndex = k + 1;
      } else {
        // Una sola instrucción sin llaves: for (...) x++;
        const semi = out.indexOf(';', k);
        if (semi < 0) break;
        out = out.slice(0, k) + '{ await __tick(); ' + out.slice(k, semi + 1) + ' }' + out.slice(semi + 1);
        re.lastIndex = k + 1;
      }
    }
    out = out.replace(/\bdo\s*\{/g, 'do { await __tick();');
    return out;
  }

  function isDoBlock(s, closeIdx) {
    let depth = 0;
    for (let i = closeIdx; i >= 0; i--) {
      if (s[i] === '}') depth++;
      else if (s[i] === '{') { depth--; if (depth === 0) return /\bdo\s*$/.test(s.slice(0, i)); }
    }
    return false;
  }

  /* ---------- Ejecución ---------- */

  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const API_NAMES = [
    'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'delay', 'delayMicroseconds',
    'millis', 'micros', 'Serial', 'map', 'constrain', 'min', 'max', 'abs', 'pow', 'sqrt', 'sq', 'random', 'randomSeed',
    'tone', 'noTone', 'Servo', 'String', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN',
    'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'DEC', 'HEX', 'BIN', 'OCT', 'PI', '__tick', '__int',
  ];
  const PRELUDE = `'use strict';const {${API_NAMES.join(',')}} = __api;`;

  let lineOffset = null;
  async function calibrate() {
    if (lineOffset !== null) return lineOffset;
    try { await new AsyncFunction('__api', PRELUDE + '\nthrow new Error("x")')({}); } catch (e) {
      const mm = String(e.stack || '').match(/(?:<anonymous>|AsyncFunction|Function):(\d+):\d+/);
      lineOffset = mm ? Number(mm[1]) - 2 : 0;
    }
    return lineOffset;
  }

  function errorLine(e) {
    if (e && e.line) return e.line;
    const mm = String((e && e.stack) || '').match(/(?:<anonymous>|AsyncFunction|Function):(\d+):\d+/);
    return mm && lineOffset !== null ? Number(mm[1]) - lineOffset : null;
  }

  function friendly(e) {
    if (e && e.chispa) return e.message;
    const msg = String((e && e.message) || e);
    let mm;
    if ((mm = msg.match(/^(\w+) is not defined/)) || (mm = msg.match(/Can't find variable: (\w+)/))) {
      return `No reconozco "${mm[1]}". ¿La declaraste antes de usarla (por ejemplo "int ${mm[1]} = 0;")? Revisa también mayúsculas y minúsculas.`;
    }
    if ((mm = msg.match(/(\S+) is not a function/))) {
      return `"${mm[1]}" no es una función que el simulador conozca (puede estar mal escrita o aún no estar disponible).`;
    }
    if (/Assignment to constant/.test(msg)) return 'Intentaste cambiar el valor de una constante (const). Quita "const" si necesitas cambiarla.';
    if ((mm = msg.match(/Identifier '(\w+)' has already been declared/))) {
      if (API_NAMES.includes(mm[1])) return `El nombre "${mm[1]}" ya lo usa el lenguaje Arduino. Ponle otro nombre a tu variable.`;
      return `Declaraste dos veces "${mm[1]}". Usa otro nombre, o quita el tipo (int, float...) la segunda vez.`;
    }
    return 'Error al ejecutar: ' + msg;
  }

  function createApi(rt) {
    const b = C.board;
    const checkPin = (pin, fn) => {
      if (typeof pin !== 'number' || !Number.isInteger(pin) || pin < 0 || pin >= C.PIN.COUNT) {
        throw new ChispaError(`${fn}(${pin}, ...): el pin ${pin} no existe en la placa UNO. Usa 0 a 13 o A0 a A5.`);
      }
      return pin;
    };
    const changed = () => C.sim.markDirty();
    // Señales rápidas de un pin: {tone: Hz}, {servo: grados} o null para quitarlas.
    const setSignal = (pin, sig) => {
      const p = b.pins[pin];
      clearTimeout(rt.toneTimers.get(pin));
      rt.toneTimers.delete(pin);
      p.tone = sig && sig.tone != null ? sig.tone : null;
      p.servo = sig && sig.servo != null ? sig.servo : null;
      p.pwm = null;
      if (sig) { p.mode = 'OUTPUT'; p.value = 1; p.pwm = sig.tone != null ? 128 : 19; }
      changed();
    };
    const fmtNum = (v, base) => {
      if (typeof v === 'boolean') return v ? '1' : '0';
      if (typeof v !== 'number') return String(v);
      if (base === 16) return Math.trunc(v).toString(16).toUpperCase();
      if (base === 2) return Math.trunc(v).toString(2);
      if (base === 8) return Math.trunc(v).toString(8);
      if (Number.isInteger(v)) return String(v);
      return v.toFixed(typeof base === 'number' && base < 8 ? base : 2);
    };
    const serialOut = (txt) => {
      if (!rt.serialBegun) rt.warn('serial-nobegin', 'Usaste Serial.print sin Serial.begin', 'Agrega Serial.begin(9600); dentro de setup().');
      C.serial.write(txt);
      b.serialActive = true; changed();
      clearTimeout(rt.txTimer); rt.txTimer = setTimeout(() => { b.serialActive = false; changed(); }, 80);
    };

    const api = {
      HIGH: 1, LOW: 0, INPUT: 'INPUT', OUTPUT: 'OUTPUT', INPUT_PULLUP: 'INPUT_PULLUP', LED_BUILTIN: 13,
      A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, DEC: 10, HEX: 16, BIN: 2, OCT: 8, PI: Math.PI,
      __int: (v) => (typeof v === 'number' ? Math.trunc(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v),

      pinMode(pin, mode) {
        checkPin(pin, 'pinMode');
        if (!['INPUT', 'OUTPUT', 'INPUT_PULLUP'].includes(mode)) throw new ChispaError(`pinMode(${pin}, ...): el modo debe ser INPUT, OUTPUT o INPUT_PULLUP.`);
        if ((pin === 0 || pin === 1) && rt.serialBegun) rt.warn('pin01', `Usas el pin ${pin} y también Serial`, 'Los pines 0 y 1 los usa el USB para hablar con el computador. Usa otros pines (2 a 13).');
        b.pins[pin].mode = mode;
        setSignal(pin, null);
        if (mode === 'INPUT_PULLUP') b.pins[pin].value = 1;
        else if (mode === 'OUTPUT') b.pins[pin].value = b.pins[pin].value ? 1 : 0;
        else b.pins[pin].value = 0;
        changed();
      },
      digitalWrite(pin, val) {
        checkPin(pin, 'digitalWrite');
        const p = b.pins[pin];
        if (rt.burnedPin(pin)) return;
        if (p.mode !== 'OUTPUT') {
          rt.warn('nopinmode-' + pin, `Falta pinMode(${pin}, OUTPUT)`,
            `Usaste digitalWrite en el pin ${pin} sin configurarlo como salida. En una placa real el LED se vería muy débil.`);
        }
        setSignal(pin, null);
        p.value = val ? 1 : 0;
        changed();
      },
      digitalRead(pin) {
        checkPin(pin, 'digitalRead');
        const p = b.pins[pin];
        if (p.mode === 'OUTPUT') return p.value;
        const r = C.sim.readPin(pin);
        if (r.floating) {
          rt.warn('float-' + pin, `El pin ${C.PIN.label(pin)} quedó suelto`,
            'No está unido ni a 5V ni a GND, así que lee valores al azar. Ponle una resistencia de 10 kΩ hacia GND.', 'uno:' + C.PIN.id(pin));
          return Math.random() < 0.5 ? 0 : 1;
        }
        return r.voltage > 2.5 ? 1 : 0;
      },
      analogRead(pin) {
        if (typeof pin === 'number' && pin >= 0 && pin <= 5) pin += 14;
        if (typeof pin !== 'number' || pin < 14 || pin > 19) throw new ChispaError(`analogRead(${pin}): solo funciona con los pines A0 a A5.`);
        const r = C.sim.readPin(pin);
        if (r.floating) {
          rt.warn('afloat-' + pin, `La entrada ${C.PIN.label(pin)} no está conectada`, 'Lee valores al azar. Conéctala a un sensor o a la perilla.', 'uno:' + C.PIN.id(pin));
          return Math.floor(Math.random() * 1024);
        }
        return Math.max(0, Math.min(1023, Math.round((r.voltage / 5) * 1023)));
      },
      analogWrite(pin, val) {
        checkPin(pin, 'analogWrite');
        const p = b.pins[pin];
        if (rt.burnedPin(pin)) return;
        const v = Math.max(0, Math.min(255, Math.trunc(Number(val) || 0)));
        if (Number(val) > 255 || Number(val) < 0) rt.warn('pwm-range-' + pin, 'analogWrite fuera de rango', `Usaste ${val}, pero analogWrite va de 0 a 255.`);
        setSignal(pin, null);
        if (p.mode !== 'OUTPUT') { p.mode = 'OUTPUT'; }
        if (!C.PIN.isPwm(pin)) {
          rt.warn('nopwm-' + pin, `El pin ${pin} no tiene PWM (~)`, 'Solo los pines 3, 5, 6, 9, 10 y 11 pueden variar el brillo. Este pin solo prende (≥128) o apaga.');
          p.pwm = null; p.value = v >= 128 ? 1 : 0;
        } else { p.pwm = v; p.value = v > 0 ? 1 : 0; }
        changed();
      },
      delay(ms) {
        if (ms >= 60) rt.line = errorLine(new Error()); // la explicación resalta dónde va el programa
        return rt.sleep(Math.max(0, Number(ms) || 0));
      },
      delayMicroseconds(us) { return rt.sleep(Math.max(0, Number(us) || 0) / 1000); },
      millis() { return Math.floor(performance.now() - rt.t0); },
      micros() { return Math.floor((performance.now() - rt.t0) * 1000); },
      map(x, a, b2, c, d) { return Math.trunc(((x - a) * (d - c)) / (b2 - a) + c); },
      constrain(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); },
      min: Math.min, max: Math.max, abs: Math.abs, pow: Math.pow, sqrt: Math.sqrt, sq: (x) => x * x,
      random(a, b2) { if (b2 === undefined) { b2 = a; a = 0; } return Math.floor(a + Math.random() * (b2 - a)); },
      randomSeed() {},
      tone(pin, freq, ms) {
        checkPin(pin, 'tone');
        if (rt.burnedPin(pin)) return;
        const f = Number(freq);
        if (!(f >= 31 && f <= 65535)) {
          rt.warn('tone-freq', `tone(${pin}, ${freq}): frecuencia fuera de rango`, 'Usa un número entre 31 y 65535. Por ejemplo, 440 es la nota La.');
          return;
        }
        setSignal(pin, { tone: f });
        if (ms > 0) rt.toneTimers.set(pin, setTimeout(() => { api.noTone(pin); }, ms));
      },
      noTone(pin) {
        checkPin(pin, 'noTone');
        if (b.pins[pin].tone == null) return;
        setSignal(pin, null);
        b.pins[pin].value = 0;
        changed();
      },
      Servo: class {
        attach(pin) {
          checkPin(pin, 'attach');
          this.pin = pin;
          if (this.angle === undefined) this.angle = 90;
          this.write(this.angle);
        }
        write(v) {
          v = Math.trunc(Number(v) || 0);
          if (v >= 544) { this.writeMicroseconds(v); return; }
          if (v < 0 || v > 180) rt.warn('servo-range', 'Ángulo del servo fuera de rango', `Usaste ${v}, pero el servo gira de 0 a 180 grados.`);
          this.angle = Math.max(0, Math.min(180, v));
          if (this.pin === undefined) {
            rt.warn('servo-attach', 'El servo no tiene pin', 'Antes de mover el servo escribe, por ejemplo, motor.attach(9); dentro de setup().');
            return;
          }
          if (rt.burnedPin(this.pin) || b.pins[this.pin].servo === this.angle) return;
          setSignal(this.pin, { servo: this.angle });
        }
        writeMicroseconds(us) { this.write(Math.max(0, Math.min(180, Math.round(((us - 544) * 180) / (2400 - 544))))); }
        read() { return this.angle || 0; }
        attached() { return this.pin !== undefined; }
        detach() { if (this.pin !== undefined) { setSignal(this.pin, null); b.pins[this.pin].value = 0; this.pin = undefined; } }
      },
      String(v, base) { return fmtNum(v, base); },
      Serial: {
        begin(baud) { rt.serialBegun = true; if (baud !== 9600 && baud !== 115200) C.serial.write(`[Velocidad ${baud} baudios]\n`); },
        print(v, base) { serialOut(fmtNum(v, base)); },
        println(v, base) { serialOut((v === undefined ? '' : fmtNum(v, base)) + '\n'); },
        write(v) { serialOut(typeof v === 'number' ? String.fromCharCode(v) : String(v)); },
        available() { return 0; },
        read() { return -1; },
      },
      __tick() { return rt.tick(); },
    };
    return api;
  }

  const runtime = {
    running: false,
    t0: 0,
    serialBegun: false,
    pending: new Set(),
    toneTimers: new Map(),
    warned: new Set(),
    ticks: 0,
    lastYield: 0,

    compile(src) {
      const clean = stripComments(src);
      const errors = check(clean);
      if (errors.length) return { errors };
      const tr = transpile(clean);
      const unsupported = tr.includes.filter((inc) => !/\b(Arduino|Servo)\.h/.test(inc));
      const servoAt = maskStrings(clean).split('\n').findIndex((ln) => !/^\s*#/.test(ln) && /\bServo\s+\w/.test(ln));
      if (servoAt >= 0 && !tr.includes.some((inc) => /\bServo\.h/.test(inc))) {
        return { errors: [{ line: servoAt + 1, msg: 'Para usar el servo falta escribir #include <Servo.h> en la primera línea.' }] };
      }
      const body = PRELUDE + tr.code + '\n;return {setup: typeof setup === "function" ? setup : null, loop: typeof loop === "function" ? loop : null};';
      try {
        const fn = new AsyncFunction('__api', body);
        return { fn, includes: unsupported, js: tr.code };
      } catch (e) {
        const f = friendly(e);
        const generic = f.startsWith('Error al ejecutar');
        return { errors: [{ line: null, msg: generic ? 'Hay un error de escritura que no pude ubicar con exactitud (' + e.message + ').' : f }], js: tr.code };
      }
    },

    async start(src, hooks) {
      await calibrate();
      const res = this.compile(src);
      if (res.errors) return { ok: false, errors: res.errors };
      this.running = true;
      this.t0 = performance.now();
      this.serialBegun = false;
      this.warned = new Set();
      this.ticks = 0;
      this.lastYield = performance.now();
      this.hooks = hooks || {};
      if (res.includes.length) {
        this.warn('includes', 'Librería no disponible todavía', `El simulador ignora: ${res.includes.join(', ')}. Algunas funciones podrían no existir.`);
      }
      const api = createApi(this);
      this.run(res.fn, api);
      return { ok: true };
    },

    async run(fn, api) {
      try {
        const prog = await fn(api);
        if (!prog.setup || !prog.loop) throw new ChispaError('Faltan las funciones setup() o loop().');
        await prog.setup();
        while (this.running) {
          await prog.loop();
          await this.tick(true);
        }
      } catch (e) {
        if (e === STOP) return;
        const line = errorLine(e);
        this.stop();
        if (this.hooks.onError) this.hooks.onError({ line, msg: friendly(e) });
      }
    },

    tick(force) {
      if (!this.running) return Promise.reject(STOP);
      this.ticks++;
      const now = performance.now();
      if (force || this.ticks % 500 === 0 || now - this.lastYield > 25) {
        this.lastYield = now;
        return this.sleep(0);
      }
      return undefined;
    },

    sleep(ms) {
      if (!this.running) return Promise.reject(STOP);
      return new Promise((resolve, reject) => {
        const entry = { reject };
        entry.t = setTimeout(() => { this.pending.delete(entry); this.lastYield = performance.now(); resolve(); }, ms);
        this.pending.add(entry);
      });
    },

    stop() {
      this.running = false;
      this.line = null;
      for (const e of this.pending) { clearTimeout(e.t); e.reject(STOP); }
      this.pending.clear();
      for (const t of this.toneTimers.values()) clearTimeout(t);
      this.toneTimers.clear();
    },

    warn(key, title, text, point) {
      if (this.warned.has(key)) return;
      this.warned.add(key);
      if (C.events) C.events.emit({ level: 'warn', key: 'code-' + key, title, text, point });
    },

    burnedPin(pin) {
      const uno = C.state.components.find((c) => c.type === 'uno');
      const burned = uno && uno.damage && uno.damage.pins && uno.damage.pins[pin];
      const justNow = C.events && C.events.seen && C.events.seen.has('pin-burn-' + pin); // ya se avisó en esta ejecución
      if (burned && !justNow) this.warn('deadpin-' + pin, `El pin ${C.PIN.label(pin)} está dañado`, 'Se quemó antes y ya no responde. Usa "Reemplazar dañados" o cambia de pin.', 'uno:' + C.PIN.id(pin));
      return !!burned;
    },
  };

  C.interpreter = { stripComments, check, transpile, runtime, ChispaError };
})();
