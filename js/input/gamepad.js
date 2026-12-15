// Gamepad opcional (API Gamepad): analógico esquerdo ou direcional gira; gatilho direito ou A acelera; Start pausa.
const DEAD = 0.2;

export function createGamepad({ onPause, onNav, onConfirm, onBack, emMenu }) {
  let startWasDown = false;
  let aDoMenu = false; // A apertado num menu não acelera até ser solto
  let antes = { passo: 0, a: false, b: false }; // menus: age só quando o botão acaba de ser apertado

  return {
    read() {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      let p = null;
      for (const x of pads) { if (x && x.connected) { p = x; break; } }
      if (!p) return { throttle: 0, rotate: 0, rcs: { x: 0, y: 0 } };

      const axis = p.axes[0] ?? 0;
      const dpad = (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0);
      const rotate = dpad || (Math.abs(axis) > DEAD ? axis : 0);
      aDoMenu = !!p.buttons[0]?.pressed && (aDoMenu || !!emMenu?.());
      const trigger = p.buttons[7]?.value ?? 0;
      const throttle = Math.max(trigger, p.buttons[0]?.pressed && !aDoMenu ? 1 : 0);

      const start = !!p.buttons[9]?.pressed;
      if (start && !startWasDown) onPause?.();
      startWasDown = start;
      const vertical = p.axes[1] ?? 0;
      const anda = (i) => !!p.buttons[i]?.pressed;
      const passo = anda(13) || anda(15) || vertical > 0.6 ? 1 : anda(12) || anda(14) || vertical < -0.6 ? -1 : 0;
      const a = anda(0), b = anda(1);
      if (passo && passo !== antes.passo) onNav?.(passo);
      if (a && !antes.a) onConfirm?.();
      if (b && !antes.b) onBack?.();
      antes = { passo, a, b };
      // analógico direito = RCS (x lateral; para cima = para a frente)
      const zona = (v) => (Math.abs(v) > DEAD ? v : 0);
      const rcs = { x: zona(p.axes[2] ?? 0), y: zona(-(p.axes[3] ?? 0)) };
      return { throttle, rotate, rcs };
    },
  };
}
