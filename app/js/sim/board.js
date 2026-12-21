/* Chispa Lab · Estado de la placa UNO mientras corre el programa. */
(function () {
  'use strict';
  const C = (window.Chispa = window.Chispa || {});

  const PWM = [3, 5, 6, 9, 10, 11];

  C.PIN = {
    PWM,
    COUNT: 20, // 0–13 digitales, 14–19 = A0–A5
    id(n) { return n >= 14 ? 'A' + (n - 14) : 'D' + n; },
    label(n) { return n >= 14 ? 'A' + (n - 14) : String(n); },
    isPwm(n) { return PWM.includes(n); },
  };

  C.board = {
    powered: false,
    fault: null,
    pins: [],
    reset() {
      this.pins = Array.from({ length: C.PIN.COUNT }, () => ({ mode: 'INPUT', value: 0, pwm: null, tone: null, servo: null }));
      this.fault = null;
    },
    /* ¿El pin entrega voltaje alto ahora? (para el LED "L" del pin 13) */
    isHigh(n) {
      const p = this.pins[n];
      if (!this.powered || !p || p.mode !== 'OUTPUT') return false;
      return p.pwm != null ? p.pwm > 0 : !!p.value;
    },
  };
  C.board.reset();
})();
