/* Chispa Lab · Proyectos para el negocio.
 *
 * Funcionan igual que una lección (mismos pasos, revisor y armado guiado) y
 * además tienen una ficha: qué problema resuelven, qué piezas hay que tener y
 * qué cuidar al instalarlos de verdad. No llevan precios: cambian según el lugar. */
(function () {
  'use strict';
  const C = window.Chispa;
  const { part, hole } = C.build;
  const K = C.check;
  const RED = '#d63a2f', BLACK = '#222222', YELLOW = '#f2b705', GREEN = '#1fae4b', ORANGE = '#f07c1a';

  // Segmentos prendidos en cada número, del 0 al 9
  const DIGITS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];

  C.projects = [
    {
      id: 'p-fridge', project: true, title: 'Termómetro de nevera', face: 'lm35',
      goal: 'Suena si la nevera pierde el frío.',
      problem: 'Si una nevera falla de noche o alguien deja la puerta abierta, se daña la mercancía y te enteras tarde.',
      does: 'Mide la temperatura todo el tiempo. Con el frío correcto prende una luz verde. Si pasa de 6 °C y no baja, prende una luz roja y suena.',
      real: [
        ['Pon solo el sensor adentro', 'Llévalo con tres cables largos y deja la placa afuera: el frío y la humedad la dañan.'],
        ['Protege las patas del sensor', 'Cúbrelas con tubo termoencogible o cinta aislante, sin que se toquen entre ellas. Adentro de una nevera se forma agua.'],
        ['Dale más paciencia', 'Aquí avisa a los 5 segundos para que lo veas rápido. De verdad usa unos 300 (5 minutos), o sonará cada vez que abran la puerta.'],
        ['Compáralo con otro termómetro', 'Ponlos juntos una hora. Si no coinciden, ajusta el límite. Confirma también a cuántos grados se guarda tu producto.'],
        ['No sirve para congeladores', 'Conectado así, este sensor solo mide desde unos 2 °C hacia arriba.'],
      ],
      steps: [
        K.parts('Agrega el sensor de temperatura, un LED verde, un LED rojo, dos resistencias de 220 Ω y un zumbador pasivo.', [['led', 1, 'un LED verde', K.isLed('green')], ['led', 1, 'un LED rojo', K.isLed('red')], ['resistor', 2, 'resistencia de 220 Ω', K.ohms(220)], ['lm35', 1, 'un sensor de temperatura'], ['buzzer', 1, 'un zumbador pasivo', (c) => c.props.kind !== 'active']]),
        { text: 'Conecta el LED verde al pin 12, con su resistencia, y a GND.', check: (I) => K.ledOnPin(I, 'D12', 'green') },
        { text: 'Conecta el LED rojo al pin 10, con su resistencia, y a GND.', check: (I) => K.ledOnPin(I, 'D10', 'red') },
        { text: 'Conecta el sensor: izquierda a 5V, centro a A0 y derecha a GND.', why: '¡Ojo! Si lo conectas al revés se quema. Míralo por la cara plana, la que tiene el texto.', check: (I) => K.thermometer(I, 'A0') },
        { text: 'Conecta el zumbador: + al pin 8 y − a GND.', check: (I) => K.buzzer(I, 'D8') },
        K.run('Presiona ▶ Ejecutar. Sube la temperatura a más de 6 °C y espera la alarma.', (I, mem) => {
          if (K.live('buzzer').some((b) => b.sound)) mem.alarm = true;
          if (!mem.alarm) return 'Sube la temperatura con el control de abajo y espera unos 6 segundos.';
          const green = C.state.components.some((c) => c.type === 'led' && c.props.color === 'green' && (C.sim.live[c.id] || {}).brightness > 0.05);
          return green ? null : 'La alarma funciona. Ahora baja la temperatura a 4 °C, como si cerraras la puerta.';
        }, 'No suena de una vez: espera, para no molestar cada vez que abren la puerta.'),
      ],
      challenge: 'A la derecha, cambia el 6 por el límite que necesita tu producto.',
      code: `// Proyecto: termómetro de nevera con alarma
const int sensor = A0;
const int verde = 12;
const int rojo = 10;
const int zumbador = 8;
int segundos = 0;              // cuánto tiempo lleva sin frío

void setup() {
  pinMode(verde, OUTPUT);
  pinMode(rojo, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int lectura = analogRead(sensor);
  float grados = lectura * 500.0 / 1023.0;   // el LM35 da 0.01 V por grado
  Serial.println(grados);

  if (grados > 6) {            // límite de temperatura
    segundos = segundos + 1;
  } else {
    segundos = 0;              // volvió el frío: empieza de nuevo
  }

  if (segundos > 5) {          // paciencia: en una nevera real usa 300
    digitalWrite(verde, LOW);
    digitalWrite(rojo, HIGH);
    tone(zumbador, 1000);
  } else {
    digitalWrite(verde, HIGH);
    digitalWrite(rojo, LOW);
    noTone(zumbador);
  }
  delay(1000);                 // mide una vez por segundo
}
`,
      solution: () => [[...K.ledParts(1, 1, 'green'), ...K.ledParts(2, 9, 'red'), part('lm351', 'lm35', hole('g', 18), { temp: 4 }), part('buzzer1', 'buzzer', hole('g', 24), { kind: 'passive' })],
        [K.GND, K.V5, ...K.ledWires('D12', 1, GREEN), ...K.ledWires('D10', 9, RED), ['bb:j18', 'bb:bp18', RED], ['uno:A0', 'bb:j19', YELLOW], ['bb:j20', 'bb:bn20', BLACK], ['uno:D8', 'bb:j24', ORANGE], ['bb:j26', 'bb:bn26', BLACK]]],
    },
    {
      id: 'p-counter', project: true, title: 'Contador de clientes', face: 'sevenseg',
      goal: 'Cuenta quién entra y celebra al cliente número 10.',
      problem: 'Sabes cuánto vendes, pero no cuántas personas entran. Sin ese dato no sabes si faltan clientes o si entran y no compran.',
      does: 'Cada vez que presionas el botón suma un cliente y lo muestra. En el número 10 suena y vuelve a 0: sirve para premiar a uno de cada diez. El total del día queda en Mensajes de la placa.',
      real: [
        ['Cambia el botón por un sensor de puerta', 'Un sensor magnético de puerta, de dos cables, se conecta igual que el pulsador y cuenta cada vez que la puerta se cierra.'],
        ['Cuenta puertas, no personas', 'Si entran dos juntos suma uno, y si alguien sale también suma. Úsalo para comparar unos días con otros.'],
        ['Anota el total antes de apagar', 'La placa olvida la cuenta al quedarse sin energía. Para ver el total necesitas el computador conectado.'],
        ['Revisa cuál display compras', 'Pide uno de cátodo común. El de ánodo común se ve igual, pero prende al revés.'],
      ],
      steps: [
        K.parts('Agrega el display, siete resistencias de 220 Ω, un pulsador, una resistencia de 10 kΩ y un zumbador pasivo.', [['sevenseg', 1, 'un display de cátodo común', (c) => c.props.common !== 'anode'], ['resistor', 7, 'resistencia de 220 Ω', K.ohms(220)], ['button', 1, 'un pulsador'], ['resistor', 1, 'una resistencia de 10 kΩ', K.ohms(10000)], ['buzzer', 1, 'un zumbador pasivo', (c) => c.props.kind !== 'active']]),
        { text: 'Pon el display sobre el canal central y une COM con GND.', check: (I) => K.wireTo(I, 'sevenseg', 'com', I.gnd, 'Falta unir una pata COM del display con GND.') },
        { text: 'Une cada segmento con su pin, con una resistencia: a→2, b→3, c→4, d→6, e→7, f→8, g→9.', why: 'Pasa el mouse por cada pata del display para ver su letra.', check: K.segments },
        { text: 'Pon el pulsador sobre el canal central. Un lado va a 5V y el otro al pin 5.', check: (I) => K.button(I, 'D5') },
        { text: 'Une el pin 5 con GND usando la resistencia de 10 kΩ.', why: 'Sin ella la placa contaría clientes que no existen.', check: (I) => K.pulldown(I, 'D5') },
        { text: 'Conecta el zumbador: + al pin 11 y − a GND.', check: (I) => K.buzzer(I, 'D11') },
        K.run('Presiona ▶ Ejecutar y cuenta tres clientes con el botón rojo.', (I, mem) => {
          const br = (K.live('sevenseg')[0] || {}).br || {};
          const n = (mem.max = Math.max(mem.max || 0, DIGITS.indexOf(Object.keys(br).sort().join(''))));
          return n >= 3 ? null : `Van ${n} de 3 clientes. Presiona y suelta el botón rojo.`;
        }, 'Llega hasta 10 y escucha qué pasa.'),
      ],
      challenge: 'A la derecha, cambia el 10 por un 5 para premiar a uno de cada cinco clientes.',
      code: `// Proyecto: contador de clientes
const int boton = 5;
const int zumbador = 11;
int clientes = 0;              // lo que muestra el display
int total = 0;                 // todos los del día
int antes = 0;                 // cómo estaba el botón hace un momento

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

void contar() {
  clientes = clientes + 1;
  total = total + 1;
  Serial.println(total);
  if (clientes == 10) {        // el cliente ganador
    clientes = 0;
    mostrar(clientes);
    tone(zumbador, 1200);
    delay(1000);
    noTone(zumbador);
  }
  mostrar(clientes);
}

void setup() {
  pinMode(boton, INPUT);
  for (int i = 0; i < 7; i++) {
    pinMode(pines[i], OUTPUT);
  }
  Serial.begin(9600);
  mostrar(clientes);
}

void loop() {
  int ahora = digitalRead(boton);
  if (ahora > antes) {         // lo acaban de presionar
    contar();
  }
  antes = ahora;
  delay(50);                   // evita contar dos veces
}
`,
      solution: () => {
        const [comps, ws] = K.displayCircuit();
        return [comps.concat(part('button1', 'button', hole('e', 21)), part('r8', 'resistor', hole('i', 23), { ohms: 10000 }), part('buzzer1', 'buzzer', hole('g', 2), { kind: 'passive' })),
          ws.concat([K.V5, ['bb:j21', 'bb:bp21', RED], ['uno:D5', 'bb:j23', GREEN], ['bb:j27', 'bb:bn27', BLACK], ['uno:D11', 'bb:j2', ORANGE], ['bb:j4', 'bb:bn4', BLACK]])];
      },
    },
    {
      id: 'p-sign', project: true, title: 'Letrero que se prende solo', face: 'photoresistor',
      goal: 'Prende la luz del local al oscurecer.',
      problem: 'Si se te olvida prender el letrero, nadie ve que estás abierto. Si se te olvida apagarlo, pagas energía de más.',
      does: 'Mide la luz de la calle. Cuando oscurece prende el letrero y cuando aclara lo apaga. Con una perilla eliges qué tan oscuro debe estar, sin tocar el programa.',
      real: [
        ['Nunca conectes la placa al tomacorriente', 'El LED hace de letrero para probar la idea. Un letrero de verdad gasta mucho más y necesita un módulo de relé, que es un interruptor que la placa controla. Esa parte la instala un electricista.'],
        ['Tapa el sensor de la luz del letrero', 'Ponlo mirando a la calle. Si ve su propia luz, creerá que ya es de día y prenderá y apagará sin parar.'],
        ['Ajusta la perilla al atardecer', 'Gírala despacio, a la hora en que quieres que prenda, y para justo cuando encienda.'],
        ['Protege la placa', 'Usa un cargador de celular de 5V con el cable USB y una caja cerrada, lejos del agua.'],
      ],
      steps: [
        K.parts('Agrega un LED blanco, una resistencia de 220 Ω, un sensor de luz, una resistencia de 10 kΩ y un potenciómetro.', [['led', 1, 'un LED blanco', K.isLed('white')], ['resistor', 1, 'una resistencia de 220 Ω', K.ohms(220)], ['photoresistor', 1, 'un sensor de luz'], ['resistor', 1, 'una resistencia de 10 kΩ', K.ohms(10000)], ['potentiometer', 1, 'un potenciómetro']]),
        { text: 'Conecta el LED blanco al pin 13, con su resistencia, y a GND.', check: (I) => K.ledOnPin(I, 'D13', 'white') },
        { text: 'Conecta el sensor de luz: una pata a 5V y la otra a A0.', check: (I) => K.lightSensor(I, 'A0') },
        { text: 'Une A0 con GND usando la resistencia de 10 kΩ.', check: (I) => K.pulldown(I, 'A0') },
        { text: 'Conecta el potenciómetro: un lado a GND, el otro a 5V y el centro a A1.', check: (I) => K.potentiometer(I, 'A1') },
        K.run('Presiona ▶ Ejecutar. Baja la luz como si fuera de noche y vuelve a subirla.', K.seeLed('Baja la luz con el control de abajo hasta que prenda el letrero, y luego súbela.'), 'Mueve también la perilla: cambia el momento en que prende.'),
      ],
      challenge: 'Haz que el letrero parpadee tres veces antes de quedarse prendido.',
      code: `// Proyecto: letrero que se prende solo
const int sensor = A0;
const int perilla = A1;
const int letrero = 13;

void setup() {
  pinMode(letrero, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int luz = analogRead(sensor);       // más luz = número más grande
  int limite = analogRead(perilla);   // tú lo eliges con la perilla
  int margen = limite + 60;           // para que no titile al atardecer
  Serial.println(luz);

  if (luz < limite) {                 // está oscuro
    digitalWrite(letrero, HIGH);
  } else if (luz > margen) {          // ya aclaró
    digitalWrite(letrero, LOW);
  }
  delay(200);
}
`,
      solution: () => [[...K.ledParts(1, 2, 'white'), part('photoresistor1', 'photoresistor', hole('g', 12), { light: 80 }), part('r2', 'resistor', hole('i', 14), { ohms: 10000 }), part('potentiometer1', 'potentiometer', hole('g', 24), { pos: 50 })],
        [K.GND, K.V5, ...K.ledWires('D13', 2, YELLOW), ['bb:j12', 'bb:bp12', RED], ['uno:A0', 'bb:j14', GREEN], ['bb:j18', 'bb:bn18', BLACK], ['bb:j24', 'bb:bn24', BLACK], ['bb:j26', 'bb:bp26', RED], ['uno:A1', 'bb:j25', ORANGE]]],
    },
  ];

  C.findLesson = (id) => C.lessons.concat(C.projects).find((l) => l.id === id) || null;
})();
