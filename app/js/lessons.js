/* Chispa Lab · Lecciones guiadas del kit.
 *
 * Cada lección tiene pasos. Un paso revisa el circuito de verdad (qué está
 * unido con qué), así que acepta cualquier armado correcto y no solo uno igual
 * a la solución. check() devuelve null si está bien, o un texto que dice qué falta.
 * Los pasos con "run: true" se cumplen con el programa corriendo. */
(function () {
  'use strict';
  const C = window.Chispa;
  const { base, part, wires, hole } = C.build;
  const RED = '#d63a2f', BLACK = '#222222', YELLOW = '#f2b705', BLUE = '#2f80ed', GREEN = '#1fae4b', ORANGE = '#f07c1a';
  const COLOR = { red: 'rojo', yellow: 'amarillo', green: 'verde', white: 'blanco' };
  const pinName = (pin) => (pin[0] === 'D' ? 'pin ' + pin.slice(1) : pin);

  /* ---------- Revisor de conexiones ---------- */
  function inspect() {
    const net = C.sim.ensureNet();
    const comps = C.state.components;
    const sizes = new Map(); // cuántas piezas o cables tocan cada red
    const touch = (n, who) => { if (!sizes.has(n)) sizes.set(n, new Set()); sizes.get(n).add(who); };
    for (const c of comps) {
      if (c.type === 'breadboard') continue;
      for (const p of C.geom.pinsOf(c)) touch(net.pointNet.get(c.id + ':' + p.id), c.id);
    }
    const I = {
      at: (pt) => net.pointNet.get(pt),
      pin: (name) => net.pointNet.get('uno:' + name),
      gnd: net.groundNet,
      v5: net.pointNet.get('uno:5V'),
      all: (type) => comps.filter((c) => c.type === type),
      of: (c, pinId) => net.pointNet.get(c.id + ':' + pinId),
      alone: (n) => (sizes.get(n) || new Set()).size < 2,
      // Resistencia que une dos redes, o null
      resistor(a, b) {
        if (a === b) return null;
        return I.all('resistor').find((r) => {
          const x = I.of(r, 'a'), y = I.of(r, 'b');
          return (x === a && y === b) || (x === b && y === a);
        }) || null;
      },
      // 'wire' (unidos directo), 'res' (a través de una resistencia) o null
      link(a, b) { return a === b ? 'wire' : I.resistor(a, b) ? 'res' : null; },
    };
    return I;
  }

  /* LED entre un pin y GND, con su resistencia en cualquiera de los dos lados. */
  function ledOnPin(I, pin, color) {
    const P = I.pin(pin);
    const leds = I.all('led').filter((l) => !color || l.props.color === color);
    const who = color ? `LED ${COLOR[color]}` : 'LED';
    if (!leds.length) return `Agrega un ${who} desde Piezas.`;
    let best = null;
    const say = (rank, msg) => { if (!best || rank > best.rank) best = { rank, msg }; };
    for (const l of leds) {
      const a = I.of(l, 'A'), k = I.of(l, 'K');
      const up = I.link(P, a), down = I.link(k, I.gnd);
      if (a === k) { say(1, `Las dos patas del ${who} están unidas: ponlas en columnas distintas.`); continue; }
      if (up && down) {
        const r = I.resistor(P, a) || I.resistor(k, I.gnd);
        if (!r) say(9, `¡Cuidado! El ${who} no tiene resistencia y se quemaría. Pon una de 220 Ω en el camino.`);
        else if (r.props.ohms < 150) say(9, `La resistencia del ${who} es muy pequeña (${C.fmt.ohms(r.props.ohms)}). Usa 220 Ω.`);
        else if (r.props.ohms > 2200) say(9, `Con ${C.fmt.ohms(r.props.ohms)} el ${who} casi no se verá. Usa 220 Ω.`);
        else return null;
      } else if (I.link(P, k) && I.link(a, I.gnd)) say(8, `El ${who} está al revés: la pata larga (+) debe mirar hacia el ${pinName(pin)}.`);
      else if (up) say(5, `Vas bien. Falta un cable de la pata corta (−) del ${who} a GND.`);
      else if (down) say(5, `Vas bien. Falta llegar del ${pinName(pin)} a la pata larga (+) del ${who}, pasando por la resistencia.`);
      else if (I.alone(P)) say(2, `Saca un cable del ${pinName(pin)} de la placa hacia una columna libre de la protoboard.`);
      else say(3, `Ya sale un cable del ${pinName(pin)}. Une su columna con la pata larga (+) del ${who} usando la resistencia.`);
    }
    return best.msg;
  }

  // Hace falta tener estas piezas en la mesa: [[tipo, cantidad, texto, filtro]]
  function needParts(I, list) {
    const missing = [];
    for (const [type, n, text, filter] of list) {
      const have = I.all(type).filter(filter || (() => true)).length;
      if (have < n) missing.push(n - have > 1 ? `${n - have} × ${text}` : text);
    }
    return missing.length ? 'Falta: ' + missing.join(', ') + '.' : null;
  }
  const parts = (text, list, why) => ({ text, why, check: (I) => needParts(I, list) });
  const isLed = (color) => (c) => c.props.color === color;
  const ohms = (v) => (c) => Math.abs(c.props.ohms - v) / v < 0.25;

  /* Pata de una pieza que debe quedar unida a cierto lugar. */
  function wireTo(I, type, pinId, target, msg) {
    const list = I.all(type);
    if (!list.length) return `Agrega la pieza "${C.defs[type].name}".`;
    return list.some((c) => I.of(c, pinId) === target) ? null : msg;
  }
  const first = (...msgs) => msgs.find(Boolean) || null;

  function potentiometer(I, pin = 'A0') {
    const p = I.all('potentiometer')[0];
    if (!p) return 'Agrega un potenciómetro.';
    const [l, w, r] = ['l', 'w', 'r'].map((x) => I.of(p, x));
    if (w === I.v5 || w === I.gnd) return '¡Cuidado! La pata del centro no va a 5V ni a GND: se quemaría.';
    // Al revés también sirve: solo cambia el sentido de giro.
    if (!((l === I.gnd && r === I.v5) || (l === I.v5 && r === I.gnd))) {
      if (l !== I.gnd && r !== I.gnd) return 'Une una pata de los lados del potenciómetro con GND.';
      return 'Une la otra pata de los lados del potenciómetro con 5V.';
    }
    return w === I.pin(pin) ? null : `Une la pata del centro del potenciómetro con ${pin}.`;
  }

  /* Un lado del pulsador a 5V y el otro al pin. */
  function button(I, pin) {
    const b = I.all('button')[0];
    if (!b) return 'Agrega un pulsador.';
    const x = I.of(b, 'a'), y = I.of(b, 'b'), p = I.pin(pin);
    if (x === y) return 'Los dos lados del pulsador están unidos: sería como tenerlo siempre presionado.';
    if ((x === I.v5 && y === p) || (y === I.v5 && x === p)) return null;
    if (x === I.v5 || y === I.v5) return `Falta unir el otro lado del pulsador con el ${pinName(pin)}.`;
    return 'Falta unir un lado del pulsador con 5V.';
  }

  /* Resistencia de 10 kΩ entre el pin y GND. */
  function pulldown(I, pin) {
    const r = I.resistor(I.pin(pin), I.gnd);
    if (!r) return `Falta la resistencia de 10 kΩ entre ${pin[0] === 'D' ? 'el ' : ''}${pinName(pin)} y GND.`;
    return r.props.ohms < 1000 ? 'Esa resistencia es muy pequeña: usa la de 10 kΩ.' : null;
  }

  function lightSensor(I, pin) {
    const s = I.all('photoresistor')[0];
    if (!s) return 'Agrega un sensor de luz.';
    const x = I.of(s, 'a'), y = I.of(s, 'b'), p = I.pin(pin);
    if ((x === I.v5 && y === p) || (y === I.v5 && x === p)) return null;
    if (x === I.v5 || y === I.v5) return `Falta unir la otra pata del sensor con ${pin}.`;
    return 'Falta unir una pata del sensor con 5V.';
  }

  function thermometer(I, pin) {
    const s = I.all('lm35')[0];
    if (!s) return 'Agrega un sensor de temperatura.';
    if (I.of(s, 'v') === I.gnd || I.of(s, 'g') === I.v5) return '¡Está al revés y se quemaría! 5V va a la izquierda y GND a la derecha.';
    return first(wireTo(I, 'lm35', 'g', I.gnd, 'Falta unir la pata derecha del sensor con GND.'), wireTo(I, 'lm35', 'v', I.v5, 'Falta unir la pata izquierda del sensor con 5V.'), wireTo(I, 'lm35', 'o', I.pin(pin), `Falta unir la pata del centro del sensor con ${pin}.`));
  }

  function buzzer(I, pin) {
    return first(wireTo(I, 'buzzer', 'p', I.pin(pin), `Falta unir la pata + del zumbador con el ${pinName(pin)}.`), wireTo(I, 'buzzer', 'n', I.gnd, 'Falta unir la pata − del zumbador con GND.'));
  }

  /* Cada segmento del display con su pin, pasando por una resistencia. */
  const SEG_PINS = { a: 'D2', b: 'D3', c: 'D4', d: 'D6', e: 'D7', f: 'D8', g: 'D9' };
  function segments(I) {
    const d = I.all('sevenseg')[0];
    if (!d) return 'Agrega un display de 7 segmentos.';
    const todo = [];
    for (const seg in SEG_PINS) {
      const how = I.link(I.pin(SEG_PINS[seg]), I.of(d, seg));
      if (how === 'wire') return `El segmento "${seg}" va directo al pin, sin resistencia: se quemaría.`;
      if (!how) todo.push(`${seg}→${SEG_PINS[seg].slice(1)}`);
    }
    return todo.length ? `Falta: ${todo.join(', ')}.` : null;
  }

  const live = (type) => C.state.components.filter((c) => c.type === type).map((c) => C.sim.live[c.id] || {});
  const ledOn = () => live('led').some((l) => l.brightness > 0.05);
  const run = (text, check, why) => ({ text, why, check, run: true });
  const seeLed = (msg) => (I, mem) => {
    if (ledOn()) mem.on = true; else if (mem.on) mem.off = true;
    return mem.on && mem.off ? null : msg;
  };

  /* ---------- Circuitos de las soluciones ---------- */
  const ledParts = (n, col, color) => [
    part('r' + n, 'resistor', hole('i', col), { ohms: 220 }),
    part('led' + n, 'led', hole('g', col + 4), { color }),
  ];
  const ledWires = (pin, col, color) => [[`uno:${pin}`, `bb:j${col}`, color], [`bb:j${col + 5}`, `bb:bn${col + 5}`, BLACK]];
  const GND = ['uno:GND_T', 'bb:bn7', BLACK], V5 = ['uno:5V', 'bb:bp30', RED];
  const potParts = () => part('potentiometer1', 'potentiometer', hole('g', 22), { pos: 50 });
  const potWires = [['bb:j22', 'bb:bn22', BLACK], ['bb:j24', 'bb:bp24', RED], ['uno:A0', 'bb:j23', GREEN]];
  function displayCircuit() {
    // segmento: [fila y columna de la resistencia, hoyo del cable]
    const place = { g: ['b', 6, 'c6'], f: ['a', 7, 'c7'], a: ['b', 13, 'c17'], b: ['a', 14, 'c18'], e: ['i', 6, 'g6'], d: ['j', 7, 'g7'], c: ['i', 13, 'g17'] };
    const colors = [YELLOW, BLUE, GREEN, ORANGE, '#8a43c9', RED, '#e9eef2'];
    const comps = [part('sevenseg1', 'sevenseg', hole('c', 10), { common: 'cathode' })];
    const ws = [GND, ['bb:j12', 'bb:bn12', BLACK]];
    Object.keys(place).forEach((seg, i) => {
      const [row, col, wireHole] = place[seg];
      comps.push(part('r' + (i + 1), 'resistor', hole(row, col), { ohms: 220 }));
      ws.push([`uno:${SEG_PINS[seg]}`, 'bb:' + wireHole, colors[i]]);
    });
    return [comps, ws];
  }

  // Lo que también usan los proyectos (projects.js)
  C.check = { parts, isLed, ohms, wireTo, ledOnPin, potentiometer, button, pulldown, lightSensor, thermometer, buzzer, segments, live, ledOn, run, seeLed, ledParts, ledWires, GND, V5, displayCircuit };

  C.lessons = [
    {
      id: 'l-blink', title: 'Encender un LED', level: 'Básico', kit: 'Capítulo 4 del kit',
      goal: 'Haz que un LED se prenda y se apague solo.',
      steps: [
        parts('Agrega un LED y una resistencia de 220 Ω.', [['led', 1, 'un LED'], ['resistor', 1, 'una resistencia de 220 Ω', ohms(220)]],
          'La resistencia frena la corriente. Sin ella, el LED se quema.'),
        { text: 'Lleva el pin 13 a la pata larga (+) del LED, pasando por la resistencia, y la pata corta (−) a GND.', why: 'La corriente sale del pin, cruza la resistencia y el LED, y vuelve por GND. Si el camino se corta, no enciende.', check: (I) => ledOnPin(I, 'D13') },
        run('Presiona ▶ Ejecutar y mira el LED.', seeLed('Espera a ver el LED prenderse y apagarse.'), 'A la derecha se marca lo que el programa va haciendo en cada momento.'),
      ],
      challenge: 'A la derecha, cambia las dos esperas de 0,5 a 0,1 segundos. ¿Qué pasa?',
      code: `// Lección 1: un LED que parpadea
const int led = 13;

void setup() {
  pinMode(led, OUTPUT);      // el pin 13 entrega energía
}

void loop() {
  digitalWrite(led, HIGH);   // prende
  delay(500);                // espera medio segundo
  digitalWrite(led, LOW);    // apaga
  delay(500);
}
`,
      solution: () => [ledParts(1, 9, 'red'), [GND, ...ledWires('D13', 9, YELLOW)]],
    },
    {
      id: 'l-traffic', title: 'Semáforo', level: 'Básico', kit: 'Práctica 3 del kit',
      goal: 'Controla tres LEDs por turnos, como un semáforo.',
      steps: [
        parts('Agrega tres LEDs (rojo, amarillo y verde) y tres resistencias de 220 Ω.', [['led', 1, 'un LED rojo', isLed('red')], ['led', 1, 'un LED amarillo', isLed('yellow')], ['led', 1, 'un LED verde', isLed('green')], ['resistor', 3, 'resistencia de 220 Ω', ohms(220)]],
          'El color se cambia al seleccionar el LED.'),
        { text: 'Conecta el LED rojo al pin 10, con su resistencia, y a GND.', why: 'Lleva GND al riel azul (−): así los tres LEDs lo comparten.', check: (I) => ledOnPin(I, 'D10', 'red') },
        { text: 'Conecta el LED amarillo al pin 7.', check: (I) => ledOnPin(I, 'D7', 'yellow') },
        { text: 'Conecta el LED verde al pin 4.', check: (I) => ledOnPin(I, 'D4', 'green') },
        run('Presiona ▶ Ejecutar y espera a ver los tres colores.', (I, mem) => {
          mem.seen = mem.seen || {};
          for (const c of C.state.components) if (c.type === 'led' && (C.sim.live[c.id] || {}).brightness > 0.05) mem.seen[c.props.color] = 1;
          const n = ['red', 'yellow', 'green'].filter((c) => mem.seen[c]).length;
          return n === 3 ? null : `Van ${n} de 3 colores.`;
        }),
      ],
      challenge: 'Haz que el amarillo parpadee tres veces antes de pasar a verde.',
      code: `// Lección 2: semáforo
const int rojo = 10;
const int amarillo = 7;
const int verde = 4;

void setup() {
  pinMode(rojo, OUTPUT);
  pinMode(amarillo, OUTPUT);
  pinMode(verde, OUTPUT);
}

void loop() {
  digitalWrite(rojo, HIGH);
  delay(2000);
  digitalWrite(rojo, LOW);

  digitalWrite(amarillo, HIGH);
  delay(700);
  digitalWrite(amarillo, LOW);

  digitalWrite(verde, HIGH);
  delay(2000);
  digitalWrite(verde, LOW);
}
`,
      solution: () => [[...ledParts(1, 3, 'red'), ...ledParts(2, 12, 'yellow'), ...ledParts(3, 21, 'green')],
        [GND, ...ledWires('D10', 3, RED), ...ledWires('D7', 12, YELLOW), ...ledWires('D4', 21, GREEN)]],
    },
    {
      id: 'l-button', title: 'Botón', level: 'Básico', kit: 'Práctica 4 del kit',
      goal: 'Prende un LED solo mientras presionas un botón.',
      steps: [
        parts('Agrega un LED, una resistencia de 220 Ω, un pulsador y una resistencia de 10 kΩ.', [['led', 1, 'un LED'], ['resistor', 1, 'una resistencia de 220 Ω', ohms(220)], ['button', 1, 'un pulsador'], ['resistor', 1, 'una resistencia de 10 kΩ', ohms(10000)]]),
        { text: 'Conecta el LED al pin 13 con su resistencia de 220 Ω.', check: (I) => ledOnPin(I, 'D13') },
        {
          text: 'Pon el pulsador sobre el canal central. Un lado va a 5V y el otro al pin 2.', why: 'Al presionar, los 5V llegan al pin 2 y el programa lo nota.',
          check: (I) => button(I, 'D2'),
        },
        {
          text: 'Une el pin 2 con GND usando la resistencia de 10 kΩ.', why: 'Con el botón suelto, el pin queda "en el aire" y lee cualquier cosa. La resistencia lo mantiene en 0.',
          check: (I) => pulldown(I, 'D2'),
        },
        run('Presiona ▶ Ejecutar y mantén presionado el botón rojo.', () => (C.state.components.some((c) => c.type === 'button' && c._pressed) && ledOn() ? null : 'Mantén presionado el pulsador: el LED debe prender.')),
      ],
      challenge: 'Haz lo contrario: que el LED esté prendido y se apague al presionar.',
      code: C.examples.find((e) => e.id === 'button').build().code.replace('// El LED', '// Lección 3: el LED'),
      solution: () => {
        const ex = C.examples.find((e) => e.id === 'button').build();
        return [ex.components.filter((c) => !C.defs[c.type].fixed), ex.wires.map((w) => [w.from, w.to, w.color])];
      },
    },
    {
      id: 'l-pot', title: 'Perilla (potenciómetro)', level: 'Básico', kit: 'Capítulo 10 del kit',
      goal: 'Cambia la velocidad de un LED girando una perilla.',
      steps: [
        parts('Agrega un potenciómetro, un LED y una resistencia de 220 Ω.', [['potentiometer', 1, 'un potenciómetro'], ['led', 1, 'un LED'], ['resistor', 1, 'una resistencia de 220 Ω', ohms(220)]]),
        { text: 'Conecta el potenciómetro: un lado a GND, el otro a 5V y el centro a A0.', why: 'La perilla reparte los 5V: en el centro sale un voltaje entre 0 y 5, según el giro.', check: potentiometer },
        { text: 'Conecta el LED al pin 13 con su resistencia.', check: (I) => ledOnPin(I, 'D13') },
        run('Presiona ▶ Ejecutar y mueve la perilla de un lado al otro con el control de abajo.', (I, mem) => {
          const v = (live('potentiometer')[0] || {}).voltage;
          if (v !== undefined) { mem.min = Math.min(mem.min === undefined ? v : mem.min, v); mem.max = Math.max(mem.max || 0, v); }
          return mem.max - mem.min > 2.5 ? null : 'Mueve la perilla un poco más y mira cómo cambia el parpadeo.';
        }, 'analogRead convierte el voltaje en un número de 0 a 1023. Míralo en Mensajes de la placa.'),
      ],
      challenge: 'Pasa el cable del LED al pin 9 y, en Código, usa analogWrite(led, valor / 4); para cambiar el brillo.',
      code: `// Lección 4: la perilla decide la velocidad
const int perilla = A0;
const int led = 13;
int valor = 0;

void setup() {
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  valor = analogRead(perilla);   // de 0 a 1023
  Serial.println(valor);
  digitalWrite(led, HIGH);
  delay(valor);
  digitalWrite(led, LOW);
  delay(valor);
}
`,
      solution: () => [[...ledParts(1, 9, 'red'), potParts()], [GND, V5, ...ledWires('D13', 9, YELLOW), ...potWires]],
    },
    {
      id: 'l-buzzer', title: 'Zumbador: sirena', level: 'Básico', kit: 'Capítulo 7 del kit',
      goal: 'Haz sonar una sirena.',
      steps: [
        parts('Agrega un zumbador pasivo.', [['buzzer', 1, 'un zumbador pasivo', (c) => c.props.kind !== 'active']], 'El pasivo toca notas distintas; el activo solo hace un pitido.'),
        {
          text: 'Une la pata + con el pin 8 y la pata − con GND.',
          check: (I) => buzzer(I, 'D8'),
        },
        run('Presiona ▶ Ejecutar y escucha.', () => (live('buzzer').some((b) => b.sound) ? null : 'Todavía no suena.'), 'El programa sube y baja el tono sin parar, por eso suena como una sirena.'),
      ],
      challenge: 'Toca do, re, mi: en Código, usa los tonos 262, 294 y 330 con una espera entre ellos.',
      code: `// Lección 5: sirena
const int zumbador = 8;

void setup() {
}

void loop() {
  for (int f = 500; f <= 1500; f += 25) {   // sube
    tone(zumbador, f);
    delay(20);
  }
  for (int f = 1500; f >= 500; f -= 25) {   // baja
    tone(zumbador, f);
    delay(20);
  }
}
`,
      solution: () => [[part('buzzer1', 'buzzer', hole('g', 14), { kind: 'passive' })], [GND, ['uno:D8', 'bb:j14', ORANGE], ['bb:j16', 'bb:bn16', BLACK]]],
    },
    {
      id: 'l-light', title: 'Lámpara automática', level: 'Intermedio', kit: 'Capítulo 11 del kit',
      goal: 'Una luz que se prende sola cuando oscurece.',
      steps: [
        parts('Agrega un sensor de luz, una resistencia de 10 kΩ, un LED y una resistencia de 220 Ω.', [['photoresistor', 1, 'un sensor de luz'], ['resistor', 1, 'una resistencia de 10 kΩ', ohms(10000)], ['led', 1, 'un LED'], ['resistor', 1, 'una resistencia de 220 Ω', ohms(220)]]),
        {
          text: 'Conecta el sensor de luz: una pata a 5V y la otra a A0.',
          check: (I) => lightSensor(I, 'A0'),
        },
        {
          text: 'Une A0 con GND usando la resistencia de 10 kΩ.', why: 'El sensor y la resistencia se reparten los 5V. Así la placa mide un voltaje que cambia con la luz.',
          check: (I) => pulldown(I, 'A0'),
        },
        { text: 'Conecta el LED al pin 13 con su resistencia de 220 Ω.', check: (I) => ledOnPin(I, 'D13') },
        run('Presiona ▶ Ejecutar. Baja la luz con el control de abajo hasta que prenda el LED, y vuelve a subirla.', seeLed('Baja la luz hasta que prenda el LED y luego súbela.')),
      ],
      challenge: 'A la derecha, cambia el 400 por otro número para que prenda más temprano o más tarde.',
      code: `// Lección 6: lámpara automática
const int sensor = A0;
const int lampara = 13;
int luz = 0;

void setup() {
  pinMode(lampara, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  luz = analogRead(sensor);       // más luz = número más grande
  Serial.println(luz);
  if (luz < 400) {                // está oscuro
    digitalWrite(lampara, HIGH);
  } else {
    digitalWrite(lampara, LOW);
  }
  delay(100);
}
`,
      solution: () => [[...ledParts(1, 9, 'yellow'), part('photoresistor1', 'photoresistor', hole('g', 20), { light: 60 }), part('r2', 'resistor', hole('i', 22), { ohms: 10000 })],
        [GND, V5, ...ledWires('D13', 9, YELLOW), ['bb:j20', 'bb:bp20', RED], ['uno:A0', 'bb:j22', GREEN], ['bb:j26', 'bb:bn26', BLACK]]],
    },
    {
      id: 'l-temp', title: 'Alarma de temperatura', level: 'Intermedio', kit: 'Capítulo 12 del kit',
      goal: 'Mide la temperatura y avisa si pasa de 30 °C. Sirve para una nevera, una bodega o un invernadero.',
      steps: [
        parts('Agrega un sensor de temperatura, un LED y una resistencia de 220 Ω.', [['lm35', 1, 'un sensor de temperatura'], ['led', 1, 'un LED'], ['resistor', 1, 'una resistencia de 220 Ω', ohms(220)]]),
        {
          text: 'Conecta el sensor: izquierda a 5V, centro a A0 y derecha a GND.', why: '¡Ojo! Si lo conectas al revés se quema. Míralo por la cara plana, la que tiene el texto.',
          check: (I) => thermometer(I, 'A0'),
        },
        { text: 'Conecta el LED al pin 13 con su resistencia.', check: (I) => ledOnPin(I, 'D13') },
        run('Presiona ▶ Ejecutar y sube la temperatura a más de 30 °C.', () => (ledOn() && C.state.components.some((c) => c.type === 'lm35' && c.props.temp > 30) ? null : 'Sube la temperatura con el control de abajo hasta que prenda el LED.'), 'Mira los grados en Mensajes de la placa.'),
      ],
      challenge: 'Agrega un zumbador para que la alarma también suene.',
      code: `// Lección 7: alarma de temperatura
const int sensor = A0;
const int alarma = 13;

void setup() {
  pinMode(alarma, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int lectura = analogRead(sensor);
  float grados = lectura * 500.0 / 1023.0;   // el LM35 da 0.01 V por grado

  Serial.print(grados);
  Serial.println(" C");

  if (grados > 30) {
    digitalWrite(alarma, HIGH);
  } else {
    digitalWrite(alarma, LOW);
  }
  delay(300);
}
`,
      solution: () => [[...ledParts(1, 9, 'red'), part('lm351', 'lm35', hole('g', 20), { temp: 25 })],
        [GND, V5, ...ledWires('D13', 9, YELLOW), ['bb:j20', 'bb:bp20', RED], ['uno:A0', 'bb:j21', GREEN], ['bb:j22', 'bb:bn22', BLACK]]],
    },
    {
      id: 'l-servo', title: 'Mover un servo', level: 'Intermedio', kit: 'Capítulo 21 del kit',
      goal: 'Mueve un motor con una perilla. Así funcionan las compuertas, barreras y dispensadores.',
      steps: [
        parts('Agrega un servomotor y un potenciómetro.', [['servo', 1, 'un servomotor'], ['potentiometer', 1, 'un potenciómetro']]),
        { text: 'Conecta el potenciómetro: un lado a GND, el otro a 5V y el centro a A0.', check: potentiometer },
        {
          text: 'Conecta el servo: café a GND, rojo a 5V y naranja al pin 9.', why: 'La fuerza sale de 5V. El cable naranja solo dice a qué ángulo ir.',
          check(I) {
            const s = I.all('servo')[0];
            if (!s) return 'Agrega un servomotor.';
            if (I.of(s, 'v') === I.gnd || I.of(s, 'g') === I.v5) return '¡Está al revés y se dañaría! Café a GND y rojo a 5V.';
            return first(wireTo(I, 'servo', 'g', I.gnd, 'Falta unir el cable café del servo con GND.'), wireTo(I, 'servo', 'v', I.v5, 'Falta unir el cable rojo del servo con 5V.'), wireTo(I, 'servo', 's', I.pin('D9'), 'Falta unir el cable naranja del servo con el pin 9.'));
          },
        },
        run('Presiona ▶ Ejecutar y mueve la perilla.', (I, mem) => {
          const t = (live('servo')[0] || {}).target;
          if (t !== undefined) { mem.min = Math.min(mem.min === undefined ? t : mem.min, t); mem.max = Math.max(mem.max || 0, t); }
          return mem.max - mem.min > 60 ? null : 'Mueve la perilla con el control de abajo y mira el brazo del servo.';
        }),
      ],
      challenge: 'Haz una barrera: que el servo vaya a 90°, espere 3 segundos y vuelva a 0°.',
      code: `// Lección 8: servo con perilla
#include <Servo.h>

Servo motor;
const int perilla = A0;

void setup() {
  motor.attach(9);               // cable naranja en el pin 9
}

void loop() {
  int valor = analogRead(perilla);
  int angulo = map(valor, 0, 1023, 0, 180);
  motor.write(angulo);
  delay(15);
}
`,
      solution: () => [[potParts(), part('servo1', 'servo', hole('g', 11))],
        [GND, V5, ...potWires, ['bb:j11', 'bb:bn11', BLACK], ['bb:j12', 'bb:bp12', RED], ['uno:D9', 'bb:j13', ORANGE]]],
    },
    {
      id: 'l-seg', title: 'Contador con display', level: 'Avanzado', kit: 'Capítulo 13 del kit',
      goal: 'Muestra los números del 0 al 9. Es la base de un contador de clientes o de turnos.',
      steps: [
        parts('Agrega un display de 7 segmentos y siete resistencias de 220 Ω.', [['sevenseg', 1, 'un display de cátodo común', (c) => c.props.common !== 'anode'], ['resistor', 7, 'resistencia de 220 Ω', ohms(220)]],
          'Cada segmento es un LED, por eso cada uno necesita su resistencia.'),
        { text: 'Pon el display sobre el canal central y une COM con GND.', check: (I) => wireTo(I, 'sevenseg', 'com', I.gnd, 'Falta unir una pata COM del display con GND.') },
        {
          text: 'Une cada segmento con su pin, con una resistencia: a→2, b→3, c→4, d→6, e→7, f→8, g→9.', why: 'Pasa el mouse por cada pata del display para ver su letra.',
          check: segments,
        },
        run('Presiona ▶ Ejecutar y mira cómo cuenta.', (I, mem) => {
          mem.seen = mem.seen || {};
          const br = (live('sevenseg')[0] || {}).br;
          if (br && Object.keys(br).length) mem.seen[Object.keys(br).sort().join('')] = 1;
          return Object.keys(mem.seen).length >= 5 ? null : 'Déjalo contar unos números.';
        }),
      ],
      challenge: 'Haz que cuente al revés, del 9 al 0, como un cohete.',
      code: `// Lección 9: contador del 0 al 9
// Orden de los pines:  a  b  c  d  e  f  g
const int pines[7] = {2, 3, 4, 6, 7, 8, 9};

// 1 = segmento prendido, 0 = apagado
const int numeros[10][7] = {
  {1, 1, 1, 1, 1, 1, 0},   // 0
  {0, 1, 1, 0, 0, 0, 0},   // 1
  {1, 1, 0, 1, 1, 0, 1},   // 2
  {1, 1, 1, 1, 0, 0, 1},   // 3
  {0, 1, 1, 0, 0, 1, 1},   // 4
  {1, 0, 1, 1, 0, 1, 1},   // 5
  {1, 0, 1, 1, 1, 1, 1},   // 6
  {1, 1, 1, 0, 0, 0, 0},   // 7
  {1, 1, 1, 1, 1, 1, 1},   // 8
  {1, 1, 1, 1, 0, 1, 1}    // 9
};

void mostrar(int n) {
  for (int i = 0; i < 7; i++) {
    digitalWrite(pines[i], numeros[n][i]);
  }
}

void setup() {
  for (int i = 0; i < 7; i++) {
    pinMode(pines[i], OUTPUT);
  }
}

void loop() {
  for (int n = 0; n <= 9; n++) {
    mostrar(n);
    delay(800);
  }
}
`,
      solution: displayCircuit,
    },
  ];

  /* Estado de una lección: qué pasos están listos y qué falta en el actual. */
  C.lessonStatus = function (lesson, mem) {
    const I = inspect();
    const running = C.board.powered;
    const steps = lesson.steps.map((st, i) => {
      if (!st.run) return st.check(I);
      mem[i] = mem[i] || {};
      if (mem[i].ok) return null;
      if (!running) return 'Presiona ▶ Ejecutar.';
      const msg = st.check(I, mem[i]);
      if (!msg) mem[i].ok = true;
      return msg;
    });
    const current = steps.findIndex(Boolean);
    return { steps, current, done: current < 0, wiringHint: steps.find((h, i) => h && !lesson.steps[i].run) || null };
  };

  /* Piezas que hay que tener a la mano para armarlo de verdad. Sale de la solución. */
  C.partsList = function (lesson) {
    const sol = C.lessonSolution(lesson);
    const list = [{ type: 'uno', name: 'Placa UNO con su cable USB', n: 1 }, { type: 'breadboard', name: 'Protoboard', n: 1 }];
    for (const c of sol.components) {
      const def = C.defs[c.type];
      if (def.fixed) continue;
      const name = c.type === 'led' ? `LED ${COLOR[c.props.color]}` : c.type === 'resistor' ? `Resistencia de ${C.fmt.ohms(c.props.ohms)}`
        : c.type === 'buzzer' ? 'Zumbador pasivo' : c.type === 'lm35' ? 'Sensor de temperatura LM35' : c.type === 'photoresistor' ? 'Sensor de luz (fotorresistencia)'
          : c.type === 'sevenseg' ? 'Display de 7 segmentos, cátodo común' : def.name;
      const same = list.find((x) => x.name === name);
      if (same) same.n++; else list.push({ type: c.type, props: c.props, name, n: 1 });
    }
    // El servo trae un conector hembra: hacen falta 3 cables para llevarlo a la protoboard
    const servos = sol.components.filter((c) => c.type === 'servo').length;
    list.push({ type: 'wire', name: 'Cables para protoboard', n: sol.wires.length + 3 * servos });
    return list;
  };

  C.lessonStart = (lesson) => ({ components: base(), wires: [], code: lesson.code });
  C.lessonSolution = function (lesson) {
    const [comps, ws] = lesson.solution();
    return { components: base().concat(comps), wires: wires(ws), code: lesson.code };
  };
})();
