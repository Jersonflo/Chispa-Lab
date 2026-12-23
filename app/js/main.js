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

  /* ---------- Deshacer ---------- */
  const history = [];
  let snapshot = '';
  const takeSnapshot = () => JSON.stringify([C.state.components.map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k[0] !== '_'))), C.state.wires]);
  function undo() {
    if (!history.length) return;
    const [components, wires] = JSON.parse(history.pop());
    C.state.components = components;
    C.state.wires = wires;
    changed(true);
    C.workspace.select(null);
    C.workspace.renderAll();
  }

  function changed(isUndo) {
    if (!isUndo && snapshot) { history.push(snapshot); if (history.length > 60) history.shift(); }
    snapshot = takeSnapshot();
    $('#btn-undo').disabled = !history.length;
    C.state.version++;
    C.sim.markDirty();
    C.diagnose.circuitChanged();
    if (C.board.fault === 'short' && !C.circuit.shortWires(C.state).length) {
      C.board.fault = null;
      setRunningUI(false, 'Apagada');
    }
    userEdited = true;
    save();
  }

  function setState(data) {
    C.state.components = data.components.map((c) => ({ rot: 0, props: {}, ...c }));
    C.state.wires = data.wires || [];
    C.state.code = data.code || '';
    C.state.version++;
    history.length = 0;
    snapshot = takeSnapshot();
    $('#btn-undo').disabled = true;
    C.sim.live = {};
    C.board.fault = null;
    C.diagnose.clear();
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
        // Circuitos guardados con la distribución anterior: se corren junto con la protoboard
        const bb = data.components.find((c) => c.type === 'breadboard'), dx = C.LAYOUT.bb.x - bb.x, dy = C.LAYOUT.bb.y - bb.y;
        if (dx || dy) for (const c of data.components) Object.assign(c, c.type === 'uno' ? C.LAYOUT.uno : { x: c.x + dx, y: c.y + dy });
        setState(data);
        C.guide.set(C.findLesson(data.lesson));
        return;
      }
    } catch (e) { /* datos dañados: se carga el ejemplo */ }
    setState(C.examples[0].build());
  }

  /* ---------- Paleta de componentes ---------- */
  const GROUPS = [
    { id: 'out', title: 'Salidas', note: 'La placa las controla' },
    { id: 'in', title: 'Entradas', note: 'La placa las lee' },
    { id: 'safe', title: 'Protección', note: 'Cuida a las demás' },
  ];
  const PALETTE = [
    { label: 'LED', note: 'Luz. Eliges el color al seleccionarlo.', type: 'led', group: 'out' },
    { label: 'Resistencia', note: 'Limita la corriente. Escribes su valor.', type: 'resistor', group: 'safe' },
    { label: 'Pulsador', note: 'Botón: une sus dos lados al presionarlo.', type: 'button', group: 'in' },
    { label: 'Potenciómetro', note: 'Perilla para dar un valor entre 0 y 5V.', type: 'potentiometer', group: 'in' },
    { label: 'Zumbador', note: 'Hace sonidos.', type: 'buzzer', group: 'out' },
    { label: 'Sensor de luz', note: 'Mide si hay luz u oscuridad.', type: 'photoresistor', group: 'in' },
    { label: 'Temperatura', note: 'Sensor LM35: mide los grados.', type: 'lm35', group: 'in' },
    { label: 'Servomotor', note: 'Motor que gira de 0 a 180 grados.', type: 'servo', group: 'out' },
    { label: 'Display', note: 'Muestra un número del 0 al 9.', type: 'sevenseg', group: 'out' },
  ];

  C.miniSvg = miniSvg;
  function miniSvg(type, props) {
    const def = C.defs[type];
    const b = def.bounds;
    const comp = { id: 'p', type, x: 0, y: 0, rot: 0, props };
    return `<svg viewBox="${b.x - 4} ${b.y - 4} ${b.w + 8} ${b.h + 8}" class="mini">${def.render(comp, {})}</svg>`;
  }

  function buildPalette() {
    const box = $('#palette');
    box.innerHTML = '';
    for (const g of GROUPS) {
      const sec = document.createElement('div');
      sec.className = 'pal-group pal-' + g.id;
      sec.innerHTML = `<h3>${g.title} <small>${g.note}</small></h3><div class="palette"></div>`;
      box.appendChild(sec);
    }
    for (const item of PALETTE) {
      const btn = document.createElement('button');
      btn.className = 'palette-item';
      btn.dataset.type = item.type;
      btn.title = `Agregar ${item.label}. ${item.note}`;
      btn.innerHTML = miniSvg(item.type, { ...C.defs[item.type].defaultProps }) + `<strong>${C.esc(item.label)}</strong>`;
      btn.addEventListener('click', () => addComponent(item));
      box.querySelector(`.pal-${item.group} .palette`).appendChild(btn);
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
    const L = C.LAYOUT.bb;
    let x = 0, y = 0, found = false;
    for (let row = 0; row < 12 && !found; row++) {
      y = Math.round((L.y - 14 - b.y - b.h) / 10) * 10 - row * 50;
      for (x = Math.ceil((L.x + 10 - b.x) / 10) * 10; x + b.x + b.w < L.x + 640 && !found; x += 20) if (free(x, y)) { found = true; break; }
    }
    const comp = { id: item.type + n, type: item.type, x, y, rot: 0, props: { ...(def.defaultProps || {}), ...((C.builder.wants(item.type) || {}).props || {}) } };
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
      box.appendChild(actionRow([['trash', 'Borrar cable', () => deleteSel(sel)]]));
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
    box.appendChild(actionRow([['rotate', 'Girar', () => rotate(comp.id)], ['trash', 'Borrar', () => deleteSel(sel)]]));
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
    for (const [icon, label, fn] of actions) {
      const b = document.createElement('button');
      b.className = 'btn btn-small';
      b.innerHTML = C.icon(icon) + C.esc(label);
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
    C.builder.render();
  }

  async function run() {
    if (RT.running) return;
    C.events.reset();
    C.events.clear();
    C.diagnose.clear();
    C.serial.clear();
    C.editor.clearErrors();
    C.sound.unlock();
    C.guide.beforeRun();
    for (const c of C.state.components) {
      if (c.damage && c.damage.burned) C.events.emit({ level: 'warn', key: 'still-burned-' + c.id, compId: c.id, burned: true, title: `${C.defs[c.type].name}: sigue dañado`, text: 'Se dañó en una prueba anterior y ya no funciona.', tip: 'Corrige la causa y usa "Reemplazar dañados" para poner uno nuevo.' });
    }
    C.board.reset();
    C.board.powered = true;
    C.state.code = C.editor.get();
    setRunningUI(true, 'Funcionando');
    const res = await RT.start(C.state.code, { onError });
    if (res.ok && !RT.running) return; // el programa ya falló y onError lo informó
    if (!res.ok) {
      C.board.powered = false;
      C.editor.markErrors(res.errors.map((e) => e.line));
      res.errors.slice().reverse().forEach((e) => C.events.emit({ level: 'error', title: 'Error en el código', text: e.msg, line: e.line }));
      showTab('messages');
      C.editor.show('code');
      setRunningUI(false, 'El código tiene un error: mira la línea roja', 'error');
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
    setRunningUI(false, text || 'Apagada', kind);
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
    C.diagnose.clear();
    changed();
    C.workspace.renderAll();
    C.events.emit({
      level: 'ok', title: count ? 'Componentes reemplazados' : 'No había nada dañado',
      text: count ? 'Todo quedó como nuevo. En el simulador no cuesta nada; en la vida real habría que comprar repuestos.' : 'Todos los componentes están bien.',
    });
  }

  /* ---------- Tooltip (multímetro) ---------- */
  const energy = (v) => (v < 0.05 ? 'Sin energía (0 voltios)' : `Tiene energía: ${v.toFixed(1)} voltios`);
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
        s += floating ? '<br><span class="tip-v">No está conectado a nada</span>' : `<br><span class="tip-v">${energy(C.sim.pointVoltage(t.point))}</span>`;
      }
      if (C.workspace.wireStart) s += '<br><em>Haz clic para terminar el cable aquí</em>';
      else s += '<br><em>Clic para empezar un cable</em>';
      return s;
    }
    if (t.wire) {
      const w = C.state.wires.find((x) => x.id === t.wire);
      if (!w) return '';
      let s = '<strong>Cable</strong>';
      if (powered) s += `<br><span class="tip-v">${energy(C.sim.pointVoltage(w.from))}</span>`;
      return s + '<br><em>Clic para seleccionar · Supr para borrar</em>';
    }
    if (t.comp) {
      const comp = C.state.components.find((c) => c.id === t.comp);
      if (!comp) return '';
      const def = C.defs[comp.type];
      const txt = def.describe ? def.describe(comp, powered ? C.sim.live[comp.id] : null) : def.name;
      return `<strong>${C.esc(txt).replace(/\n/, '</strong><br>').replace(/\n/g, '<br>')}` + '<br><em>Arrastra para mover · R para girar</em>';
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
    if (open) $('#help-close').focus();
    if (!open) try { localStorage.setItem(STORE + '-help', '1'); } catch (e) { /* nada */ }
  }

  /* ---------- Ciclo de dibujo ---------- */
  let lastFrame = 0, lastSolved = -1, lastBroken = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    C.controls.render(() => { C.sim.markDirty(); save(); });
    let moved = false, broken = 0;
    for (const comp of C.state.components) {
      const def = C.defs[comp.type];
      if (comp.damage && (comp.damage.burned || Object.keys(comp.damage.pins || {}).length)) broken++;
      if (def.animate && def.animate(comp, C.sim.live[comp.id], dt)) moved = true;
    }
    if (broken !== lastBroken) {
      lastBroken = broken;
      $('#btn-repair').classList.toggle('btn-alert', broken > 0);
    }
    if (C.sim.dirty) C.sim.solveNow();
    // El programa también calcula el circuito al leer un pin: por eso se compara el contador.
    if (moved && C.sim.solved === lastSolved) C.workspace.renderLive();
    if (C.sim.solved !== lastSolved) {
      lastSolved = C.sim.solved;
      C.workspace.renderLive();
      C.sound.update();
      C.guide.update();
      C.flowView.update();
      if (tipTarget) $('#tooltip').innerHTML = tipHtml(tipTarget);
    }
    C.flowView.step(dt);
    C.explain.mark(RT.running ? RT.line : null);
    requestAnimationFrame(frame);
  }

  /* ---------- Inicio ---------- */
  function init() {
    C.events.init($('#messages'), $('#msg-count'));
    C.serial.init($('#serial'));
    C.explain.init($('#view-explain'), (code) => {
      const again = RT.running;
      C.editor.set(code);
      C.state.code = code;
      userEdited = true;
      save();
      if (again) { stop(); run(); } // el cambio se ve de una vez
    }, (line) => C.editor.goToLine(line));
    C.editor.init($('#code'), $('#gutter'), $('#code-paint'), (code) => { C.state.code = code; userEdited = true; save(); });
    C.workspace.init($('#workspace'), {
      onChange: () => { changed(); C.workspace.renderAll(); },
      onSelect: showProps,
      onDelete: deleteSel,
      onRotate: rotate,
      onWiring: (on) => { $('#status').dataset.wiring = on ? '1' : ''; },
      showTip, moveTip, hideTip,
    });
    C.diagnose.init($('#callout'), { repair });
    C.events.on((ev) => {
      if (ev.burned) { setTimeout(() => C.workspace.flash(ev.compId), 0); save(); C.sim.markDirty(); }
      if (ev.action === 'short') {
        C.board.fault = 'short';
        setTimeout(() => stop('Se apagó por un cortocircuito', 'error'), 0);
      }
      if (ev.level === 'danger' || ev.level === 'error') showTab('messages');
    });

    buildPalette();
    document.querySelectorAll('[data-mini]').forEach((el) => { el.innerHTML = miniSvg(el.dataset.mini, { ...C.defs[el.dataset.mini].defaultProps }); });
    refreshWireSwatches();
    buildExamples();
    C.guide.init({
      load: loadLesson,
      showParts: () => showSide('parts'),
      wireColor: (color) => { if (C.workspace.wireColor !== color) { C.workspace.wireColor = color; refreshWireSwatches(); } },
      doStep: () => {
        if (!C.builder.current()) return;
        const id = C.builder.doIt(); changed(); C.workspace.renderAll(); if (id) C.workspace.flash(id); },
    });
    C.benchView.init();
    restore();
    userEdited = false;
    showSide(C.guide.lesson ? 'parts' : 'learn');
    document.querySelectorAll('.side-tab').forEach((t) => t.addEventListener('click', () => showSide(t.dataset.side)));
    $('#btn-sound').addEventListener('click', (e) => {
      C.sound.setMuted(!C.sound.muted);
      e.currentTarget.innerHTML = C.icon(C.sound.muted ? 'mute' : 'sound');
      e.currentTarget.title = C.sound.muted ? 'Activar el sonido' : 'Silenciar';
    });

    window.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!$('#help').hidden) showHelp(false); C.guide.closeSheet(); C.benchView.close(); });
    $('#help-lesson').addEventListener('click', () => { showHelp(false); C.guide.open(C.lessons[0]); });
    $('#btn-run').addEventListener('click', run);
    $('#btn-stop').addEventListener('click', () => stop());
    $('#btn-repair').addEventListener('click', repair);
    $('#btn-undo').addEventListener('click', undo);
    window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); undo(); } });
    $('#btn-flow').addEventListener('click', (e) => {
      C.flowView.on = !C.flowView.on;
      e.currentTarget.setAttribute('aria-pressed', C.flowView.on);
      C.flowView.update();
    });
    document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => C.editor.show(b.dataset.view)));
    $('#btn-help').addEventListener('click', () => showHelp(true));
    $('#help-close').addEventListener('click', () => showHelp(false));
    $('#help').addEventListener('click', (e) => { if (e.target.id === 'help') showHelp(false); });
    $('#btn-clear-serial').addEventListener('click', () => C.serial.clear());
    $('#zoom-in').addEventListener('click', () => C.workspace.zoom(1 / 1.25));
    $('#zoom-out').addEventListener('click', () => C.workspace.zoom(1.25));
    $('#zoom-fit').addEventListener('click', () => C.workspace.fit());
    C.workspace.fit();
    document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));

    setRunningUI(false, 'Apagada');
    C.events.emit({ level: 'info', title: '¡Bienvenido a Chispa Lab!', text: 'Aquí aparece todo lo que pasa con tu circuito: si algo falla, te decimos dónde y cómo se arregla.' });
    let seenHelp = false;
    try { seenHelp = !!localStorage.getItem(STORE + '-help'); } catch (e) { /* nada */ }
    if (!seenHelp) showHelp(true);
    requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
