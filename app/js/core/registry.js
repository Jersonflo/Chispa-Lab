/* Chispa Lab · Registro de componentes ("fichas") y utilidades comunes.
 * Cada componente se define en su propio archivo dentro de js/components/
 * y se registra con Chispa.registerComponent(def).
 * Se usan scripts clásicos (sin módulos) para que funcione abriendo
 * index.html directamente, incluso sin internet. */
(function () {
  'use strict';
  const C = (window.Chispa = window.Chispa || {});

  C.defs = {};

  C.registerComponent = function (def) {
    if (!def.type) throw new Error('El componente necesita un "type"');
    C.defs[def.type] = def;
  };

  C.geom = {
    rotate(x, y, rot) {
      switch ((((rot || 0) % 360) + 360) % 360) {
        case 90: return { x: -y, y: x };
        case 180: return { x: -x, y: -y };
        case 270: return { x: y, y: -x };
        default: return { x, y };
      }
    },
    pinsOf(comp) {
      const def = C.defs[comp.type];
      if (def.staticPins) {
        if (!def._pinsCache) def._pinsCache = def.pins({});
        return def._pinsCache;
      }
      return def.pins(comp.props || {});
    },
    pinAbs(comp, pin) {
      const r = this.rotate(pin.x, pin.y, comp.rot || 0);
      return { x: comp.x + r.x, y: comp.y + r.y };
    },
  };

  C.fmt = {
    mA(amps) {
      const ma = Math.abs(amps) * 1000;
      return (ma >= 100 ? ma.toFixed(0) : ma >= 10 ? ma.toFixed(1) : ma.toFixed(2)) + ' mA';
    },
    V(volts) { return volts.toFixed(2) + ' V'; },
    ohms(r) {
      if (r >= 1e6) return r / 1e6 + ' MΩ';
      if (r >= 1000) return r / 1000 + ' kΩ';
      return r + ' Ω';
    },
    W(w) { return w >= 1 ? w.toFixed(2) + ' W' : (w * 1000).toFixed(0) + ' mW'; },
  };

  /* Ícono del juego definido al inicio de index.html. */
  C.icon = (name) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  C.esc = function (s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };

  if (typeof module !== 'undefined') module.exports = C;
})();
