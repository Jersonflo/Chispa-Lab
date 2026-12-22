/* Chispa Lab · Avisos, monitor serie y editor de código. */
(function () {
  'use strict';
  const C = window.Chispa;
  const esc = (s) => C.esc(s);
  const ICON = { danger: 'fire', warn: 'warn', info: 'bulb', ok: 'check', error: 'x' };

  /* ---------- Avisos ---------- */
  C.events = {
    seen: new Set(),
    listeners: [],
    list: null,
    badge: null,
    unread: 0,
    init(list, badge) { this.list = list; this.badge = badge; },
    on(fn) { this.listeners.push(fn); },
    reset() { this.seen.clear(); },
    clear() { this.list.innerHTML = ''; this.unread = 0; this.updateBadge(); },
    emit(ev) {
      if (ev.key && this.seen.has(ev.key)) return;
      if (ev.key) this.seen.add(ev.key);
      this.listeners.forEach((fn) => fn(ev));
      // El mismo aviso no se repite en la lista: el nuevo reemplaza al anterior
      if (ev.key) for (const old of [...this.list.children]) if (old.dataset.key === ev.key) old.remove();
      const li = document.createElement('li');
      if (ev.key) li.dataset.key = ev.key;
      li.className = 'msg msg-' + ev.level;
      const where = ev.line ? `<span class="msg-line">Línea ${ev.line}</span>` : '';
      li.innerHTML = `<div class="msg-icon">${ev.mark ? `<span class="num">${ev.mark}</span>` : C.icon(ICON[ev.level] || 'bulb')}</div><div class="msg-body"><strong>${esc(ev.title)}</strong>${where}` +
        (ev.text ? `<p>${esc(ev.text)}</p>` : '') + (ev.data ? `<p class="data">${esc(ev.data)}</p>` : '') + (ev.tip ? `<p class="fix"><b>Cómo se arregla</b>${esc(ev.tip)}</p>` : '') +
        (ev.mark ? `<button class="link-btn">${C.icon('target')}Ver dónde está</button>` : ev.line ? `<button class="link-btn">${C.icon('target')}Ir a la línea ${ev.line}</button>` : '') + '</div>';
      if (ev.line) { li.classList.add('clickable'); li.addEventListener('click', () => C.editor.goToLine(ev.line)); }
      else if (ev.mark) { li.classList.add('clickable'); li.addEventListener('click', () => { if (!C.diagnose.showNumber(ev.mark) && ev.compId) C.workspace.flash(ev.compId); }); }
      else if (ev.compId) { li.classList.add('clickable'); li.addEventListener('click', () => C.workspace.flash(ev.compId)); }
      this.list.prepend(li);
      while (this.list.children.length > 60) this.list.lastChild.remove();
      if (this.list.offsetParent === null) this.unread++; // solo cuenta si la lista no está a la vista
      this.updateBadge();
    },
    updateBadge() {
      if (!this.badge) return;
      this.badge.hidden = this.unread === 0;
      this.badge.textContent = this.unread;
    },
  };

  /* ---------- Monitor serie ---------- */
  C.serial = {
    el: null,
    buf: '',
    pending: false,
    init(el) { this.el = el; },
    write(txt) {
      this.buf += txt;
      if (this.buf.length > 20000) this.buf = this.buf.slice(-15000);
      if (this.pending) return;
      this.pending = true;
      requestAnimationFrame(() => {
        this.pending = false;
        this.el.textContent = this.buf;
        this.el.scrollTop = this.el.scrollHeight;
      });
    },
    clear() { this.buf = ''; this.el.textContent = ''; },
  };

  /* ---------- Editor de código ---------- */
  C.editor = {
    // Vista del programa: 'explain' (en palabras) o 'code'
    show(view) {
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
      document.querySelector('#view-explain').hidden = view !== 'explain';
      document.querySelector('#view-code').hidden = view !== 'code';
    },
    ta: null,
    gutter: null,
    errLines: new Set(),
    init(ta, gutter, paint, onChange) {
      this.paint = paint;
      this.ta = ta;
      this.gutter = gutter;
      ta.addEventListener('input', () => { this.clearErrors(); C.explain.render(ta.value); this.updateGutter(); onChange(ta.value); });
      ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; this.syncPaint(); });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          e.preventDefault();
          this.insert('  ');
        } else if (e.key === 'Enter') {
          // Mantiene la sangría de la línea anterior
          const before = ta.value.slice(0, ta.selectionStart);
          const line = before.slice(before.lastIndexOf('\n') + 1);
          let indent = (line.match(/^\s*/) || [''])[0];
          if (/\{\s*$/.test(line)) indent += '  ';
          e.preventDefault();
          this.insert('\n' + indent);
        }
      });
      this.updateGutter();
    },
    insert(text) {
      const ta = this.ta;
      const s = ta.selectionStart, e = ta.selectionEnd;
      ta.setRangeText(text, s, e, 'end');
      ta.dispatchEvent(new Event('input'));
    },
    set(code) { this.ta.value = code; C.explain.render(code); this.clearErrors(); this.updateGutter(); },
    get() { return this.ta.value; },
    updateGutter() {
      const n = this.ta.value.split('\n').length;
      let s = '';
      for (let i = 1; i <= n; i++) s += `<div class="${this.errLines.has(i) ? 'err' : ''}">${i}</div>`;
      this.gutter.innerHTML = s;
      this.gutter.scrollTop = this.ta.scrollTop;
      const bands = [...this.errLines].map((l) => `<i class="err-band" style="top:${(l - 1) * 20 + 10}px"></i>`).join('');
      this.paint.innerHTML = bands + this.colorize(this.ta.value) + '\n';
      this.syncPaint();
    },
    syncPaint() { this.paint.style.transform = `translate(${-this.ta.scrollLeft}px, ${-this.ta.scrollTop}px)`; },
    /* Colores del código: comentarios, textos, números, palabras del lenguaje y funciones de Arduino. */
    colorize(code) {
      const re = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(#\w+)|\b(\d[\w.]*)\b|\b(HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|LED_BUILTIN|true|false|A[0-5])\b|\b(void|int|long|float|double|bool|boolean|char|byte|unsigned|const|static|String|word|if|else|for|while|do|switch|case|default|break|continue|return)\b|\b([A-Za-z_]\w*)(?=\s*\()/g;
      const CLS = ['com', 'str', 'pre', 'num', 'con', 'key', 'fn'];
      let out = '', last = 0, m;
      while ((m = re.exec(code))) {
        out += esc(code.slice(last, m.index)) + `<span class="t-${CLS[m.slice(1).findIndex((g) => g !== undefined)]}">${esc(m[0])}</span>`;
        last = re.lastIndex;
      }
      return out + esc(code.slice(last));
    },
    markErrors(lines) { this.errLines = new Set(lines.filter(Boolean)); this.updateGutter(); },
    clearErrors() { if (this.errLines.size) { this.errLines = new Set(); this.updateGutter(); } },
    goToLine(line) {
      this.show('code');
      const lines = this.ta.value.split('\n');
      let pos = 0;
      for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
      this.ta.focus();
      this.ta.setSelectionRange(pos, pos + (lines[line - 1] || '').length);
      const lh = parseFloat(getComputedStyle(this.ta).lineHeight) || 20;
      this.ta.scrollTop = Math.max(0, (line - 4) * lh);
    },
  };
})();
