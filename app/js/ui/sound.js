/* Chispa Lab · Sonido de los zumbadores (usa el audio del navegador). */
(function () {
  'use strict';
  const C = window.Chispa;
  let ctx = null;
  const voices = new Map(); // id del zumbador → {osc, gain}

  C.sound = {
    muted: false,
    // El navegador solo permite sonido después de un clic: se llama al Ejecutar.
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC) ctx = new AC();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(on) { this.muted = on; this.update(); },
    update() {
      const wanted = new Map();
      if (!this.muted) {
        for (const comp of C.state.components) {
          const live = C.sim.live[comp.id];
          if (live && live.sound) wanted.set(comp.id, live.sound.freq);
        }
      }
      for (const [id, v] of voices) {
        if (wanted.has(id)) continue;
        v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
        v.osc.stop(ctx.currentTime + 0.06);
        voices.delete(id);
      }
      if (!ctx) return;
      for (const [id, freq] of wanted) {
        let v = voices.get(id);
        if (!v) {
          v = { osc: ctx.createOscillator(), gain: ctx.createGain() };
          v.osc.type = 'square';
          v.gain.gain.value = 0;
          v.osc.connect(v.gain).connect(ctx.destination);
          v.osc.start();
          v.gain.gain.setTargetAtTime(0.04, ctx.currentTime, 0.008);
          voices.set(id, v);
        }
        v.osc.frequency.setValueAtTime(Math.min(freq, 20000), ctx.currentTime);
      }
    },
  };
})();
