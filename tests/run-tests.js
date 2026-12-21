/* Pruebas automáticas del motor eléctrico y del intérprete.
 * Ejecutar con:  node tests/run-tests.js */
'use strict';
const path = require('path');
global.window = global;
const app = (f) => require(path.join(__dirname, '..', 'app', 'js', f));
['core/registry.js', 'sim/solver.js', 'sim/board.js', 'sim/circuit.js', 'sim/interpreter.js',
  'components/arduino-uno.js', 'components/breadboard.js', 'components/led.js', 'components/resistor.js',
  'components/button.js', 'examples.js'].forEach(app);
const C = global.Chispa;

let failed = 0, passed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(() => { passed++; console.log('  ✓ ' + name); },
    (e) => { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.message)); });
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'falló'); }
function near(a, b, tol, msg) { assert(Math.abs(a - b) <= tol, `${msg || ''} esperado ≈${b}, obtenido ${a}`); }

const events = [];
C.events = { emit(ev) { events.push(ev); } };
C.serial = { out: '', write(t) { this.out += t; } };

function load(exampleId) {
  const ex = C.examples.find((e) => e.id === exampleId).build();
  C.state = { components: ex.components, wires: ex.wires, code: ex.code, version: Math.random() };
  C.board.reset();
  C.sim.live = {};
  events.length = 0;
  return ex;
}
const comp = (id) => C.state.components.find((c) => c.id === id);
function power(pinModes) {
  C.board.powered = true;
  for (const [n, mode, value, pwm] of pinModes) Object.assign(C.board.pins[n], { mode, value, pwm: pwm == null ? null : pwm });
  C.sim.solveNow();
}

(async () => {
  console.log('Motor eléctrico');
  await test('LED con 220 Ω recibe ~12 mA y no se daña', () => {
    load('blink');
    power([[13, 'OUTPUT', 1]]);
    const led = C.sim.live.led1;
    near(led.current * 1000, 11.9, 0.3, 'corriente LED (mA)');
    assert(!comp('led1').damage, 'el LED no debería dañarse');
    assert(led.brightness > 0.9, 'el LED debería verse encendido');
  });
  await test('LED apagado cuando el pin está en LOW', () => {
    load('blink');
    power([[13, 'OUTPUT', 0]]);
    assert(C.sim.live.led1.current < 1e-6, 'no debería circular corriente');
  });
  await test('LED sin resistencia se quema y daña el pin', () => {
    load('no-resistor');
    power([[13, 'OUTPUT', 1]]);
    assert(comp('led1').damage && comp('led1').damage.burned, 'el LED debería quemarse');
    assert(comp('uno').damage.pins[13], 'el pin 13 debería dañarse');
    assert(events.some((e) => e.key.startsWith('led-burn')), 'debería avisar');
  });
  await test('Cortocircuito 5V–GND se detecta', () => {
    load('blink');
    C.state.wires.push({ id: 'wx', from: 'uno:5V', to: 'uno:GND_1', color: '#f00' });
    C.state.version = Math.random();
    power([]);
    assert(events.some((e) => e.action === 'short'), 'debería detectar el corto');
  });
  await test('Botón: pin 2 lee 0 suelto y 5 V presionado', () => {
    load('button');
    power([[13, 'OUTPUT', 0], [2, 'INPUT', 0]]);
    let r = C.sim.readPin(2);
    assert(!r.floating, 'con la resistencia de 10k no debería flotar');
    near(r.voltage, 0, 0.01, 'voltaje suelto');
    comp('btn1')._pressed = true;
    C.sim.markDirty();
    r = C.sim.readPin(2);
    near(r.voltage, 5, 0.05, 'voltaje presionado');
  });
  await test('Pin sin conexión queda flotando', () => {
    load('blink');
    power([[7, 'INPUT', 0]]);
    assert(C.sim.readPin(7).floating, 'el pin 7 debería flotar');
  });
  await test('PWM al 50% da la mitad de corriente promedio', () => {
    load('fade');
    power([[9, 'OUTPUT', 1, 128]]);
    near(C.sim.live.led1.current * 1000, 11.9 * 128 / 255, 0.3, 'corriente promedio (mA)');
  });
  await test('LED al revés no enciende y avisa', () => {
    load('blink');
    const led = comp('led1');
    led.rot = 180; led.x += 20; // misma ubicación, patas invertidas
    C.state.version = Math.random();
    power([[13, 'OUTPUT', 1]]);
    assert(C.sim.live.led1.current < 1e-6, 'no debería encender');
    assert(events.some((e) => e.key.startsWith('led-reverse')), 'debería avisar que está al revés');
  });

  console.log('Intérprete');
  const I = C.interpreter;
  await test('Los 4 ejemplos compilan sin errores', () => {
    for (const ex of C.examples) {
      const r = I.runtime.compile(ex.build().code);
      assert(!r.errors, ex.id + ': ' + JSON.stringify(r.errors));
    }
  });
  await test('Detecta punto y coma faltante con su línea', () => {
    const r = I.runtime.compile('void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}\n');
    assert(r.errors && r.errors[0].line === 2 && /punto y coma/.test(r.errors[0].msg), JSON.stringify(r.errors));
  });
  await test('Detecta mayúsculas mal escritas', () => {
    const r = I.runtime.compile('void setup() {\n  pinmode(13, OUTPUT);\n}\nvoid loop() {}\n');
    assert(r.errors && /pinMode/.test(r.errors[0].msg), JSON.stringify(r.errors));
  });
  await test('Detecta llave sin cerrar', () => {
    const r = I.runtime.compile('void setup() {\n  pinMode(13, OUTPUT);\n\nvoid loop() {}\n');
    assert(r.errors && r.errors.some((e) => /llave/.test(e.msg)), JSON.stringify(r.errors));
  });
  await test('Arreglos, división entera, funciones propias y comentarios', async () => {
    const src = `int leds[] = {2, 3,
  4};
int total;
float f = 7 / 2.0;
void prender(int p) { digitalWrite(p, HIGH); }
void setup() {
  Serial.begin(9600); // "comentario; con punto y coma"
  int x = 7 / 2;
  Serial.println(x);
  Serial.println(f);
  for (int i = 0; i < 3; i++) { pinMode(leds[i], OUTPUT); prender(leds[i]); total++; }
  Serial.println(total);
  Serial.println("texto con int y ; adentro");
}
void loop() { delay(1000); }
`;
    const r = I.runtime.compile(src);
    assert(!r.errors, JSON.stringify(r.errors) + '\n' + (r.js || ''));
    load('blink');
    C.serial.out = '';
    C.board.powered = true;
    await I.runtime.start(src, { onError: (e) => { throw new Error(e.msg); } });
    await new Promise((res) => setTimeout(res, 50));
    I.runtime.stop();
    assert(C.serial.out === '3\n3.50\n3\ntexto con int y ; adentro\n', JSON.stringify(C.serial.out));
    assert(C.board.pins[2].value === 1 && C.board.pins[4].mode === 'OUTPUT', 'pines 2–4 encendidos');
  });
  await test('while(true) sin delay no congela y se puede detener', async () => {
    load('blink');
    C.board.powered = true;
    await I.runtime.start('int n = 0;\nvoid setup() {}\nvoid loop() {\n  while (true) { n++; }\n}\n', {});
    await new Promise((res) => setTimeout(res, 60));
    I.runtime.stop();
    assert(!I.runtime.running, 'debería detenerse');
  });
  await test('Variable no declarada da un mensaje claro', async () => {
    load('blink');
    C.board.powered = true;
    let err = null;
    await I.runtime.start('void setup() {\n  contador = 5;\n}\nvoid loop() {}\n', { onError: (e) => { err = e; } });
    await new Promise((res) => setTimeout(res, 30));
    I.runtime.stop();
    assert(err && /contador/.test(err.msg) && /declaraste/.test(err.msg), JSON.stringify(err));
  });

  console.log(`\n${passed} pasaron, ${failed} fallaron`);
  process.exit(failed ? 1 : 0);
})();
