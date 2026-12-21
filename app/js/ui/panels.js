/* Chispa Lab · Avisos, monitor serie y editor de código. */
(function () {
  'use strict';
  const C = window.Chispa;
  const esc = (s) => C.esc(s);
  const ICON = { danger: '🔥', warn: '⚠️', info: '💡', ok: '✅', error: '✖' };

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
      const li = document.createElement('li');
      li.className = 'msg msg-' + ev.level;
      const where = ev.line ? `<span class="msg-line">Línea ${ev.line}</span>` : '';
      li.innerHTML = `<div class="msg-icon">${ICON[ev.level] || '•'}</div><div class="msg-body"><strong>${esc(ev.title)}</strong>${where}` +
        (ev.text ? `<p>${esc(ev.text)}</p>` : '') + (ev.tip ? `<p class="msg-tip">👉 ${esc(ev.tip)}</p>` : '') + '</div>';
      if (ev.line) { li.classList.add('clickable'); li.addEventListener('click', () => C.editor.goToLine(ev.line)); }
      if (ev.compId) { li.classList.add('clickable'); li.addEventListener('click', () => C.workspace.flash(ev.compId)); }
      this.list.prepend(li);
      while (this.list.children.length > 60) this.list.lastChild.remove();
      this.unread++;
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
    ta: null,
    gutter: null,
    errLines: new Set(),
    init(ta, gutter, onChange) {
      this.ta = ta;
      this.gutter = gutter;
      ta.addEventListener('input', () => { this.clearErrors(); this.updateGutter(); onChange(ta.value); });
      ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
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
    set(code) { this.ta.value = code; this.clearErrors(); this.updateGutter(); },
    get() { return this.ta.value; },
    updateGutter() {
      const n = this.ta.value.split('\n').length;
      let s = '';
      for (let i = 1; i <= n; i++) s += `<div class="${this.errLines.has(i) ? 'err' : ''}">${i}</div>`;
      this.gutter.innerHTML = s;
      this.gutter.scrollTop = this.ta.scrollTop;
    },
    markErrors(lines) { this.errLines = new Set(lines.filter(Boolean)); this.updateGutter(); },
    clearErrors() { if (this.errLines.size) { this.errLines = new Set(); this.updateGutter(); } },
    goToLine(line) {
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
