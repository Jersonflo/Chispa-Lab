/* Pruebas automáticas del motor eléctrico y del intérprete.
 * Ejecutar con:  node tests/run-tests.js */
'use strict';
const path = require('path');
global.window = global;
const app = (f) => require(path.join(__dirname, '..', 'app', 'js', f));
['core/registry.js', 'sim/solver.js', 'sim/flow.js', 'sim/board.js', 'sim/circuit.js', 'sim/interpreter.js',
  'components/arduino-uno.js', 'components/breadboard.js', 'components/led.js', 'components/resistor.js',
  'components/button.js', 'components/potentiometer.js', 'components/buzzer.js', 'components/photoresistor.js',
  'components/lm35.js', 'components/servo.js', 'components/sevenseg.js', 'examples.js', 'lessons.js', 'projects.js', 'bench.js', 'ui/builder.js'].forEach(app);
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

  await test('El corto señala el cable culpable y no los que alimentan los rieles', () => {
    load('blink');
    const w = (id, from, to) => ({ id, from, to, color: '#222' });
    C.state.wires = [w('gnd', 'uno:GND_T', 'bb:tn1'), w('v5', 'uno:5V', 'bb:tp1')];
    assert(C.circuit.shortWires(C.state).length === 0, 'sin corto no debe culpar a nadie');
    C.state.wires.push(w('malo', 'bb:tp10', 'bb:tn10'));
    assert(C.circuit.shortWires(C.state).join() === 'malo', 'debe culpar solo al cable que une los rieles');
    C.state.wires = [w('directo', 'uno:5V', 'uno:GND_1')];
    assert(C.circuit.shortWires(C.state).join() === 'directo');
  });
  await test('Pin quemado: el aviso dice en qué pin fue', () => {
    load('no-resistor');
    power([[13, 'OUTPUT', 1]]);
    assert(events.some((e) => e.point === 'uno:D13' && e.burned), 'falta la ubicación del pin');
  });
  await test('Corriente: sale del pin 13, recorre los cables y vuelve por GND', () => {
    load('blink');
    power([[13, 'OUTPUT', 1]]);
    const f = C.sim.flow(), i = C.sim.live.led1.current;
    const wire = (a, b) => f.find((s) => s.kind === 'wire' && s.a === a && s.b === b).i;
    near(wire('uno:D13', 'bb:j9'), i, 1e-5, 'cable del pin');
    near(wire('uno:GND_T', 'bb:bn7'), -i, 1e-5, 'cable de GND (va hacia la placa)');
    assert(f.some((s) => s.kind === 'strip' && Math.abs(Math.abs(s.i) - i) < 1e-5), 'también pasa por dentro de la protoboard');
    power([[13, 'OUTPUT', 0]]);
    assert(C.sim.flow().every((s) => Math.abs(s.i) < 1e-5), 'apagado no hay corriente');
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

  console.log('Piezas nuevas');
  const setup = (components, wires) => {
    C.state = { components, wires, code: '', version: Math.random() };
    C.board.reset(); C.sim.live = {}; events.length = 0;
  };
  const solution = (id) => { const d = C.lessonSolution(C.findLesson(id)); setup(d.components, d.wires); return d; };
  const byType = (t) => C.state.components.find((c) => c.type === t);
  await test('Potenciómetro: el centro va de 0 a 5 V', () => {
    solution('l-pot');
    power([]);
    near(C.sim.readPin(14).voltage, 2.5, 0.05, 'a la mitad');
    byType('potentiometer').props.pos = 100; C.sim.markDirty();
    near(C.sim.readPin(14).voltage, 5, 0.05, 'al máximo');
    byType('potentiometer').props.pos = 0; C.sim.markDirty();
    near(C.sim.readPin(14).voltage, 0, 0.05, 'al mínimo');
  });
  await test('Potenciómetro con el centro a GND se quema al girarlo al máximo', () => {
    solution('l-pot');
    C.state.wires.push({ id: 'x', from: 'bb:i23', to: 'bb:bn20' });
    byType('potentiometer').props.pos = 100;
    power([]);
    assert(byType('potentiometer').damage, 'debería quemarse');
  });
  await test('Sensor de luz: más luz da más voltaje', () => {
    solution('l-light');
    byType('photoresistor').props.light = 90; power([]);
    const bright = C.sim.readPin(14).voltage;
    byType('photoresistor').props.light = 10; C.sim.markDirty();
    assert(bright > 4 && C.sim.readPin(14).voltage < 1, 'voltajes ' + bright);
  });
  await test('LM35: 25 °C son 0.25 V; al revés se quema', () => {
    solution('l-temp');
    power([]);
    near(C.sim.readPin(14).voltage, 0.25, 0.01, 'señal');
    solution('l-temp');
    for (const w of C.state.wires) { if (w.to === 'bb:bp20') w.to = 'bb:bn20'; else if (w.to === 'bb:bn22') w.to = 'bb:bp22'; }
    power([]);
    assert(byType('lm35').damage, 'debería quemarse');
  });
  await test('Display: con resistencias funciona, sin ellas se quema', () => {
    solution('l-seg');
    power([[2, 'OUTPUT', 1], [3, 'OUTPUT', 1]]);
    assert(Object.keys(C.sim.live.sevenseg1.br).sort().join('') === 'ab', JSON.stringify(C.sim.live.sevenseg1));
    C.state.wires.push({ id: 'x', from: 'uno:D2', to: 'bb:b13' });
    C.state.version = Math.random();
    power([[2, 'OUTPUT', 1]]);
    assert(byType('sevenseg').damage.segs.a, 'debería quemarse el segmento a');
  });

  console.log('Lecciones');
  const runCode = async (code, ms) => {
    let err = null;
    C.board.powered = true;
    const res = await I.runtime.start(code, { onError: (e) => { err = e; } });
    assert(res.ok, JSON.stringify(res.errors));
    const seen = [];
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      await new Promise((r) => setTimeout(r, 10));
      C.sim.solveNow();
      seen.push(JSON.parse(JSON.stringify(C.sim.live)));
    }
    I.runtime.stop();
    assert(!err, JSON.stringify(err));
    return seen;
  };
  for (const l of C.lessons.concat(C.projects)) {
    await test(`"${l.title}": la solución pasa y nada se daña`, async () => {
      const start = C.lessonStart(l);
      setup(start.components, start.wires);
      assert(C.lessonStatus(l, {}).current === 0, 'la mesa vacía no debería pasar el paso 1');
      solution(l.id);
      const st = C.lessonStatus(l, {});
      l.steps.forEach((s, i) => assert(s.run || !st.steps[i], `paso ${i + 1}: ${st.steps[i]}`));
      await runCode(l.code, 300);
      assert(!C.state.components.some((c) => c.damage && c.damage.burned), 'algo se quemó');
      assert(!events.some((e) => e.level !== 'info'), JSON.stringify(events));
    });
    await test(`"${l.title}": el armado guiado, paso a paso, llega a la solución`, () => {
      const start = C.lessonStart(l);
      setup(start.components, start.wires);
      C.builder.set(l);
      const total = C.builder.status().total;
      for (let k = 0; k < total; k++) {
        const s = C.builder.status();
        assert(s.i === k, `paso ${k + 1}: quedó en ${s.i + 1}`);
        C.builder.doIt();
        C.state.version = Math.random(); C.sim.markDirty();
      }
      assert(!C.builder.current(), 'debería haber terminado');
      assert(!C.lessonStatus(l, {}).wiringHint, C.lessonStatus(l, {}).wiringHint);
    });
    await test(`"${l.title}": quitar cualquier cable o pieza se detecta`, () => {
      const total = solution(l.id);
      for (const w of total.wires) {
        solution(l.id);
        C.state.wires = C.state.wires.filter((x) => x.id !== w.id); C.state.version = Math.random();
        assert(C.lessonStatus(l, {}).wiringHint, `no notó que falta ${w.from} → ${w.to}`);
      }
      for (const c of total.components.filter((x) => !C.defs[x.type].fixed)) {
        solution(l.id);
        C.state.components = C.state.components.filter((x) => x.id !== c.id); C.state.version = Math.random();
        assert(C.lessonStatus(l, {}).wiringHint, `no notó que falta ${c.id}`);
      }
    });
  }
  console.log('Proyectos');
  // Mismo código, con las esperas largas acortadas para no demorar la prueba
  const fast = (id) => C.findLesson(id).code.replace('delay(1000);                 //', 'delay(20); //').replace('delay(200)', 'delay(10)');
  const led = (color) => C.sim.live[C.state.components.find((c) => c.type === 'led' && c.props.color === color).id].brightness > 0.05;
  const during = async (id, fn) => {
    solution(id);
    let err = null;
    C.board.powered = true;
    const r = await I.runtime.start(fast(id), { onError: (e) => { err = e; } });
    assert(r.ok, JSON.stringify(r.errors));
    const wait = async (ms) => { await new Promise((ok) => setTimeout(ok, ms)); C.sim.markDirty(); C.sim.solveNow(); };
    try { await fn(wait); } finally { I.runtime.stop(); }
    assert(!err, JSON.stringify(err));
  };
  await test('Nevera: la puerta abierta un momento no suena; sin frío sí, y se calla sola', () => during('p-fridge', async (wait) => {
    const t = byType('lm35').props;
    const sound = () => !!C.sim.live.buzzer1.sound;
    await wait(60); assert(led('green') && !led('red') && !sound(), 'a 4 °C debe estar en verde');
    t.temp = 12; await wait(50); assert(!sound(), 'sonó demasiado pronto');
    t.temp = 4; await wait(80);
    t.temp = 12; await wait(400); assert(sound() && led('red') && !led('green'), 'debería sonar');
    t.temp = 4; await wait(80); assert(!sound() && led('green'), 'debería callarse');
  }));
  await test('Contador: suma una vez por pulsación y en el 10 suena y vuelve a 0', () => during('p-counter', async (wait) => {
    const shown = () => Object.keys(C.sim.live.sevenseg1.br).sort().join('');
    const press = async () => { byType('button')._pressed = true; await wait(130); byType('button')._pressed = false; await wait(130); };
    await wait(60); assert(shown() === 'abcdef', 'empieza en 0: ' + shown());
    await press(); assert(shown() === 'bc', 'un cliente: ' + shown());
    for (let k = 0; k < 8; k++) await press();
    assert(shown() === 'abcdfg', 'nueve clientes: ' + shown());
    await press(); assert(C.sim.live.buzzer1.sound && shown() === 'abcdef', 'el décimo suena y vuelve a 0: ' + shown());
    await wait(1000); assert(!C.sim.live.buzzer1.sound, 'debería callarse');
  }));
  await test('Letrero: prende de noche, no titila en el límite y obedece la perilla', () => during('p-sign', async (wait) => {
    const s = byType('photoresistor').props;
    await wait(60); assert(!led('white'), 'de día apagado');
    s.light = 20; await wait(60); assert(led('white'), 'de noche prendido');
    s.light = 49; await wait(60); assert(led('white'), 'apenas sobre el límite no debe apagarse');
    s.light = 80; await wait(60); assert(!led('white'), 'al aclarar se apaga');
    byType('potentiometer').props.pos = 100; await wait(60); assert(led('white'), 'con la perilla al máximo prende antes');
  }));
  await test('La lista de piezas sale completa', () => {
    const p = C.partsList(C.findLesson('p-counter'));
    const n = (name) => (p.find((x) => x.name === name) || {}).n;
    assert(n('Resistencia de 220 Ω') === 7 && n('Pulsador') === 1 && n('Placa UNO con su cable USB') === 1, JSON.stringify(p));
  });
  for (const l of C.lessons.concat(C.projects)) {
    await test('Mesa real: ' + l.title, () => {
      const sol = C.lessonSolution(l);
      const st = C.bench.steps(l);
      const movable = sol.components.filter((c) => !C.defs[c.type].fixed);
      assert(st.length === movable.length + sol.wires.length, 'faltan pasos');
      for (const s of st) {
        const txt = [s.title, s.where, s.note].join(' ');
        assert(!/undefined|NaN|null/.test(txt), txt);
        if (s.kind === 'part') assert(s.points.length === C.geom.pinsOf(s.comp).length, 'pata fuera de la protoboard: ' + txt);
      }
      // La energía entra de última
      const five = st.findIndex((s) => s.points.includes('uno:5V'));
      assert(five < 0 || five === st.length - 1, 'el cable de 5V no va de último');
      // Dos cosas no caben en el mismo hoyo de una protoboard real
      const used = {};
      for (const s of st) for (const p of s.points) { assert(!used[p], `hoyo repetido ${p}: ${used[p]} / ${s.title}`); used[p] = s.title; }
      assert(C.bench.result(l) !== l.goal, 'falta decir qué debe pasar');
      assert(C.bench.parts(l).every((p) => p.know && !/undefined/.test(p.know)), 'pieza sin explicación');
      const all = JSON.stringify(C.bench.checks(l));
      assert(!sol.components.some((c) => c.type === 'lm35') || /cara plana/.test(all), 'falta revisar el LM35');
    });
  }
  await test('Franjas de las resistencias, de 4 y de 5', () => {
    assert(/^4 franjas: rojo, rojo, café\. Si tiene 5: rojo, rojo, negro, negro\./.test(C.bench.bandsText(220)), C.bench.bandsText(220));
    assert(/^4 franjas: café, negro, naranja\. Si tiene 5: café, negro, negro, rojo\./.test(C.bench.bandsText(10000)), C.bench.bandsText(10000));
  });
  await test('Zumbador suena con la frecuencia de tone()', async () => {
    solution('l-buzzer');
    const seen = await runCode('void setup() { tone(8, 440); }\nvoid loop() { delay(10); }\n', 60);
    assert(seen.some((s) => s.buzzer1.sound && s.buzzer1.sound.freq === 440), 'no sonó');
  });
  await test('Servo recibe el ángulo; sin #include avisa', async () => {
    solution('l-servo');
    byType('potentiometer').props.pos = 100;
    const seen = await runCode(C.lessons.find((l) => l.id === 'l-servo').code, 60);
    assert(seen.pop().servo1.target >= 179, 'debería ir a 180');
    const r = I.runtime.compile('Servo m;\nvoid setup() {}\nvoid loop() {}\n');
    assert(r.errors && /#include <Servo.h>/.test(r.errors[0].msg) && r.errors[0].line === 1, JSON.stringify(r.errors));
  });

  console.log('Códigos originales del kit');
  const fs = require('fs');
  const KIT = path.join(__dirname, '..', 'kit arduino unal');
  const T = 'UNO Starter Kits Tutorials/';
  for (const f of [T + 'Chapter 7 Buzzer/siren/siren.ino', T + 'Chapter 10 Potentiometer/potentiometer/potentiometer.ino',
    T + 'Chapter 11 Photoresistor/photoResistorAlarm/photoResistorAlarm.ino', T + 'Chapter 12 LM35 Temp Sensor/lm35TempDisplay/lm35TempDisplay.ino',
    T + 'Chapter 13 7-Segment Display/sevenSegCount/sevenSegCount.ino', T + 'Chapter 21 Servo motor/examples/Knob/Knob.ino',
    T + 'Chapter 21 Servo motor/examples/Sweep/Sweep.ino', 'pracitse/code3  Traffic light/code3/code3.pde', 'pracitse/code4 Button/code4/code4.pde']) {
    await test(path.basename(f), async () => {
      load('blink');
      await runCode(fs.readFileSync(path.join(KIT, f), 'latin1'), 80);
    });
  }

  console.log(`\n${passed} pasaron, ${failed} fallaron`);
  process.exit(failed ? 1 : 0);
})();
