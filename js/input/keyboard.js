// Teclado: setas/WASD giram e aceleram, Espaço acelera, P/Esc pausa, R reinicia, M muda o som, F a lanterna.
const THRUST = new Set(['Space', 'ArrowUp', 'KeyW']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const RCS_X_NEG = new Set(['KeyJ']), RCS_X_POS = new Set(['KeyL']), RCS_Y_POS = new Set(['KeyI']), RCS_Y_NEG = new Set(['KeyK']); // propulsores de translação (RCS)
const GAME_KEYS = new Set([...THRUST, ...LEFT, ...RIGHT, 'ArrowDown', ...RCS_X_NEG, ...RCS_X_POS, ...RCS_Y_POS, ...RCS_Y_NEG]);

export function createKeyboard({ onPause, onRestart, onMute, onLanterna }) {
  const down = new Set();
  const has = (set) => [...set].some((c) => down.has(c));

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Em botões, Espaço/Enter ativam o botão: não roubar nem rolar a página
    const emBotao = e.target instanceof Element && e.target.closest('button, summary, a, input, select, textarea');
    if (GAME_KEYS.has(e.code) && !emBotao) e.preventDefault();
    if (e.repeat) { if (!emBotao) down.add(e.code); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') onPause?.();
    else if (e.code === 'KeyR') onRestart?.();
    else if (e.code === 'KeyM') onMute?.();
    else if (e.code === 'KeyF') onLanterna?.();
    if (!emBotao) down.add(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  return {
    get thrust() { return has(THRUST); },
    get rotate() { return (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0); },
    get rcs() { return { x: (has(RCS_X_POS) ? 1 : 0) - (has(RCS_X_NEG) ? 1 : 0), y: (has(RCS_Y_POS) ? 1 : 0) - (has(RCS_Y_NEG) ? 1 : 0) }; },
    reset() { down.clear(); },
  };
}
