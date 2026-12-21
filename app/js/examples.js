/* Chispa Lab · Ejemplos listos para probar (circuito + código). */
(function () {
  'use strict';
  const C = window.Chispa;

  const L = (C.LAYOUT = { uno: { x: 30, y: 150 }, bb: { x: 470, y: 110 }, width: 1130, height: 500 });

  function hole(row, col) {
    const p = C.BB.local(row, col);
    return { x: L.bb.x + p.x, y: L.bb.y + p.y };
  }
  function base() {
    return [
      { id: 'uno', type: 'uno', x: L.uno.x, y: L.uno.y, rot: 0, props: {} },
      { id: 'bb', type: 'breadboard', x: L.bb.x, y: L.bb.y, rot: 0, props: {} },
    ];
  }
  const part = (id, type, at, props, rot) => ({ id, type, x: at.x, y: at.y, rot: rot || 0, props: props || {} });
  function wires(list) {
    return list.map(([from, to, color], i) => ({ id: 'w' + (i + 1), from, to, color }));
  }

  // Circuito básico: pin → resistencia → LED → GND
  function ledCircuit(pin, withResistor) {
    const comps = [];
    const ws = [[`uno:${pin}`, 'bb:a5', '#f2b705'], ['uno:GND_T', 'bb:tn1', '#222'], ['bb:a10', 'bb:tn10', '#222']];
    if (withResistor) {
      comps.push(part('r1', 'resistor', hole('e', 5), { ohms: 220 }));
      comps.push(part('led1', 'led', hole('d', 9), { color: 'red' }));
    } else {
      comps.push(part('led1', 'led', hole('d', 5), { color: 'red' }));
      ws[2] = ['bb:a6', 'bb:tn6', '#222'];
    }
    return { comps, ws };
  }

  const BLINK = `// Parpadeo: enciende y apaga un LED cada medio segundo
const int led = 13;   // el LED está conectado al pin 13

void setup() {
  pinMode(led, OUTPUT);   // el pin 13 será una salida
}

void loop() {
  digitalWrite(led, HIGH);  // enciende (5 V)
  delay(500);               // espera 500 ms
  digitalWrite(led, LOW);   // apaga (0 V)
  delay(500);
}
`;

  C.examples = [
    {
      id: 'blink',
      title: 'LED que parpadea',
      level: 'Básico',
      description: 'Pin 13 → resistencia de 220 Ω → LED → GND. Así se conecta un LED sin dañarlo.',
      build() {
        const { comps, ws } = ledCircuit('D13', true);
        return { components: base().concat(comps), wires: wires(ws), code: BLINK };
      },
    },
    {
      id: 'no-resistor',
      title: 'Error: LED sin resistencia',
      level: 'Prueba de error',
      description: 'El mismo circuito pero sin resistencia. Presiona Ejecutar y mira qué pasa (aquí no cuesta nada).',
      build() {
        const { comps, ws } = ledCircuit('D13', false);
        return { components: base().concat(comps), wires: wires(ws), code: BLINK };
      },
    },
    {
      id: 'button',
      title: 'Botón que enciende un LED',
      level: 'Básico',
      description: 'Al presionar el botón, el pin 2 lee 5 V y el programa enciende el LED. La resistencia de 10 kΩ evita que el pin quede "flotando".',
      build() {
        const { comps, ws } = ledCircuit('D13', true);
        comps.push(part('btn1', 'button', hole('e', 20)));
        comps.push(part('r2', 'resistor', hole('d', 20), { ohms: 10000 }));
        ws.push(['uno:D2', 'bb:a20', '#2f80ed'], ['bb:a24', 'bb:tn24', '#222'], ['bb:j22', 'bb:bp22', '#d63a2f'], ['uno:5V', 'bb:bp1', '#d63a2f']);
        const code = `// El LED se enciende mientras presionas el botón
const int boton = 2;
const int led = 13;
int estado = 0;

void setup() {
  pinMode(boton, INPUT);
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  estado = digitalRead(boton);   // 1 si está presionado, 0 si no
  digitalWrite(led, estado);
  Serial.println(estado);
  delay(100);
}
`;
        return { components: base().concat(comps), wires: wires(ws), code };
      },
    },
    {
      id: 'fade',
      title: 'LED que se enciende suave (PWM)',
      level: 'Intermedio',
      description: 'El pin 9 tiene PWM (~): puede entregar "medio voltaje" para variar el brillo con analogWrite.',
      build() {
        const { comps, ws } = ledCircuit('D9', true);
        const code = `// Brillo que sube y baja con PWM
const int led = 9;   // pin con ~ (PWM)
int brillo = 0;
int paso = 5;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  analogWrite(led, brillo);   // 0 = apagado, 255 = máximo
  brillo = brillo + paso;
  if (brillo <= 0 || brillo >= 255) {
    paso = -paso;             // cambia de dirección
  }
  delay(30);
}
`;
        return { components: base().concat(comps), wires: wires(ws), code };
      },
    },
  ];

  C.hole = hole;
  C.build = { base, part, wires, hole };
})();
