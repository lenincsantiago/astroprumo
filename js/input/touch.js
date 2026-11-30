// Botões virtuais na tela. Cada botão usa Pointer Events, então vários dedos funcionam juntos.
// root: elemento com [data-touch="left" | "right" | "thrust"].
export function createTouch(root) {
  const active = { left: new Set(), right: new Set(), thrust: new Set(), 'rcs-esq': new Set(), 'rcs-dir': new Set(), 'rcs-frente': new Set(), 'rcs-tras': new Set() }; // ids dos ponteiros
  const buttons = root ? root.querySelectorAll('[data-touch]') : [];

  let auto = false; // botão "Auto" (fases com assistente): liga/desliga a aproximação sozinha, como segurar I
  const marcarAuto = (b, v) => { auto = v; b.classList.toggle('ativo', v); b.setAttribute('aria-pressed', String(v)); };

  for (const btn of buttons) {
    if (btn.dataset.touch === 'rcs-auto') {
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); marcarAuto(btn, !auto); });
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      continue;
    }
    const set = active[btn.dataset.touch];
    const press = (e) => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch { /* ponteiro já liberado */ }
      set.add(e.pointerId);
      btn.classList.add('ativo');
    };
    const release = (e) => {
      set.delete(e.pointerId);
      if (set.size === 0) btn.classList.remove('ativo');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  return {
    get thrust() { return active.thrust.size > 0; },
    get rotate() { return (active.right.size > 0 ? 1 : 0) - (active.left.size > 0 ? 1 : 0); },
    get rcs() { return { x: (active['rcs-dir'].size > 0 ? 1 : 0) - (active['rcs-esq'].size > 0 ? 1 : 0), y: (active['rcs-frente'].size > 0 || auto ? 1 : 0) - (active['rcs-tras'].size > 0 ? 1 : 0) }; },
    reset() { auto = false; for (const s of Object.values(active)) s.clear(); for (const b of buttons) { b.classList.remove('ativo'); if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', 'false'); } },
    // Mostra os botões quando o aparelho é de toque (ou no primeiro toque).
    get available() { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; },
  };
}
