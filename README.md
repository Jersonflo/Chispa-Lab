# Chispa Lab

**Prueba, falla y aprende sin quemar nada.**

Chispa Lab es un simulador web (tipo gemelo digital) para aprender a usar el kit de electrónica compatible con Arduino UNO. Sirve para armar circuitos y probar código antes de tocar los componentes reales, y avisa cuando algo se dañaría (un LED sin resistencia, un corto, un pin sobrecargado).

Es para jóvenes y adultos sin experiencia, y para emprendedores que quieran automatizar procesos de su negocio.

Proyecto del semillero de electrónica.

## Cómo abrirlo

Abre `app/index.html` con doble clic en Chrome, Edge o Firefox. No necesita instalación ni internet.

## Estado: Fase 2 en curso

- **9 lecciones guiadas** basadas en el kit: LED, semáforo, botón, perilla, zumbador, lámpara automática, alarma de temperatura, servo y contador con display. Un revisor mira las conexiones y dice qué falta.
- **3 proyectos para el negocio:** termómetro de nevera con alarma, contador de clientes y letrero que se prende solo. Cada uno explica qué problema resuelve, qué piezas pide y qué cuidar al instalarlo de verdad.
- **Lista de piezas:** en cualquier lección o proyecto muestra lo que hay que tener a la mano para armarlo con el kit.
- **Armarlo con el kit:** cada lección y proyecto trae una guía para pasar a la mesa real: cómo reconocer las piezas, cargar el programa con la placa sola, armar hoyo por hoyo sin el cable USB, revisar antes de conectar y qué hacer si algo falla.
- **Piezas nuevas:** pulsador de 4 patas, potenciómetro, zumbador (con sonido), sensor de luz, sensor de temperatura LM35, servomotor y display de 7 segmentos.
- **Controles en vivo:** mientras corre el programa se puede girar la perilla y cambiar la luz o la temperatura.
- `tone`, `noTone` y la librería `Servo`. Varios códigos originales del kit corren sin cambios.

- **El error se ve en el circuito:** cada aviso tiene un número que aparece sobre la pieza, el pin o el cable que falla, con un globo que dice qué pasó y cómo se arregla. En un cortocircuito marca el cable culpable.
- **Armado guiado:** cada lección se arma como un manual, una pieza o un cable a la vez. Una silueta muestra dónde va; "Hazlo por mí" pone ese paso.
- **La corriente se ve:** unos puntos avanzan por los cables, por dentro de la protoboard y por las piezas, según la corriente calculada. Van más rápido si pasa más corriente y en rojo si es demasiada.
- **El programa en palabras:** el panel "Qué hace" explica el código línea por línea, marca dónde va y deja cambiar los tiempos sin tocar el código.
- **Deshacer** con el botón o Ctrl+Z.
- **Diseño nuevo:** colores neutros, y placa, protoboard y piezas redibujadas.

### Base (Fase 1)

- Placa UNO, protoboard de 30 columnas, cables de colores, LED (6 colores a elegir), resistencia (escribes su valor; muestra sus bandas de colores).
- Código en lenguaje Arduino: `pinMode`, `digitalWrite`, `digitalRead`, `analogWrite` (PWM), `analogRead`, `delay`, `millis`, `Serial`, `map`, funciones propias, arreglos y ciclos.
- Avisos de daño explicados en español: LED quemado, pin de la placa dañado, resistencia recalentada, cortocircuito 5V–GND, LED al revés, pin "flotando".
- Errores de código de principiante con número de línea: falta de `;`, llaves sin cerrar, mayúsculas mal escritas, variables no declaradas.
- Multímetro: al pasar el mouse por un pin, hoyo o componente se ven voltaje y corriente.
- 4 ejemplos: LED que parpadea, LED sin resistencia (error), botón con LED y brillo con PWM.
- Se guarda solo en el navegador.

## Estructura del código

```
app/
  index.html
  css/styles.css
  js/core/registry.js        registro de componentes ("fichas")
  js/sim/solver.js           cálculo eléctrico (voltajes y corrientes)
  js/sim/circuit.js          arma el circuito y revisa daños
  js/sim/flow.js             reparte la corriente entre los cables para dibujarla
  js/sim/board.js            estado de los pines de la placa
  js/sim/interpreter.js      ejecuta el código Arduino
  js/components/*.js         una ficha por componente
  js/ui/                     mesa de trabajo, editor, avisos y guía
  js/ui/diagnose.js          marca sobre el circuito dónde está el error
  js/ui/builder.js           armado guiado, un paso a la vez
  js/ui/explain.js           explica el programa en español sencillo
  js/ui/flow-view.js         dibuja la corriente en movimiento
  js/examples.js             ejemplos listos
  js/lessons.js              lecciones guiadas y revisor de conexiones
  js/bench.js                guía para la mesa real: pasos, revisión y qué hacer si falla
  js/ui/bench-view.js        pantalla de esa guía
  js/projects.js             proyectos para el negocio
tests/run-tests.js           pruebas automáticas
```

**Agregar un componente nuevo:** crear un archivo en `app/js/components/` con su dibujo, sus pines, su comportamiento eléctrico (`stamp`) y sus límites de daño (`evaluate`), y agregarlo en `index.html` y en la lista `PALETTE` de `main.js`. Los existentes sirven de modelo.

**Pruebas:** `node tests/run-tests.js`

**Servidor local (opcional, para desarrollo):** `node tools/servidor.js` y abrir http://localhost:5317

## Contenido del kit

- `kit arduino unal/pracitse/`: códigos de las 21 prácticas del kit.
- `kit arduino unal/UNO Starter Kits Tutorials/`: códigos de los 24 capítulos del tutorial.

Los manuales PDF del fabricante (SainSmart) no se suben al repositorio porque tienen derechos de autor. Se guardan solo en el computador local.

## Componentes del kit

Placa UNO R3 (5V/3.3V), protoboard, cables, LEDs, LED RGB, resistencias, pulsadores, potenciómetro, joystick, teclado 4x4, control infrarrojo, zumbadores, sensores de luz, llama, inclinación, temperatura (LM35), distancia (HC-SR04) y movimiento (MPU6050), displays de 7 segmentos, matriz 8x8, pantalla LCD 1602, chip 74HC595, servo, motor paso a paso con shield L293D, módulo de relés y shield XBee.

> Chispa Lab es compatible con placas Arduino UNO. Arduino es una marca registrada de Arduino SA; este proyecto no está afiliado a ella.
