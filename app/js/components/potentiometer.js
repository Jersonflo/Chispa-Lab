/* Ficha: potenciómetro de 10 kΩ (perilla que divide el voltaje). */
(function () {
  'use strict';
  const C = window.Chispa;
  const TOTAL = 10000, MIN = 20, P_MAX = 0.25;

  C.registerComponent({
    type: 'potentiometer',
    name: 'Potenciómetro',
    dynamic: true,
    defaultProps: { pos: 50 },
    control: { key: 'pos', label: 'Perilla', icon: 'knob', min: 0, max: 100, step: 1, unit: '%' },
    flowPath: (from) => (from === 'l' ? [[0, 0], [20, 0]] : [[20, 0], [40, 0]]),
    bounds: { x: -8, y: -58, w: 56, h: 60 },
    help: 'Las patas de los lados van a GND y a 5V. La del centro va a una entrada analógica (A0 a A5).',
    pins() {
      return [
        { id: 'l', x: 0, y: 0, label: 'Potenciómetro, lado izquierdo: va a GND' },
        { id: 'w', x: 20, y: 0, label: 'Potenciómetro, pata del centro: va a una entrada analógica (A0 a A5)' },
        { id: 'r', x: 40, y: 0, label: 'Potenciómetro, lado derecho: va a 5V' },
      ];
    },
    render(comp) {
      const burned = comp.damage && comp.damage.burned;
      const ang = -135 + (Number(comp.props.pos) / 100) * 270;
      let s = C.legPath('M0 0 V-9') + C.legPath('M20 0 V-9') + C.legPath('M40 0 V-9');
      s += `<g filter="url(#drop-sm)"><rect x="-6" y="-57" width="52" height="50" rx="7" fill="${burned ? '#33302e' : 'url(#plastic)'}"/></g><path d="M0 -56 H40" stroke="#fff" stroke-opacity=".25"/>`;
      let ticks = '';
      for (let k = 0; k <= 10; k++) {
        const t = ((-225 + k * 27) * Math.PI) / 180;
        ticks += `M${(20 + 19.500 * Math.cos(t)).toFixed(1)} ${(-32 + 19.500 * Math.sin(t)).toFixed(1)}L${(20 + 22 * Math.cos(t)).toFixed(1)} ${(-32 + 22 * Math.sin(t)).toFixed(1)}`;
      }
      s += `<path d="${ticks}" stroke="#e8ecee" stroke-width="1.100" stroke-linecap="round"/>`;
      s += `<circle cx="21" cy="-29.500" r="17" fill="#000" opacity=".45" filter="url(#soft)"/><circle cx="20" cy="-32" r="17" fill="url(#steel-top)"/>`;
      s += `<g transform="rotate(${ang.toFixed(1)} 20 -32)"><circle cx="20" cy="-32" r="15.200" fill="none" stroke="#707a80" stroke-width="2.400" stroke-dasharray="1.500 1.680"/><circle cx="20" cy="-32" r="13" fill="url(#steel-top)" stroke="#8b949a" stroke-width=".6"/><rect x="18.300" y="-46.500" width="3.400" height="13" rx="1.700" fill="#d8402e"/></g>`;
      if (burned) s += C.smoke(20, -56);
      return s;
    },
    stamp(comp, ctx) {
      if (comp.damage && comp.damage.burned) return;
      const f = Math.max(0, Math.min(1, Number(comp.props.pos) / 100));
      ctx.R(ctx.node('l'), ctx.node('w'), MIN + f * TOTAL, 'rl');
      ctx.R(ctx.node('w'), ctx.node('r'), MIN + (1 - f) * TOTAL, 'rr');
    },
    evaluate(comp, r, events) {
      if (comp.damage && comp.damage.burned) return { burned: true };
      const power = Math.max(Math.abs(r.current('rl') * (r.voltage('l') - r.voltage('w'))), Math.abs(r.current('rr') * (r.voltage('w') - r.voltage('r'))));
      if (power > P_MAX) {
        comp.damage = { burned: true };
        events.push({
          level: 'danger', key: 'pot-burn-' + comp.id, compId: comp.id, burned: true,
          title: '¡Se quemó el potenciómetro!',
          text: 'La pata del centro quedó conectada a GND o a 5V. Al girar la perilla hasta el final pasó demasiada corriente.',
          tip: 'La pata del centro va a una entrada analógica (A0 a A5), nunca directo a 5V ni a GND.',
        });
        return { burned: true };
      }
      return { voltage: r.voltage('w') };
    },
    describe(comp, live) {
      if (comp.damage && comp.damage.burned) return 'Potenciómetro: QUEMADO. Usa "Reemplazar dañados".';
      let s = `Potenciómetro de 10 kΩ, perilla al ${comp.props.pos} %.\nGíralo con el control de abajo.`;
      if (live && live.voltage !== undefined) s += `\nVoltaje en el centro: ${C.fmt.V(live.voltage)}`;
      return s;
    },
  });
})();
