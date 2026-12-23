/* Chispa Lab · Del simulador a la mesa real: el contenido de la guía.
 *
 * Sale de la solución de cada lección o proyecto, así que una lección nueva ya
 * trae su guía. Aquí solo hay datos y textos; la pantalla está en ui/bench-view.js.
 *
 * El orden cuida las piezas de verdad: primero se carga el programa con la placa
 * sola (el programa anterior podría sacar energía por un pin equivocado), luego se
 * arma sin el cable USB, se revisa y solo entonces se conecta. */
(function () {
  'use strict';
  const C = window.Chispa;

  /* En qué hoyo de la protoboard cae cada pata: { A: 'g13', K: 'g14' } */
  function holesOf(comp) {
    const bb = C.LAYOUT.bb, out = {};
    for (const p of C.geom.pinsOf(comp)) {
      const a = C.geom.pinAbs(comp, p);
      const row = C.BB.ROWS.find(([, y]) => Math.abs(bb.y + y - a.y) < 1);
      const col = Math.round((a.x - bb.x - C.BB.X0) / C.BB.P) + 1;
      if (row) out[p.id] = row[0] + col;
    }
    return out;
  }
  const col = (h) => h.replace(/\D/g, '');

  /* Franjas de color. Hay resistencias de 4 franjas y de 5: se leen distinto. */
  function bandsText(ohms) {
    const [a, b, e] = C.resistor.bandText(ohms).split(', ');
    const five = C.resistor.bandText(ohms / 10).split(', ')[2];
    return `4 franjas: ${a}, ${b}, ${e}. Si tiene 5: ${a}, ${b}, negro, ${five}. La última franja no cuenta para el valor.`;
  }

  /* Cómo reconocer cada pieza en la caja. */
  const KNOW = {
    uno: 'Déjala sola por ahora, sin nada conectado.',
    breadboard: 'Puede ser más larga que la del dibujo. Guíate por los números y las letras. Si la línea roja o la azul está cortada en la mitad, une las dos partes con un cable.',
    led: 'La pata larga es el +. Si las cortaron, el − es el lado plano del borde.',
    button: 'Tiene 4 patas. Entra a presión sobre el canal del centro.',
    potentiometer: 'Tres patas y un eje que gira.',
    buzzer: 'El pasivo suele mostrar una plaquita verde por debajo. El activo viene tapado y solo hace un pitido.',
    photoresistor: 'Dos patas y una carita con una línea en zigzag.',
    lm35: 'Es negro, de tres patas, con una cara plana. Lee las letras: debe decir LM35. Hay otras piezas con la misma forma.',
    servo: 'Trae un conector con tres huecos: café, rojo y naranja.',
    sevenseg: 'Diez patas. Debe ser de cátodo común; el de ánodo común se ve igual.',
    wire: 'De punta a punta. Si no tienes el color del dibujo, usa otro, pero deja el rojo para 5V y el negro para GND.',
  };

  /* Dónde va cada pata y qué cambia entre el dibujo y la pieza real. */
  const PLACE = {
    led: (h) => [`Pata larga (+) en ${h.A}. Pata corta (−) en ${h.K}.`],
    resistor: (h, c) => [`Una pata en ${h.a} y la otra en ${h.b}. No importa el lado.`, bandsText(c.props.ohms)],
    button: (h) => [`Patas de arriba en ${h.a} y ${h.b}. Patas de abajo en ${h.a2} y ${h.b2}.`, 'Si no entra con suavidad, dale un cuarto de vuelta. Mal girado queda como si siempre estuviera presionado.'],
    potentiometer: (h) => [`Las tres patas en ${h.l}, ${h.w} y ${h.r}.`, 'Si tus patas son más separadas, ponlas donde alcancen, cada una en su columna, y mueve sus cables a esas columnas.'],
    buzzer: (h) => [`Pata + en ${h.p}. La otra pata en ${h.n}.`, `Busca el + marcado encima. Si la otra pata no llega a la columna ${col(h.n)}, ponla donde alcance y lleva su cable negro a esa misma columna.`],
    photoresistor: (h) => [`Una pata en ${h.a} y la otra en ${h.b}. No importa el lado.`],
    lm35: (h) => [`Con la cara plana hacia ti: izquierda en ${h.v}, centro en ${h.o} y derecha en ${h.g}.`, 'Mira dos veces hacia dónde queda la cara plana. Al revés se calienta y se quema.'],
    servo: (h) => [`Pon un cable en cada hueco del conector: café a ${h.g}, rojo a ${h.v} y naranja a ${h.s}.`, 'Mira los colores en el conector: algunos servos usan negro en vez de café, y amarillo o blanco en vez de naranja.'],
    sevenseg: (h) => [`Patas de arriba en ${h.g} a ${h.b}. Patas de abajo en las columnas ${col(h.e)} a ${col(h.dp)}, en la fila donde caigan.`, 'El punto decimal queda abajo a la derecha. El display de verdad es un poco más corto que el del dibujo: lo que importa es la columna.'],
  };

  /* Lo que debe pasar con las piezas de verdad, que no siempre es igual al simulador. */
  const RESULT = {
    'l-blink': 'El LED se prende y se apaga cada medio segundo.',
    'l-traffic': 'Prende el rojo, luego el amarillo y luego el verde, y vuelve a empezar.',
    'l-button': 'El LED prende solo mientras presionas el botón.',
    'l-pot': 'El LED parpadea más rápido o más lento cuando giras la perilla. En un extremo parece quedarse prendido: es normal.',
    'l-buzzer': 'Suena una sirena que sube y baja sin parar.',
    'l-light': 'Tapa el sensor con la mano: el LED prende. Si no cambia, mira los números en el Monitor Serie y cambia el 400 por uno intermedio entre tapado y destapado.',
    'l-temp': 'Aprieta el sensor con los dedos: cuando pase de 30 °C prende el LED. Si tu cuarto ya está a más de 30 °C, sube ese número en el programa.',
    'l-servo': 'El brazo del servo sigue a la perilla. No lo muevas con la mano mientras está prendido.',
    'l-seg': 'El display cuenta del 0 al 9 y vuelve a empezar.',
    'p-fridge': 'En tu mesa hace más de 6 °C, así que a los pocos segundos prende el rojo y suena: está bien. Para probar el verde, cambia el 6 por un número mayor que la temperatura de tu cuarto.',
    'p-counter': 'El display empieza en 0 y suma uno con cada pulsación. En el número 10 suena y vuelve a 0.',
    'p-sign': 'Tapa el sensor: el LED prende. Si no, gira la perilla despacio hasta que prenda al taparlo y se apague al destaparlo.',
  };

  /* Pasos de armado. El cable de 5V queda de último: es el que trae la energía. */
  function steps(lesson) {
    const late = (s) => (s.kind === 'wire' && /uno:5V/.test(s.wire.from + ' ' + s.wire.to) ? 1 : 0);
    const plan = C.builder.planOf(lesson);
    return plan.filter((s) => !late(s)).concat(plan.filter(late)).map((s) => {
      if (s.kind === 'part') {
        const holes = holesOf(s.comp);
        const [where, note] = PLACE[s.comp.type](holes, s.comp);
        return { kind: 'part', comp: s.comp, points: Object.values(holes).map((h) => 'bb:' + h), title: s.title, where, note: note || '' };
      }
      const ends = s.wire.from + ' ' + s.wire.to;
      const note = late(s) ? 'Es el último porque trae la energía. Revisa que diga 5V, no 3.3V ni VIN.'
        : /:[tb][np]/.test(ends) ? 'En las líneas roja y azul sirve cualquier hoyo de la misma línea.' : 'Empuja cada punta hasta sentir que queda firme.';
      return { kind: 'wire', wire: s.wire, points: [s.wire.from, s.wire.to], title: s.title, where: '', note };
    });
  }

  /* Revisión antes de conectar: [qué mirar, por qué]. Solo lo que aplica a este circuito. */
  function checks(lesson) {
    const sol = C.lessonSolution(lesson);
    const has = (t) => sol.components.some((c) => c.type === t);
    const uses5V = sol.wires.some((w) => /uno:5V/.test(w.from + w.to));
    const values = new Set(sol.components.filter((c) => c.type === 'resistor').map((c) => c.props.ohms));
    const list = [['El cable USB sigue desconectado', 'Así puedes corregir sin dañar nada.']];
    if (uses5V) list.push(['El cable de 5V llega a la línea roja, y el de GND a la azul', 'Síguelos con el dedo de punta a punta. Si se juntan hay un cortocircuito, que puede dañar la placa.']);
    else list.push(['El cable negro sale de GND y llega a la línea azul', 'Síguelo con el dedo de punta a punta. En la placa, el hoyo de al lado es otro.']);
    list.push(['Cada cable está en el hoyo que dice el dibujo', 'Cuenta otra vez los números. Correrse una columna es el error más común.']);
    if (has('led')) list.push(['Cada LED tiene su resistencia de 220 Ω y la pata larga hacia ella', 'Sin resistencia, el LED se quema y puede dañar el pin.']);
    if (values.size > 1) list.push(['No cambiaste la resistencia de 220 Ω por la de 10 kΩ', 'Se parecen mucho. La de 220 Ω va con las luces: rojo, rojo. La de 10 kΩ empieza con café, negro.']);
    if (has('lm35')) list.push(['El sensor de temperatura tiene la cara plana hacia ti', 'La izquierda va a 5V y la derecha a GND. Al revés se quema.']);
    if (has('potentiometer')) list.push(['La pata del centro de la perilla va a la placa, no a 5V ni a GND', 'Si va a 5V o a GND, la perilla se puede quemar al girarla.']);
    if (has('servo')) list.push(['El cable café del servo va a GND y el rojo a 5V', 'Al revés se daña.']);
    if (has('sevenseg')) list.push(['Cada raya del display pasa por su propia resistencia', 'Son siete. Ningún pin va directo al display.']);
    list.push(['Ninguna pata toca a otra', 'Separa las que estén dobladas. No dejes tornillos ni cables sueltos debajo de la placa.']);
    return list;
  }

  /* Si algo no funciona: [qué pasa, qué hacer] */
  function trouble(lesson) {
    const sol = C.lessonSolution(lesson);
    const has = (t) => sol.components.some((c) => c.type === t);
    const list = [];
    if (has('led')) list.push(['Un LED no prende', 'Casi siempre está al revés o corrido una columna. Desconecta el USB, gíralo y prueba otra vez.']);
    if (has('button')) list.push(['El botón no responde, o actúa solo', 'Gíralo un cuarto de vuelta y revisa la resistencia de 10 kΩ.']);
    if (has('lm35')) list.push(['El sensor marca cualquier cosa o está caliente', 'Si está caliente, desconecta el USB de una vez: está al revés. Si no, revisa el cable de A0.']);
    if (has('photoresistor')) list.push(['El sensor de luz no cambia', 'Revisa que su columna, la resistencia de 10 kΩ y el cable de A0 estén juntos.']);
    if (has('buzzer')) list.push(['El zumbador solo hace un pitido o un ruido raro', 'Puede ser un zumbador activo. Prueba con el otro del kit.']);
    if (has('servo')) list.push(['El servo tiembla o la placa se reinicia', 'El computador no le da suficiente fuerza. Prueba otro puerto USB y quítale peso al brazo.']);
    if (has('sevenseg')) list.push(['El display no prende o muestra rayas equivocadas', 'Si no prende nada, puede ser de ánodo común. Si salen rayas cambiadas, hay dos cables intercambiados.']);
    list.push(['La luz ON de la placa no prende', 'Desconecta el USB. Quita el cable de 5V y conecta de nuevo: si ahora prende, hay un cortocircuito en la protoboard.']);
    return list;
  }

  C.bench = {
    holesOf, bandsText, steps, checks, trouble,
    parts: (lesson) => C.partsList(lesson).map((p) => ({ ...p, know: p.type === 'resistor' ? bandsText(p.props.ohms) : KNOW[p.type] })),
    result: (lesson) => RESULT[lesson.id] || lesson.does || lesson.goal,
  };
})();
