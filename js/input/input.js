// Junta teclado, toque e gamepad em um único {throttle, rotate, rcs: {x, y}}.
import { createKeyboard } from './keyboard.js';
import { createTouch } from './touch.js';
import { createGamepad } from './gamepad.js';

export const THROTTLE_RATE = 2.5; // acelerador sobe/desce 2,5 por segundo

// Move `current` em direção a `target` no máximo `rate * dt`.
export function approach(current, target, rate, dt) {
  const d = target - current;
  const step = rate * dt;
  return Math.abs(d) <= step ? target : current + Math.sign(d) * step;
}

// handlers: { onPause, onRestart, onMute, onLanterna } são chamados nas teclas P/Esc, R, M e F e no Start do gamepad.
export function createInput(handlers, touchRoot) {
  const kb = createKeyboard(handlers);
  const touch = createTouch(touchRoot);
  const pad = createGamepad(handlers);
  let throttle = 0;
  let padState = { throttle: 0, rotate: 0, rcs: { x: 0, y: 0 } };

  return {
    // Chamar a CADA QUADRO, inclusive pausado: lê o gamepad (e o botão Start, que também retoma o jogo).
    poll() { padState = pad.read(); },
    // Chamado a cada passo da física (dt fixo): devolve a entrada já com a rampa do acelerador.
    read(dt) {
      const g = padState;
      const target = Math.max(kb.thrust || touch.thrust ? 1 : 0, g.throttle);
      throttle = approach(throttle, target, THROTTLE_RATE, dt);
      const rotate = Math.max(-1, Math.min(1, kb.rotate + touch.rotate + g.rotate));
      const clamp1 = (v) => Math.max(-1, Math.min(1, v));
      const rcs = { x: clamp1(kb.rcs.x + touch.rcs.x + g.rcs.x), y: clamp1(kb.rcs.y + touch.rcs.y + g.rcs.y) };
      return { throttle, rotate, rcs };
    },
    reset() { throttle = 0; kb.reset(); touch.reset(); },
    touch,
  };
}
