/* Chispa Lab · Une todas las piezas: estado, paleta, ejemplos y ejecución. */
(function () {
  'use strict';
  const C = window.Chispa;
  const $ = (sel) => document.querySelector(sel);
  const STORE = 'chispa-lab-v1';
  const RT = C.interpreter.runtime;

  C.state = { components: [], wires: [], code: '', version: 0 };
  let userEdited = false;
  let tipTarget = null;

  /* ---------- Guardado ---------- */
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const data = {
          // Lo que empieza con "_" es momentáneo (botón presionado, ángulo del servo) y no se guarda
          components: C.state.components.map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k[0] !== '_'))),
          wires: C.state.wires,
          code: C.state.code,
          lesson: C.guide.lesson ? C.guide.lesson.id : null,
        };
        localStorage.setItem(STORE, JSON.stringify(data));
      } catch (e) { /* almacenamiento no disponible */ }
    }, 300);
  }

  function changed() {
    C.state.version++;
    C.sim.markDirty();
    userEdited = true;
    save();
  }

  function setState(data) {
    C.state.components = data.components.map((c) => ({ rot: 0, props: {}, ...c }));
    C.state.wires = data.wires || [];
    C.state.code = data.code || '';
    C.state.version++;
    C.sim.live = {};
    C.sim.markDirty();
    C.workspace.select(null);
    C.workspace.renderAll();
    C.editor.set(C.state.code);
    save();
  }

  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (data && data.components && data.components.some((c) => c.type === 'uno') && data.components.some((c) => c.type === 'breadboard')) {
        setState(data);
        C.guide.set(C.lessons.find((l) => l.id === data.lesson) || null);
        return;
      }
    } catch (e) { /* datos dañados: se carga el ejemplo */ }
    setState(C.examples[0].build());
  }

  /* ---------- Paleta de componentes ---------- */
  const PALETTE = [
    { label: 'LED', note: 'Luz. Eliges el color al seleccionarlo.', type: 'led' },
    { label: 'Resistencia', note: 'Limita la corriente. Escribes su valor.', type: 'resistor' },
    { label: 'Pulsador', note: 'Botón: une sus dos lados al presionarlo.', type: 'button' },
    { label: 'Potenciómetro', note: 'Perilla para dar un valor entre 0 y 5V.', type: 'potentiometer' },
    { label: 'Zumbador', note: 'Hace sonidos.', type: 'buzzer' },
    { label: 'Sensor de luz', note: 'Mide si hay luz u oscuridad.', type: 'photoresistor' },
    { label: 'Temperatura', note: 'Sensor LM35: mide los grados.', type: 'lm35' },
    { label: 'Servomotor', note: 'Motor que gira de 0 a 180 grados.', type: 'servo' },
    { label: 'Display', note: 'Muestra un número del 0 al 9.', type: 'sevenseg' },
  ];

  function miniSvg(type, props) {
    const def = C.defs[type];
    const b = def.bounds;
    const comp = { id: 'p', type, x: 0, y: 0, rot: 0, props };
    return `<svg viewBox="${b.x - 4} ${b.y - 4} ${b.w + 8} ${b.h + 8}" class="mini">${def.render(comp, {})}</svg>`;
  }

  function buildPalette() {
    const box = $('#palette');
    box.innerHTML = '';
    for (const item of PALETTE) {
      const btn = document.createElement('button');
      btn.className = 'palette-item';
      btn.title = `Agregar ${item.label}. ${item.note}`;
      btn.innerHTML = miniSvg(item.type, { ...C.defs[item.type].defaultProps }) + `<strong>${C.esc(item.label)}</strong>`;
      btn.addEventListener('click', () => addComponent(item));
      box.appendChild(btn);
    }
  }

  function addComponent(item) {
    const def = C.defs[item.type];
    let n = 1;
    while (C.state.components.some((c) => c.id === item.type + n)) n++;
    // Busca un espacio libre encima de la protoboard
    const b = def.bounds;
    const others = C.state.components.filter((c) => !C.defs[c.type].fixed).map((c) => {
      const o = C.defs[c.type].bounds;
      const p = C.geom.rotate(o.x, o.y, c.rot), q = C.geom.rotate(o.x + o.w, o.y + o.h, c.rot);
      return { x0: c.x + Math.min(p.x, q.x), x1: c.x + Math.max(p.x, q.x), y0: c.y + Math.min(p.y, q.y), y1: c.y + Math.max(p.y, q.y) };
    });
    const free = (px, py) => !others.some((o) => px + b.x < o.x1 + 6 && px + b.x + b.w > o.x0 - 6 && py + b.y < o.y1 + 4 && py + b.y + b.h > o.y0 - 4);
    let x = 0, y = 0, found = false;
    for (let row = 0; row < 12 && !found; row++) {
      y = Math.round((98 - b.y - b.h) / 10) * 10 - row * 50;
      for (x = Math.ceil((480 - b.x) / 10) * 10; x + b.x + b.w < 1110 && !found; x += 20) if (free(x, y)) { found = true; break; }
    }
    const comp = { id: item.type + n, type: item.type, x, y, rot: 0, props: { ...(def.defaultProps || {}) } };
    C.state.components.push(comp);
    changed();
    C.workspace.renderAll();
    if (y + b.y < C.workspace.view.y) C.workspace.fit();
    C.workspace.select({ kind: 'comp', id: comp.id });
    C.workspace.flash(comp.id);
  }

  /* ---------- Colores de cable ---------- */
  const WIRE_COLORS = [['#f2b705', 'amarillo'], ['#d63a2f', 'rojo (5V)'], ['#222222', 'negro (GND)'], ['#2f80ed', 'azul'], ['#1fae4b', 'verde'], ['#f07c1a', 'naranja'], ['#8a43c9', 'morado'], ['#e9eef2', 'blanco']];

  function buildSwatches(box, current, onPick) {
    box.innerHTML = '';
    for (const [color, name] of WIRE_COLORS) {
      const b = document.createElement('button');
      b.className = 'swatch' + (color === current ? ' active' : '');
      b.style.background = color;
      b.title = 'Cable ' + name;
      b.addEventListener('click', () => onPick(color));
      box.appendChild(b);
    }
  }

  function refreshWireSwatches() {
    buildSwatches($('#wire-colors'), C.workspace.wireColor, (color) => {
      C.workspace.wireColor = color;
      refreshWireSwatches();
    });
  }

  /* ---------- Propiedades del elemento seleccionado ---------- */
  function showProps(sel) {
    const sec = $('#props-section');
    const box = $('#props');
    if (!sel) { sec.hidden = true; return; }
    sec.hidden = false;
    box.innerHTML = '';
    if (sel.kind === 'wire') {
      const w = C.state.wires.find((x) => x.id === sel.id);
      if (!w) { sec.hidden = true; return; }
      box.innerHTML = '<p class="prop-title">Cable</p><div class="swatches" id="sel-wire-colors"></div>';
      buildSwatches($('#sel-wire-colors'), w.color, (color) => { w.color = color; save(); C.workspace.renderWires(); showProps(sel); });
      box.appendChild(actionRow([['🗑 Borrar cable', () => deleteSel(sel)]]));
      return;
    }
    const comp = C.state.components.find((c) => c.id === sel.id);
    if (!comp) { sec.hidden = true; return; }
    const def = C.defs[comp.type];
    box.innerHTML = `<p class="prop-title">${C.esc(def.name)}</p>` + (def.help ? `<p class="prop-help">${C.esc(def.help)}</p>` : '');
    for (const ed of def.editable || []) {
      if (ed.kind === 'color') box.appendChild(colorEditor(comp, ed));
      else if (ed.kind === 'ohms') box.appendChild(ohmsEditor(comp, ed));
      else if (ed.kind === 'choice') box.appendChild(choiceEditor(comp, ed));
    }
    box.appendChild(actionRow([['↻ Girar (R)', () => rotate(comp.id)], ['🗑 Borrar (Supr)', () => deleteSel(sel)]]));
  }

  function applyProp(comp, key, value) {
    comp.props[key] = value;
    changed();
    C.workspace.renderAll();
    C.workspace.select({ kind: 'comp', id: comp.id });
  }

  function choiceEditor(comp, ed) {
    const wrap = document.createElement('div');
    wrap.className = 'prop-block';
    wrap.innerHTML = `<span>${C.esc(ed.label)}</span><div class="chips"></div><p class="prop-note">${C.esc(ed.note || '')}</p>`;
    for (const o of ed.options) {
      const b = document.createElement('button');
      b.className = 'chip' + (comp.props[ed.key] === o.value ? ' active' : '');
      b.textContent = o.label;
      b.addEventListener('click', () => applyProp(comp, ed.key, o.value));
      wrap.querySelector('.chips').appendChild(b);
    }
    return wrap;
  }

  function colorEditor(comp, ed) {
    const wrap = document.createElement('div');
    wrap.className = 'prop-block';
    wrap.innerHTML = `<span>${C.esc(ed.label)}</span>`;
    const row = document.createElement('div');
    row.className = 'swatches';
    for (const o of ed.options) {
      const b = document.createElement('button');
      b.className = 'swatch labeled' + (comp.props[ed.key] === o.value ? ' active' : '');
      b.innerHTML = `<i style="background:${o.swatch}"></i>${C.esc(o.label)}`;
      b.addEventListener('click', () => applyProp(comp, ed.key, o.value));
      row.appendChild(b);
    }
    wrap.appendChild(row);
    return wrap;
  }

  // Valor de la resistencia: número + unidad, con valores comunes del kit.
  function ohmsEditor(comp, ed) {
    const ohms = comp.props[ed.key];
    const unit = ohms >= 1e6 ? 1e6 : ohms >= 1000 ? 1000 : 1;
    const wrap = document.createElement('div');
    wrap.className = 'prop-block';
    wrap.innerHTML = `<span>${C.esc(ed.label)}</span>
      <div class="ohms-row"><input type="number" min="0" step="any" value="${+(ohms / unit).toPrecision(4)}" aria-label="Valor de la resistencia">
      <select aria-label="Unidad"><option value="1">Ω</option><option value="1000">kΩ</option><option value="1000000">MΩ</option></select></div>
      <div class="chips"></div><p class="prop-note"></p><p class="prop-error" hidden></p>`;
    const input = wrap.querySelector('input');
    const sel = wrap.querySelector('select');
    const err = wrap.querySelector('.prop-error');
    sel.value = String(unit);
    wrap.querySelector('.prop-note').textContent = 'Colores: ' + C.resistor.bandText(ohms) + '. Para un LED usa 220 Ω a 1 kΩ.';
    const commit = () => {
      const v = Number(input.value) * Number(sel.value);
      if (!isFinite(v) || v < ed.min || v > ed.max) {
        err.hidden = false;
        err.textContent = `Escribe un valor entre ${C.fmt.ohms(ed.min)} y ${C.fmt.ohms(ed.max)}.`;
        return;
      }
      if (v !== comp.props[ed.key]) applyProp(comp, ed.key, Math.round(v * 100) / 100);
    };
    input.addEventListener('change', commit);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); });
    sel.addEventListener('change', commit);
    const chips = wrap.querySelector('.chips');
    for (const v of ed.common) {
      const b = document.createElement('button');
      b.className = 'chip' + (v === ohms ? ' active' : '');
      b.textContent = C.fmt.ohms(v);
      b.addEventListener('click', () => applyProp(comp, ed.key, v));
      chips.appendChild(b);
    }
    return wrap;
  }

  function actionRow(actions) {
    const row = document.createElement('div');
    row.className = 'prop-actions';
    for (const [label, fn] of actions) {
      const b = document.createElement('button');
      b.className = 'btn btn-small';
      b.textContent = label;
      b.addEventListener('click', fn);
      row.appendChild(b);
    }
    return row;
  }

  function deleteSel(sel) {
    if (sel.kind === 'wire') {
      C.state.wires = C.state.wires.filter((w) => w.id !== sel.id);
    } else {
      const comp = C.state.components.find((c) => c.id === sel.id);
      if (!comp || C.defs[comp.type].fixed) return;
      C.state.components = C.state.components.filter((c) => c.id !== sel.id);
      C.state.wires = C.state.wires.filter((w) => !w.from.startsWith(sel.id + ':') && !w.to.startsWith(sel.id + ':'));
      delete C.sim.live[sel.id];
    }
    changed();
    C.workspace.select(null);
    C.workspace.renderAll();
  }

  function rotate(id) {
    const comp = C.state.components.find((c) => c.id === id);
    if (!comp || C.defs[comp.type].fixed) return;
    comp.rot = ((comp.rot || 0) + 90) % 360;
    C.workspace.snap(comp);
    changed();
    C.workspace.renderAll();
  }

  /* ---------- Ejemplos ---------- */
  function buildExamples() {
    const box = $('#examples');
    const items = C.examples.concat([{ id: 'empty', title: 'Mesa vacía', level: 'Libre', description: 'Solo la placa y la protoboard, para armar tu propio circuito.' }]);
    for (const ex of items) {
      const b = document.createElement('button');
      b.className = 'example';
      b.innerHTML = `<span class="ex-level">${C.esc(ex.level)}</span><strong>${C.esc(ex.title)}</strong><small>${C.esc(ex.description)}</small>`;
      b.addEventListener('click', () => {
        if (!confirmReplace()) return;
        stop();
        C.guide.set(null);
        if (ex.id === 'empty') {
          const base = C.examples[0].build();
          setState({ components: base.components.filter((c) => C.defs[c.type].fixed), wires: [], code: 'void setup() {\n  \n}\n\nvoid loop() {\n  \n}\n' });
        } else setState(ex.build());
        C.workspace.fit();
        userEdited = false;
        C.events.clear();
        C.events.emit({ level: 'info', title: 'Ejemplo: ' + ex.title, text: ex.description, tip: 'Presiona ▶ Ejecutar para probarlo.' });
      });
      box.appendChild(b);
    }
  }

  const confirmReplace = () => !userEdited || confirm('Se reemplazará el circuito y el código actuales. ¿Continuar?');

  /* ---------- Lecciones ---------- */
  function loadLesson(data, lesson) {
    if (!confirmReplace()) return false;
    stop();
    C.events.reset();
    C.events.clear();
    C.serial.clear();
    setState(data);
    C.guide.set(lesson);
    C.workspace.fit();
    userEdited = false;
    save();
    return true;
  }

  function showSide(name) {
    document.querySelectorAll('.side-tab').forEach((t) => t.classList.toggle('active', t.dataset.side === name));
    $('#side-learn').hidden = name !== 'learn';
    $('#side-parts').hidden = name !== 'parts';
  }

  /* ---------- Ejecución ---------- */
  function setRunningUI(on, text, kind) {
    $('#btn-run').disabled = on;
    $('#btn-stop').disabled = !on;
    const st = $('#status');
    st.textContent = text;
    st.className = 'status ' + (kind || (on ? 'on' : 'off'));
    C.workspace.svg.classList.toggle('powered', on);
  }

  async function run() {
    if (RT.running) return;
    C.events.reset();
    C.events.clear();
    C.serial.clear();
    C.editor.clearErrors();
    C.sound.unlock();
    C.guide.beforeRun();
    C.board.reset();
    C.board.powered = true;
    C.state.code = C.editor.get();
    setRunningUI(true, 'Placa encendida · el programa está corriendo');
    const res = await RT.start(C.state.code, { onError });
    if (res.ok && !RT.running) return; // el programa ya falló y onError lo informó
    if (!res.ok) {
      C.board.powered = false;
      C.editor.markErrors(res.errors.map((e) => e.line));
      res.errors.slice().reverse().forEach((e) => C.events.emit({ level: 'error', title: 'Error en el código', text: e.msg, line: e.line }));
      showTab('messages');
      setRunningUI(false, 'El código tiene errores: revisa los avisos', 'error');
      C.sim.markDirty();
      return;
    }
    C.sim.markDirty();
  }

  function stop(text, kind) {
    RT.stop();
    const fault = C.board.fault;
    C.board.reset();
    C.board.fault = fault;
    C.board.powered = false;
    C.board.serialActive = false;
    C.sim.markDirty();
    setRunningUI(false, text || 'Placa apagada', kind);
  }

  function onError(e) {
    C.editor.markErrors([e.line]);
    C.events.emit({ level: 'error', title: 'El programa se detuvo', text: e.msg, line: e.line });
    showTab('messages');
    stop('El programa se detuvo por un error', 'error');
  }

  function repair() {
    let count = 0;
    for (const c of C.state.components) {
      if (c.damage && (c.damage.burned || (c.damage.pins && Object.keys(c.damage.pins).length))) count++;
      delete c.damage;
    }
    C.board.fault = null;
    C.events.reset();
    changed();
    C.workspace.renderAll();
    C.events.emit({
      level: 'ok', title: count ? 'Componentes reemplazados' : 'No había nada dañado',
      text: count ? 'Todo quedó como nuevo. En el simulador no cuesta nada; en la vida real habría que comprar repuestos.' : 'Todos los componentes están bien.',
    });
  }

  /* ---------- Tooltip (multímetro) ---------- */
  function tipHtml(t) {
    const powered = C.board.powered;
    if (t.point) {
      const [cid, pid] = t.point.split(':');
      const comp = C.state.components.find((c) => c.id === cid);
      if (!comp) return '';
      const pin = C.geom.pinsOf(comp).find((p) => p.id === pid);
      let s = `<strong>${C.esc(pin ? pin.label : pid)}</strong>`;
      if (powered) {
        const floating = C.sim.pointFloating(t.point);
        s += floating ? '<br><span class="tip-v">Sin conexión (flotando)</span>' : `<br><span class="tip-v">Voltaje: ${C.fmt.V(C.sim.pointVoltage(t.point))}</span>`;
      }
      if (C.workspace.wireStart) s += '<br><em>Haz clic para terminar el cable aquí</em>';
      else s += '<br><em>Clic para empezar un cable</em>';
      return s;
    }
    if (t.wire) {
      const w = C.state.wires.find((x) => x.id === t.wire);
      if (!w) return '';
      let s = '<strong>Cable</strong>';
      if (powered) s += `<br><span class="tip-v">Voltaje: ${C.fmt.V(C.sim.pointVoltage(w.from))}</span>`;
      return s + '<br><em>Clic para seleccionar · Supr para borrar</em>';
    }
    if (t.comp) {
      const comp = C.state.components.find((c) => c.id === t.comp);
      if (!comp) return '';
      const def = C.defs[comp.type];
      const txt = def.describe ? def.describe(comp, powered ? C.sim.live[comp.id] : null) : def.name;
      return C.esc(txt).replace(/\n/g, '<br>') + '<br><em>Arrastra para mover · R para girar</em>';
    }
    return '';
  }

  function showTip(e, t) {
    tipTarget = t;
    const tip = $('#tooltip');
    tip.innerHTML = tipHtml(t);
    tip.hidden = !tip.innerHTML;
    moveTip(e);
  }
  function moveTip(e) {
    const tip = $('#tooltip');
    const stage = $('.stage').getBoundingClientRect();
    let x = e.clientX - stage.left + 16, y = e.clientY - stage.top + 16;
    if (x + tip.offsetWidth > stage.width - 8) x = e.clientX - stage.left - tip.offsetWidth - 12;
    if (y + tip.offsetHeight > stage.height - 8) y = e.clientY - stage.top - tip.offsetHeight - 12;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }
  function hideTip() { tipTarget = null; $('#tooltip').hidden = true; }

  /* ---------- Pestañas y ayuda ---------- */
  function showTab(name) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $('#panel-messages').hidden = name !== 'messages';
    $('#panel-serial').hidden = name !== 'serial';
    if (name === 'messages') { C.events.unread = 0; C.events.updateBadge(); }
  }

  function showHelp(open) {
    $('#help').hidden = !open;
    if (!open) try { localStorage.setItem(STORE + '-help', '1'); } catch (e) { /* nada */ }
  }

  /* ---------- Ciclo de dibujo ---------- */
  let lastFrame = 0, lastSolved = -1;
  function frame(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    C.controls.render(() => { C.sim.markDirty(); save(); });
    let moved = false;
    for (const comp of C.state.components) {
      const def = C.defs[comp.type];
      if (def.animate && def.animate(comp, C.sim.live[comp.id], dt)) moved = true;
    }
    if (C.sim.dirty) C.sim.solveNow();
    // El programa también calcula el circuito al leer un pin: por eso se compara el contador.
    if (moved && C.sim.solved === lastSolved) C.workspace.renderLive();
    if (C.sim.solved !== lastSolved) {
      lastSolved = C.sim.solved;
      C.workspace.renderLive();
      C.sound.update();
      C.guide.update();
      if (tipTarget) $('#tooltip').innerHTML = tipHtml(tipTarget);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Inicio ---------- */
  function init() {
    C.events.init($('#messages'), $('#msg-count'));
    C.serial.init($('#serial'));
    C.editor.init($('#code'), $('#gutter'), (code) => { C.state.code = code; userEdited = true; save(); });
    C.workspace.init($('#workspace'), {
      onChange: () => { changed(); C.workspace.renderAll(); },
      onSelect: showProps,
      onDelete: deleteSel,
      onRotate: rotate,
      onWiring: (on) => { $('#status').dataset.wiring = on ? '1' : ''; },
      showTip, moveTip, hideTip,
    });
    C.events.on((ev) => {
      if (ev.burned) { setTimeout(() => C.workspace.flash(ev.compId), 0); save(); C.sim.markDirty(); }
      if (ev.action === 'short') {
        C.board.fault = 'short';
        setTimeout(() => stop('Placa apagada por cortocircuito: corrige el circuito y vuelve a ejecutar', 'error'), 0);
      }
      if (ev.level === 'danger' || ev.level === 'error') showTab('messages');
    });

    buildPalette();
    refreshWireSwatches();
    buildExamples();
    C.guide.init({ load: loadLesson, showParts: () => showSide('parts') });
    restore();
    userEdited = false;
    showSide(C.guide.lesson ? 'parts' : 'learn');
    document.querySelectorAll('.side-tab').forEach((t) => t.addEventListener('click', () => showSide(t.dataset.side)));
    $('#btn-sound').addEventListener('click', (e) => {
      C.sound.setMuted(!C.sound.muted);
      e.currentTarget.textContent = C.sound.muted ? '🔇' : '🔊';
      e.currentTarget.title = C.sound.muted ? 'Activar el sonido' : 'Silenciar';
    });

    $('#btn-run').addEventListener('click', run);
    $('#btn-stop').addEventListener('click', () => stop());
    $('#btn-repair').addEventListener('click', repair);
    $('#btn-help').addEventListener('click', () => showHelp(true));
    $('#help-close').addEventListener('click', () => showHelp(false));
    $('#help').addEventListener('click', (e) => { if (e.target.id === 'help') showHelp(false); });
    $('#btn-clear-serial').addEventListener('click', () => C.serial.clear());
    $('#zoom-in').addEventListener('click', () => C.workspace.zoom(1 / 1.25));
    $('#zoom-out').addEventListener('click', () => C.workspace.zoom(1.25));
    $('#zoom-fit').addEventListener('click', () => C.workspace.fit());
    C.workspace.fit();
    document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));

    setRunningUI(false, 'Placa apagada · presiona ▶ Ejecutar');
    C.events.emit({ level: 'info', title: '¡Bienvenido a Chispa Lab!', text: 'Arma el circuito, escribe el código y presiona ▶ Ejecutar. Si algo se quema, aquí te explicamos por qué.' });
    let seenHelp = false;
    try { seenHelp = !!localStorage.getItem(STORE + '-help'); } catch (e) { /* nada */ }
    if (!seenHelp) showHelp(true);
    requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
