// Decide quando baixar a qualidade: mede o FPS em janelas e só age depois de janelas ruins seguidas.
// sample(frameSeconds) devolve true quando é hora de baixar um nível.
export function createFpsGovernor({ minFps = 45, windowSec = 2, strikes = 2, warmupSec = 3, graceSec = 4 } = {}) {
  let wait = warmupSec; // aquecimento: ignora o começo (compilação de shaders) e a carência após baixar
  let elapsed = 0, frames = 0, bad = 0;

  return {
    sample(frameSeconds) {
      if (!(frameSeconds > 0) || frameSeconds > 0.25) return false; // aba em segundo plano, pausa, etc.
      if (wait > 0) { wait -= frameSeconds; return false; }
      elapsed += frameSeconds;
      frames++;
      if (elapsed < windowSec) return false;
      const fps = frames / elapsed;
      elapsed = 0; frames = 0;
      if (fps >= minFps) { bad = 0; return false; }
      if (++bad < strikes) return false;
      bad = 0; wait = graceSec;
      return true;
    },
    reset() { wait = warmupSec; elapsed = 0; frames = 0; bad = 0; },
  };
}
