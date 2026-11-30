// Gamepad opcional (API Gamepad): analógico esquerdo ou direcional gira; gatilho direito ou A acelera; Start pausa.
const DEAD = 0.2;

export function createGamepad({ onPause }) {
  let startWasDown = false;

  return {
    read() {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      let p = null;
      for (const x of pads) { if (x && x.connected) { p = x; break; } }
      if (!p) return { throttle: 0, rotate: 0, rcs: { x: 0, y: 0 } };

      const axis = p.axes[0] ?? 0;
      const dpad = (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0);
      const rotate = dpad || (Math.abs(axis) > DEAD ? axis : 0);
      const trigger = p.buttons[7]?.value ?? 0;
      const throttle = Math.max(trigger, p.buttons[0]?.pressed ? 1 : 0);

      const start = !!p.buttons[9]?.pressed;
      if (start && !startWasDown) onPause?.();
      startWasDown = start;
      // analógico direito = RCS (x lateral; para cima = para a frente)
      const zona = (v) => (Math.abs(v) > DEAD ? v : 0);
      const rcs = { x: zona(p.axes[2] ?? 0), y: zona(-(p.axes[3] ?? 0)) };
      return { throttle, rotate, rcs };
    },
  };
}
