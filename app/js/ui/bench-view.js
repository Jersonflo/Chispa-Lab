/* Chispa Lab · Pantalla de la guía "Armarlo con el kit".
 * Cinco etapas; el contenido sale de js/bench.js. La revisión no se guarda a
 * propósito: hay que hacerla cada vez que se va a conectar la placa. */
(function () {
  'use strict';
  const C = window.Chispa;
  const $ = (s) => document.querySelector(s);
  const KEY = 'chispa-lab-v1-bench';
  const STAGES = ['Piezas', 'Programa', 'Armar', 'Revisar', 'Conectar'];
  const REVIEW = 3;

  /* ---------- Dibujo fijo del circuito, hasta cierto paso ---------- */
  function picture(steps, upto, focus) {
    const base = C.build.base();
    const shown = steps.slice(0, upto + 1);
    const pinPos = new Map();
    for (const c of base) for (const p of C.geom.pinsOf(c)) pinPos.set(c.id + ':' + p.id, C.geom.pinAbs(c, p));
    let holes = '';
    const used = new Set(shown.flatMap((s) => s.points));
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const grow = (x, y) => { box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y); box.x1 = Math.max(box.x1, x); box.y1 = Math.max(box.y1, y); };
    for (const [id, p] of pinPos) {
      const u = used.has(id) ? ' used' : '';
      holes += id.startsWith('uno:') ? `<rect class="header${u}" x="${p.x - 6}" y="${p.y - 6}" width="12" height="12" rx="2"/>` : `<rect class="hole${u}" x="${p.x - 4}" y="${p.y - 4}" width="8" height="8" rx="1.5"/>`;
    }
    const at = (c, live) => `<g transform="${C.workspace.transformOf(c)}">${C.defs[c.type].render(c, live || {})}</g>`;
    const parts = shown.filter((s) => s.kind === 'part').map((s) => at(s.comp)).join('');
    const wires = shown.filter((s) => s.kind === 'wire').map((s) => C.workspace.wireSvg(s.wire, pinPos.get(s.wire.from), pinPos.get(s.wire.to))).join('');
    let marks = '';
    if (focus) {
      const s = steps[upto];
      s.points.forEach((id, i) => {
        const p = pinPos.get(id);
        grow(p.x, p.y);
        marks += s.kind === 'wire' ? `<g class="ghost-end"><circle cx="${p.x}" cy="${p.y}" r="11"/><text x="${p.x}" y="${p.y + 4.3}">${i + 1}</text></g>` : `<circle class="bench-ring" cx="${p.x}" cy="${p.y}" r="8"/>`;
      });
      if (s.kind === 'part') { const b = C.defs[s.comp.type].bounds; grow(s.comp.x + b.x, s.comp.y + b.y); grow(s.comp.x + b.x + b.w, s.comp.y + b.y + b.h); }
    }
    // Vista: se acerca al paso si cabe en la protoboard; si toca la placa se ve todo.
    const bb = C.LAYOUT.bb;
    let v = { x: 30, y: 46, w: 706, h: 760 };
    if (focus && !steps[upto].points.some((id) => id.startsWith('uno:'))) {
      grow(box.x0, bb.y + (box.y1 > bb.y + 190 ? 368 : 0)); // que se vean los números de las columnas
      const w = Math.max(430, box.x1 - box.x0 + 120), h = Math.max(w * 0.5, box.y1 - box.y0 + 36);
      const x = Math.max(bb.x - 14, Math.min(bb.x + 654 - w, (box.x0 + box.x1 - w) / 2));
      const y = Math.min(bb.y + 384 - h, (box.y0 + box.y1 - h) / 2);
      v = { x, y, w, h };
      // De cerca, las letras de las filas quedan por fuera: se repiten al borde
      if (x > bb.x) {
        marks += `<rect x="${x}" y="${y}" width="22" height="${h}" fill="#fff"/>`;
        for (const [row, ry] of C.BB.ROWS) marks += `<text x="${x + 11}" y="${bb.y + ry + 4}" class="bench-row">${{ tn: '−', bn: '−', tp: '+', bp: '+' }[row] || row}</text>`;
      }
    }
    return `<svg class="bench-pic" viewBox="${v.x} ${v.y} ${v.w} ${v.h}" role="img" aria-label="Dibujo del circuito">${base.map((c) => at(c)).join('')}${holes}${parts}${wires}${marks}</svg>`;
  }

  /* ---------- Avance guardado por lección ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };

  C.benchView = {
    lesson: null,

    init() {
      $('#bench').addEventListener('click', (e) => {
        const b = e.target.closest('[data-go]');
        if (b) this.go(b.dataset.go, b);
      });
      $('#bench').addEventListener('change', (e) => {
        const i = Number(e.target.dataset.check);
        if (Number.isNaN(i)) return;
        const set = this.stage === REVIEW ? this.reviewed : this.got;
        if (e.target.checked) set.add(i); else set.delete(i);
        this.save();
        this.foot();
      });
      // El tabulador no se sale de la guía mientras está abierta
      $('#bench').addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const f = [...$('#bench').querySelectorAll('button:not(:disabled), input, summary')].filter((x) => x.offsetParent);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    },

    open(lesson) {
      this.lesson = lesson;
      this.back = document.activeElement;
      this.steps = C.bench.steps(lesson);
      this.list = C.bench.parts(lesson);
      this.checks = C.bench.checks(lesson);
      const old = load()[lesson.id] || {};
      this.stage = Math.min(REVIEW, Math.max(0, Number(old.stage) || 0)); // nunca se vuelve directo a "Conectar"
      this.step = Math.min(this.steps.length - 1, Math.max(0, Number(old.step) || 0));
      this.got = new Set(Array.isArray(old.got) ? old.got : []);
      this.reviewed = new Set();
      $('#bench').hidden = false;
      this.render();
    },

    close() {
      if ($('#bench').hidden) return;
      $('#bench').hidden = true;
      $('#bench .bench').innerHTML = '';
      if (this.back && this.back.isConnected) this.back.focus();
    },

    save() {
      try {
        const all = load();
        all[this.lesson.id] = { stage: this.stage, step: this.step, got: [...this.got] };
        localStorage.setItem(KEY, JSON.stringify(all));
      } catch (e) { /* almacenamiento no disponible */ }
    },

    go(where, btn) {
      if (where === 'close') return this.close();
      if (where === 'copy') return this.copy(btn);
      if (where === 'restart') { this.stage = 0; this.step = 0; this.got.clear(); this.reviewed.clear(); }
      else if (where === 'fix') { this.stage = 2; this.reviewed.clear(); }
      else if (where === 'next') {
        if (this.stage === REVIEW && this.reviewed.size < this.checks.length) return;
        if (this.stage === 2 && this.step < this.steps.length - 1) this.step++;
        else if (this.stage < STAGES.length - 1) this.stage++;
        else return this.close();
      } else if (where === 'prev') {
        if (this.stage === 2 && this.step > 0) this.step--;
        else if (this.stage > 0) this.stage--;
        if (this.stage <= REVIEW) this.reviewed.clear();
      }
      this.save();
      this.render();
    },

    async copy(btn) {
      const code = this.lesson.code;
      let ok = false;
      try { await navigator.clipboard.writeText(code); ok = true; } catch (e) {
        // Abierto con doble clic, algunos navegadores no dan permiso: se copia a la antigua
        const ta = document.createElement('textarea');
        ta.value = code;
        $('#bench .bench').appendChild(ta);
        ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) { /* nada */ }
        ta.remove();
        btn.focus();
      }
      btn.textContent = ok ? 'Copiado' : 'No se pudo copiar. Selecciónalo abajo';
      if (!ok) $('#bench .bench-code').open = true;
    },

    body() {
      const e = C.esc;
      const l = this.lesson;
      const tick = (i, on, title, text, art) => `<li><label><input type="checkbox" data-check="${i}"${on ? ' checked' : ''}>${art || ''}<span><b>${e(title)}</b>${e(text)}</span></label></li>`;
      if (this.stage === 0) {
        const art = (p) => (p.type === 'wire' ? C.wireArt : C.miniSvg(p.type, { ...C.defs[p.type].defaultProps, ...p.props }));
        return `<h2 id="bench-title" tabindex="-1">Busca estas piezas en tu kit</h2>` +
          (C.guide.done.has(l.id) ? '' : '<p class="bench-note">Todavía no terminas esto en el simulador. Hazlo primero ahí: equivocarse no cuesta nada.</p>') +
          `<ul class="bench-list">${this.list.map((p, i) => tick(i, this.got.has(i), `${p.n} × ${p.name}`, p.know, art(p))).join('')}</ul>`;
      }
      if (this.stage === 1) {
        const servo = /#include <Servo\.h>/.test(l.code) ? '<p class="bench-note">Este programa usa la librería Servo. Si Arduino IDE dice que no encuentra Servo.h, ábrelo en Herramientas, Administrar bibliotecas, busca "Servo" de Arduino e instálala.</p>' : '';
        return `<h2 id="bench-title" tabindex="-1">Carga el programa con la placa sola</h2>
          <p>Hazlo antes de armar. La placa recuerda su programa anterior, y ese podría mandar energía por un pin equivocado.</p>
          <ol class="bench-steps"><li>Conecta la placa al computador con el cable USB. Debe prender la luz ON.</li><li>Abre Arduino IDE, borra lo que haya y pega el programa. <button class="btn btn-small" data-go="copy">Copiar programa</button></li><li>En Herramientas elige la placa <b>Arduino Uno</b> y el puerto donde aparece.</li><li>Presiona Subir (la flecha) y espera a que diga que terminó.</li><li><b>Desconecta el cable USB.</b></li></ol>${servo}
          <details class="bench-code"><summary>Ver el programa</summary><pre>${e(l.code)}</pre></details>
          <details><summary>No aparece el puerto o no sube</summary><p>Prueba otro cable USB: algunos solo sirven para cargar. Prueba también otro puerto del computador, y cierra el Monitor Serie si está abierto en otra ventana.</p></details>`;
      }
      if (this.stage === 2) {
        const s = this.steps[this.step];
        return `<div class="bench-build"><div class="bench-art">${picture(this.steps, this.step, true)}</div>
          <div class="bench-say"><p class="bench-count">Paso ${this.step + 1} de ${this.steps.length}</p><h2 id="bench-title" tabindex="-1">${e(s.title)}</h2>${s.where ? `<p class="bench-where">${e(s.where)}</p>` : ''}<p>${e(s.note)}</p></div></div>`;
      }
      if (this.stage === REVIEW) {
        return `<h2 id="bench-title" tabindex="-1">Revisa antes de conectar</h2><p>Mira tu circuito de verdad, no el dibujo. Marca cada punto solo cuando lo hayas visto.</p>
          <div class="bench-build"><div class="bench-art">${picture(this.steps, this.steps.length - 1, false)}</div><ul class="bench-list bench-review">${this.checks.map(([t, d], i) => tick(i, this.reviewed.has(i), t, d)).join('')}</ul></div>`;
      }
      return `<h2 id="bench-title" tabindex="-1">Conecta el cable USB y mira</h2>
        <div class="bench-alarm"><b>Desconecta de una vez si</b> la luz ON se apaga, algo se calienta, huele a quemado o sale humo.</div>
        <h3>Lo que debe pasar</h3><p>${e(C.bench.result(l))}</p>
        <h3>Si algo no sale bien</h3>${C.bench.trouble(l).map(([t, d]) => `<details><summary>${e(t)}</summary><p>${e(d)}</p></details>`).join('')}
        <p class="bench-note">Antes de mover una pieza o un cable, desconecta el USB. Siempre.</p>`;
    },

    render() {
      const usb = this.stage === 1 || this.stage === 4 ? ['on', 'Cable USB: conectado'] : ['off', 'Cable USB: desconectado'];
      $('#bench .bench').innerHTML = `<header class="bench-head"><div><p>Armarlo con el kit</p><strong>${C.esc(this.lesson.title)}</strong></div><span class="usb usb-${usb[0]}">${usb[1]}</span><button class="icon-btn" data-go="close" aria-label="Cerrar la guía">${C.icon('x')}</button></header>
        <ol class="bench-nav">${STAGES.map((s, i) => `<li class="${i < this.stage ? 'done' : i === this.stage ? 'now' : ''}"${i === this.stage ? ' aria-current="step"' : ''}>${s}</li>`).join('')}</ol>
        <div class="bench-body">${this.body()}</div><footer class="bench-foot"></footer>`;
      this.foot();
      $('#bench-title').focus({ preventScroll: true });
    },

    foot() {
      const left = this.checks.length - this.reviewed.size;
      const label = [this.got.size < this.list.length ? 'Seguir' : 'Las tengo todas', 'Ya subió y desconecté el cable', this.step < this.steps.length - 1 ? 'Listo, siguiente' : 'Listo, a revisar', left ? (left === 1 ? 'Falta 1 por revisar' : `Faltan ${left} por revisar`) : 'Todo bien, voy a conectar', 'Terminar'][this.stage];
      const extra = this.stage === REVIEW ? '<button class="btn" data-go="fix">Volver a los pasos</button>' : this.stage === 4 ? '<button class="btn" data-go="restart">Empezar de nuevo</button>' : this.stage > 0 ? '<button class="btn" data-go="prev">Atrás</button>' : '';
      $('#bench .bench-foot').innerHTML = `${extra}<button class="btn btn-run" data-go="next"${this.stage === REVIEW && left ? ' disabled' : ''}>${label}</button>`;
    },
  };
})();
