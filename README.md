# Chispa Lab

**Prueba, falla y aprende sin quemar nada.**

Chispa Lab es un simulador web (tipo gemelo digital) para aprender a usar el kit de electrónica compatible con Arduino UNO. Sirve para armar circuitos y probar código antes de tocar los componentes reales, y avisa cuando algo se dañaría (un LED sin resistencia, un corto, un pin sobrecargado).

Es para jóvenes y adultos sin experiencia, y para emprendedores que quieran automatizar procesos de su negocio.

Proyecto del semillero de electrónica.

## Cómo abrirlo

Abre `app/index.html` con doble clic en Chrome, Edge o Firefox. No necesita instalación ni internet.

## Estado: prototipo de la Fase 1

- Placa UNO, protoboard de 30 columnas, cables de colores, LED (6 colores a elegir), resistencia (escribes su valor; muestra sus bandas de colores) y pulsador.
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
  js/sim/board.js            estado de los pines de la placa
  js/sim/interpreter.js      ejecuta el código Arduino
  js/components/*.js         una ficha por componente
  js/ui/                     mesa de trabajo, editor y avisos
  js/examples.js             ejemplos listos
tests/run-tests.js           pruebas automáticas
```

**Agregar un componente nuevo:** crear un archivo en `app/js/components/` con su dibujo, sus pines, su comportamiento eléctrico (`stamp`) y sus límites de daño (`evaluate`), y agregarlo en `index.html`. Los existentes sirven de modelo.

**Pruebas:** `node tests/run-tests.js`

## Contenido del kit

- `kit arduino unal/pracitse/`: códigos de las 21 prácticas del kit.
- `kit arduino unal/UNO Starter Kits Tutorials/`: códigos de los 24 capítulos del tutorial.

Los manuales PDF del fabricante (SainSmart) no se suben al repositorio porque tienen derechos de autor. Se guardan solo en el computador local.

## Componentes del kit

Placa UNO R3 (5V/3.3V), protoboard, cables, LEDs, LED RGB, resistencias, pulsadores, potenciómetro, joystick, teclado 4x4, control infrarrojo, zumbadores, sensores de luz, llama, inclinación, temperatura (LM35), distancia (HC-SR04) y movimiento (MPU6050), displays de 7 segmentos, matriz 8x8, pantalla LCD 1602, chip 74HC595, servo, motor paso a paso con shield L293D, módulo de relés y shield XBee.

> Chispa Lab es compatible con placas Arduino UNO. Arduino es una marca registrada de Arduino SA; este proyecto no está afiliado a ella.
