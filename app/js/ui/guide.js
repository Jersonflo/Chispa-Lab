/* Chispa Lab · Panel de la lección activa y controles de sensores. */
(function () {
  'use strict';
  const C = window.Chispa;
  const $ = (s) => document.querySelector(s);
  const DONE_KEY = 'chispa-lab-v1-lessons';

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
        else if (act === 'solution') hooks.load(C.lessonSolution(this.lesson), this.lesson);
        else if (act === 'restart') hooks.load(C.lessonStart(this.lesson), this.lesson);
        else if (act === 'next') this.open(C.lessons[C.lessons.indexOf(this.lesson) + 1]);
      });
    },

    renderList() {
      const box = $('#lessons');
      box.innerHTML = '';
      C.lessons.forEach((l, i) => {
        const b = document.createElement('button');
        const done = this.done.has(l.id);
        b.className = 'example lesson' + (done ? ' done' : '') + (this.lesson === l ? ' active' : '');
        b.innerHTML = `<span class="lesson-num">${done ? '✓' : i + 1}</span><span class="lesson-txt"><span class="ex-level">${C.esc(l.level)}</span><strong>${C.esc(l.title)}</strong><small>${C.esc(l.goal)}</small></span>`;
        b.addEventListener('click', () => this.open(l));
        box.appendChild(b);
      });
    },

    open(lesson) {
      if (!this.hooks.load(C.lessonStart(lesson), lesson)) return;
      this.hooks.showParts();
    },

    // Lo llama la app cuando ya cargó la mesa de la lección.
    set(lesson) {
      this.lesson = lesson;
      this.mem = {};
      this.html = '';
      $('#guide').hidden = !lesson;
      this.renderList();
      if (lesson) this.update();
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
        C.events.emit({ level: 'ok', title: `¡Lección completada: ${l.title}!`, text: 'Reto: ' + l.challenge });
      }
      const n = C.lessons.indexOf(l) + 1;
      const step = l.steps[st.current];
      const dots = l.steps.map((s, i) => `<i class="${st.steps[i] ? (i === st.current ? 'now' : '') : 'ok'}" title="Paso ${i + 1}"></i>`).join('');
      let body;
      if (st.done) {
        body = `<p class="guide-step">🎉 ¡Lo lograste!</p><p class="guide-hint">Reto: ${C.esc(l.challenge)}</p>`;
      } else {
        body = `<p class="guide-step"><b>Paso ${st.current + 1} de ${l.steps.length}.</b> ${C.esc(step.text)}</p>` +
          `<p class="guide-hint">👉 ${C.esc(st.steps[st.current])}</p>` + (step.why ? `<p class="guide-why">${C.esc(step.why)}</p>` : '');
      }
      const next = st.done && C.lessons[n] ? '<button class="btn btn-small btn-run" data-act="next">Siguiente lección</button>' : '';
      const html = `<div class="guide-head"><strong>Lección ${n}: ${C.esc(l.title)}</strong><small>${C.esc(l.kit)}</small><div class="guide-dots">${dots}</div></div>` +
        `<div class="guide-body">${body}</div><div class="guide-actions">${next}<button class="btn btn-small" data-act="solution">Ver solución</button>` +
        `<button class="btn btn-small" data-act="restart">Reiniciar</button><button class="btn btn-small" data-act="exit">Salir</button></div>`;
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
        label.innerHTML = `<span>${k.icon} ${C.esc(k.label)}</span><input type="range" min="${k.min}" max="${k.max}" step="${k.step}" value="${Number(comp.props[k.key])}"><output></output>`;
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
