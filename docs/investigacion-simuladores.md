# Qué hay en el mercado y qué le falta

Revisión de diciembre 2026 de los simuladores de Arduino más usados, para decidir qué hace diferente a Chispa Lab.

## Los simuladores actuales

| Simulador | Lo bueno | Lo que le falta para nuestro público |
|---|---|---|
| **Tinkercad Circuits** (Autodesk) | Gratis, fácil, muy usado en colegios. Avisa cuando un LED pasa de 20 mA. | Solo en línea, sin versión offline. Pide cuenta (menores de 13 años necesitan permiso de los padres). Soporta pocas librerías. Señala el problema con una estrella, pero no enseña qué hacer. |
| **Wokwi** | Muchas placas (ESP32, Pico) y librerías. Muy rápido. | No simula daños: un LED sin resistencia no se quema. Su propia documentación dice que nada se puede dañar. Los proyectos privados son de pago. Pensado para quien ya programa. |
| **SimulIDE** | Gratis y funciona sin internet. | Hay que instalarlo. Para cargar el programa se compila aparte en el IDE de Arduino. Interfaz técnica. |
| **Proteus** | Profesional y muy preciso. | De pago y complejo. Para ingenieros. |
| **Fritzing** | Bueno para hacer diagramas. | Casi no simula. |

## Los vacíos que encontramos

1. **Nadie enseña con el error.** Tinkercad avisa que hay demasiada corriente, y Wokwi ni siquiera eso. Ninguno explica en palabras simples por qué pasó y qué hacer.
2. **Ninguno está pensado para quien empieza de cero en español.** Algunos tienen el menú en español, pero los mensajes de error del código salen en inglés y en lenguaje técnico.
3. **Ninguno sigue un kit real paso a paso.** El estudiante tiene una caja con piezas y un PDF, y el simulador no se parece a eso.
4. **Se necesita cuenta e internet.** En un semillero, un colegio rural o un taller eso es una barrera.
5. **Ninguno conecta con un negocio.** No hay proyectos como "alarma para mi tienda", "riego para mi cultivo" o "contador de clientes".
6. **Casi no se ve la electricidad.** Falstad y EveryCircuit animan la corriente, pero sobre diagramas técnicos y sin placa Arduino. Tinkercad y Wokwi no la muestran.

## Valor agregado de Chispa Lab

Lo que ya tenemos:

- ✅ **Los daños se ven y se explican:** LED que echa humo, pin dañado, placa apagada por cortocircuito, cada uno con su porqué y cómo arreglarlo.
- ✅ **Errores de código en español de principiante:** "falta el punto y coma en la línea 6", "escribiste digitalwrite, va con W mayúscula".
- ✅ **Sin cuenta y sin internet:** se abre con doble clic.
- ✅ **Multímetro con el mouse**, y al pasar el mouse por un hoyo se ven los que están conectados con él.

Lo que proponemos para la Fase 2, en orden:

| # | Idea | Por qué es diferente |
|---|---|---|
| 1 🟡 | **Lecciones guiadas del kit SainSmart** (listas 9). Las prácticas del kit, con pasos y un revisor que dice "falta el cable de GND" antes de ejecutar. | Ningún simulador sigue el kit que el estudiante tiene en la mano. |
| 2 ✅ | **Más componentes del kit:** potenciómetro, zumbador (con sonido), fotorresistencia, sensor de temperatura, servo, display de 7 segmentos y pulsador de 4 patas. | Cubre las prácticas reales del kit. |
| 3 ✅ | **"Ver la corriente":** puntitos animados que muestran por dónde va la electricidad, y más rápidos cuanta más corriente hay. | Falstad y EveryCircuit lo hacen en diagramas; aquí se vería sobre la protoboard y la placa reales. |
| 4 ✅ | **Proyectos para emprendedores:** termómetro de nevera, contador de clientes y letrero que se prende solo. Cada uno con su lista de piezas y consejos para instalarlo de verdad. Sin precios, porque cambian según el lugar. | Une lo que se aprende con un problema real del negocio. |
| 5 ✅ | **Pasar del simulador a la mesa real:** una guía para armarlo de verdad, con la lista de piezas y una revisión antes de conectar la placa al computador. Falta probarla con el kit en la mano. | El objetivo final es no quemar nada en la vida real. |
| 6 | **Guardar y compartir un circuito** como archivo o enlace, sin cuenta. | Permite que el profesor revise el trabajo de cada estudiante. |
| 7 | **Funcionar 100 % offline e instalable** (PWA), y además publicarlo en GitHub Pages. | Completa la promesa de "sin internet". |

## Fuentes

- [Comparación Tinkercad vs Wokwi (Hackaday)](https://hackaday.io/project/178263-tinkercad-vs-free-wokwi-arduino-simulator/details)
- [Foro Arduino: comparación de Koepel](https://forum.arduino.cc/t/virtual-online-arduino-and-esp32-simulator-wokwi-arduino-simulator-features/698481/3)
- [All3DP: mejores simuladores 2026](https://all3dp.com/es/2/mejor-simulador-arduino-online-offline/)
- [eTechnophiles: 11 simuladores 2026](https://www.etechnophiles.com/best-arduino-simulators)
- [Docs Wokwi LED](https://docs.wokwi.com/parts/wokwi-led)
- [Espressif sobre Wokwi](https://docs.espressif.com/projects/arduino-esp32/en/latest/third_party/wokwi.html)
- [Tutorial Tinkercad (aviso de LED)](https://blogs.baruch.cuny.edu/makerhub/?p=5892)
- [Tinkercad Circuits sin versión offline (Aberystwyth)](https://outreach-hub.aber.ac.uk/InSchool/Engineering/TinkercadCircuits/index.html)
- [Privacidad de menores en Autodesk](https://www.autodesk.com/company/legal-notices-trademarks/privacy-statement/childrens-privacy-statement)
