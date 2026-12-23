/* Chispa Lab · Panel de la lección activa y controles de sensores. */
(function () {
  'use strict';
  const C = window.Chispa;
  const $ = (s) => document.querySelector(s);
  const DONE_KEY = 'chispa-lab-v1-lessons';

  /* Pieza que representa a cada lección en la lista. */
  const FACE = { 'l-blink': 'led', 'l-traffic': 'led', 'l-button': 'button', 'l-pot': 'potentiometer', 'l-buzzer': 'buzzer', 'l-light': 'photoresistor', 'l-temp': 'lm35', 'l-servo': 'servo', 'l-seg': 'sevenseg' };
  const FACE_PROPS = { 'l-traffic': { color: 'green' } };

  /* Busca en la pista los lugares que nombra ("pin 13", "GND", "pata larga del LED")
   * para señalarlos en la placa y en las piezas. */
  function hintPoints(text) {
    if (!text || text.startsWith('¡Cuidado')) return [];
    const out = [];
    for (const m of text.matchAll(/(?:pin |→)(\d+)/g)) out.push('uno:D' + m[1]);
    for (const m of text.matchAll(/\bA[0-5]\b/g)) out.push('uno:' + m[0]);
    if (/\bGND\b/.test(text)) out.push('uno:GND_T', 'uno:GND_1', 'uno:GND_2');
    if (/\b5V\b/.test(text)) out.push('uno:5V');
    const color = (text.match(/LED (rojo|amarillo|verde)/) || [])[1];
    const key = { rojo: 'red', amarillo: 'yellow', verde: 'green' }[color];
    for (const c of C.state.components) {
      if (c.type !== 'led' || (key && c.props.color !== key)) continue;
      if (text.includes('pata larga')) out.push(c.id + ':A');
      if (text.includes('pata corta')) out.push(c.id + ':K');
    }
    return out;
  }

  C.wireArt = '<svg class="mini" viewBox="0 0 60 40"><path d="M8 30 C16 2 44 2 52 30" fill="none" stroke="#2f80ed" stroke-width="5" stroke-linecap="round"/></svg>';

  /* ---------- Lección activa ---------- */
  const G = (C.guide = {
    lesson: null,
    mem: {},
    status: null,
    done: new Set(),
    hooks: null,
    html: '',

    init(hooks) {
      this.hooks = hooks;
      try { this.done = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch (e) { /* nada */ }
      this.renderList();
      $('#guide').addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'exit') this.exit();
        else if (act === 'do') hooks.doStep();
        else if (act === 'solution') hooks.load(C.lessonSolution(this.lesson), this.lesson);
        else if (act === 'restart') hooks.load(C.lessonStart(this.lesson), this.lesson);
        else if (act === 'next') this.open(C.lessons[C.lessons.indexOf(this.lesson) + 1]);
        else if (act === 'sheet') this.showSheet(this.lesson);
        else if (act === 'bench') C.benchView.open(this.lesson);
      });
      $('#sheet').addEventListener('click', (e) => {
        if (e.target.id === 'sheet' || e.target.closest('[data-close]')) this.closeSheet();
        else if (e.target.closest('[data-bench]')) { this.closeSheet(); C.benchView.open(this.sheetOf); }
        else if (e.target.closest('[data-start]')) { this.closeSheet(); this.open(this.sheetOf); }
      });
    },

    renderList() {
      const total = C.lessons.length, ok = C.lessons.filter((l) => this.done.has(l.id)).length;
      $('#progress').innerHTML = `<span><b>${ok}</b> de ${total} lecciones listas</span><i><b style="width:${(100 * ok) / total}%"></b></i>`;
      this.fillList($('#lessons'), C.lessons, (l) => this.open(l));
      this.fillList($('#projects'), C.projects, (l) => this.showSheet(l));
    },

    fillList(box, list, onPick) {
      box.innerHTML = '';
      let level = '';
      list.forEach((l, i) => {
        if (l.level && l.level !== level) {
          level = l.level;
          const h = document.createElement('h3');
          h.textContent = level;
          box.appendChild(h);
        }
        const b = document.createElement('button');
        const done = this.done.has(l.id);
        b.className = 'lesson' + (done ? ' done' : '') + (this.lesson === l ? ' active' : '');
        b.innerHTML = `<span class="lesson-num">${done ? C.icon('check') : i + 1}</span><span class="lesson-txt"><strong>${C.esc(l.title)}</strong><small>${C.esc(l.goal)}</small></span><span class="lesson-face">${C.miniSvg(l.face || FACE[l.id], { ...C.defs[l.face || FACE[l.id]].defaultProps, ...FACE_PROPS[l.id] })}</span>`;
        b.addEventListener('click', () => onPick(l));
        box.appendChild(b);
      });
    },

    /* ---------- Ficha: para qué sirve, qué piezas pide y cómo instalarlo ---------- */
    showSheet(l) {
      this.sheetOf = l;
      this.sheetBack = document.activeElement;
      const active = this.lesson === l;
      const items = C.partsList(l).map((p) => `<li>${p.type === 'wire' ? C.wireArt : C.miniSvg(p.type, { ...C.defs[p.type].defaultProps, ...p.props })}<b>${p.n}</b><span>${C.esc(p.name)}</span></li>`).join('');
      const card = $('#sheet .sheet');
      card.innerHTML = `<h2 id="sheet-title">${C.esc(l.title)}</h2>` +
        (l.problem ? `<div class="sheet-why"><div><h3>El problema</h3><p>${C.esc(l.problem)}</p></div><div><h3>Qué hace</h3><p>${C.esc(l.does)}</p></div></div>` : '') +
        `<h3>Piezas que necesitas</h3><ul class="sheet-parts">${items}</ul>` +
        (l.real ? `<h3>Para instalarlo de verdad</h3><dl class="sheet-real">${l.real.map(([t, d]) => `<div><dt>${C.esc(t)}</dt><dd>${C.esc(d)}</dd></div>`).join('')}</dl>` : '') +
        `<div class="modal-actions">${active ? '<button class="btn btn-run" data-close>Volver al circuito</button>' : '<button class="btn btn-run" data-start>Armarlo en el simulador</button><button class="btn" data-close>Cerrar</button>'}<button class="btn" data-bench>Armarlo con el kit</button></div>`;
      $('#sheet').hidden = false;
      $('#sheet').scrollTop = 0;
      card.querySelector('.modal-actions .btn').focus({ preventScroll: true });
    },

    closeSheet() {
      if ($('#sheet').hidden) return;
      $('#sheet').hidden = true;
      if (this.sheetBack && this.sheetBack.isConnected) this.sheetBack.focus();
    },

    open(lesson) {
      if (!this.hooks.load(C.lessonStart(lesson), lesson)) return;
      this.hooks.showParts();
    },

    // Lo llama la app cuando ya cargó la mesa de la lección.
    set(lesson) {
      this.lesson = lesson;
      C.builder.set(lesson);
      this.mem = {};
      this.html = '';
      $('#guide').hidden = !lesson;
      this.renderList();
      C.workspace.setHints([]);
      document.querySelectorAll('#palette .wanted').forEach((el) => el.classList.remove('wanted'));
      if (lesson) this.update();
      C.builder.render();
    },

    exit() { this.set(null); },

    update() {
      const l = this.lesson;
      if (!l) return;
      const st = (this.status = C.lessonStatus(l, this.mem));
      if (st.done && !this.done.has(l.id)) {
        this.done.add(l.id);
        try { localStorage.setItem(DONE_KEY, JSON.stringify([...this.done])); } catch (e) { /* nada */ }
        this.renderList();
        C.events.emit({ level: 'ok', title: `¡${l.project ? 'Proyecto terminado' : 'Lección completada'}: ${l.title}!`, text: 'Reto: ' + l.challenge });
      }
      const n = C.lessons.indexOf(l) + 1;
      // Mientras se arma: un paso del armado guiado. Después: los pasos con el programa corriendo.
      const b = C.builder.status();
      const building = st.wiringHint && b && b.step;
      const step = l.steps[st.current];
      const runs = l.steps.filter((s) => s.run).length;
      const total = b.total + runs;
      const now = building ? b.i : st.done ? total : b.total + l.steps.slice(0, st.current).filter((s) => s.run).length;
      C.workspace.setHints(C.board.powered || st.done || !st.wiringHint ? [] : building ? (b.step.kind === 'wire' ? [b.step.from, b.step.to] : b.step.holes) : hintPoints(st.steps[st.current]));
      document.querySelectorAll('#palette [data-type]').forEach((el) => el.classList.toggle('wanted', !!(building && !b.step.loose && C.builder.wants(el.dataset.type))));
      const wanted = document.querySelector('#palette .wanted');
      if (wanted && this.lastWanted !== b.i && b.i > 0) wanted.scrollIntoView({ block: 'nearest' });
      this.lastWanted = wanted ? b.i : -1;
      if (building && b.step.kind === 'wire') this.hooks.wireColor(b.step.wire.color);
      const alert = st.steps.find((s) => s && s[0] === '¡');
      let how = '', title, why;
      if (st.done) { title = '¡Lo lograste!'; why = 'Ahora un reto: ' + l.challenge; }
      else if (building) {
        title = b.step.title;
        why = b.step.why;
        how = b.step.kind === 'wire' ? 'Haz clic en el 1 y luego en el 2.' : b.step.loose ? 'Arrastra la pieza hasta la silueta.' : 'Haz clic en la pieza resaltada en Piezas y arrástrala hasta la silueta.';
      } else { title = step.text; why = step.why || ''; how = st.steps[st.current] === 'Presiona ▶ Ejecutar.' ? '' : st.steps[st.current]; if (C.board.powered && how) { title = how; how = ''; } }
      const next = l.project ? (st.done ? '<button class="btn btn-run" data-act="sheet">Cómo instalarlo de verdad</button>' : '') : st.done && C.lessons[n] ? '<button class="btn btn-run" data-act="next">Siguiente lección</button>' : '';
      const real = st.done ? '<button class="btn" data-act="bench">Armarlo con el kit</button>' : '';
      const html = `<div class="guide-top"><span>${l.project ? 'Proyecto' : `Lección ${n}`} · ${C.esc(l.title)}</span><span class="guide-links"><button data-act="sheet">Lista de piezas</button>${st.done ? '' : '<button data-act="bench">Armarlo con el kit</button>'}${st.wiringHint ? '<button data-act="solution">Armar todo</button>' : ''}<button data-act="restart">Empezar de nuevo</button><button data-act="exit">Salir</button></span><span class="guide-count">${st.done ? 'Terminada' : `Paso ${now + 1} de ${total}`}</span></div>` +
        `<div class="guide-bar"><i style="width:${(100 * now) / total}%"></i></div>` +
        `<div class="guide-main"><div class="guide-body"><h2>${C.esc(title)}</h2>${alert ? `<p class="guide-alert">${C.esc(alert)}</p>` : ''}` +
        `<p>${how ? `<b>${C.esc(how)}</b> ` : ''}${C.esc(why)}</p></div>` +
        `<div class="guide-actions">${real}${next}${building ? '<button class="btn" data-act="do">Hazlo por mí</button>' : ''}</div></div>`;
      if (html !== this.html) { this.html = html; $('#guide').innerHTML = html; $('#guide').classList.toggle('done', st.done); }
    },

    /* Aviso antes de ejecutar si al circuito de la lección le falta algo. */
    beforeRun() {
      if (!this.lesson) return;
      this.update();
      if (this.status.wiringHint) C.events.emit({ level: 'warn', title: 'Al circuito todavía le falta algo', text: this.status.wiringHint });
    },
  });

  /* ---------- Controles de sensores (luz, temperatura, perilla) ---------- */
  C.controls = {
    key: '',
    render(onInput) {
      const box = $('#controls');
      const list = C.state.components.filter((c) => C.defs[c.type] && C.defs[c.type].control);
      const key = C.state.version + '|' + list.map((c) => c.id).join();
      if (key === this.key) return;
      this.key = key;
      box.hidden = !list.length;
      box.innerHTML = '';
      for (const comp of list) {
        const k = C.defs[comp.type].control;
        const label = document.createElement('label');
        label.className = 'control';
        label.innerHTML = `<span>${C.icon(k.icon)}${C.esc(k.label)}</span><input type="range" min="${k.min}" max="${k.max}" step="${k.step}" value="${Number(comp.props[k.key])}"><output></output>`;
        const input = label.querySelector('input'), out = label.querySelector('output');
        const show = () => { out.textContent = `${input.value} ${k.unit}`; };
        show();
        input.addEventListener('input', () => { comp.props[k.key] = Number(input.value); show(); onInput(comp); });
        label.addEventListener('pointerenter', () => C.workspace.flash(comp.id));
        box.appendChild(label);
      }
    },
  };
})();
