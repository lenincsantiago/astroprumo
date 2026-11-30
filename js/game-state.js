// Estado da campanha: telas, vidas, pontuação e progresso salvo. Puro: o storage é injetado.
const KEY = 'pousolunar:v1';
export const LIVES = 3;

// localStorage pode lançar erro (aba privada, bloqueado): nunca deixa isso quebrar o jogo.
export function safeStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function load(storage) {
  const out = { best: {} };
  try {
    const raw = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      for (const [id, v] of Object.entries(raw.best ?? {})) {
        if (Number.isFinite(v) && v >= 0) out.best[id] = v;
      }
    }
  } catch { /* dado corrompido ou storage bloqueado: começa do zero */ }
  return out;
}

export function createGame(storage, levelCount) {
  const saved = load(storage);
  const save = () => {
    try { storage?.setItem(KEY, JSON.stringify({ best: g.best })); } catch { /* sem salvar */ }
  };

  const g = {
    phase: 'menu', // menu | levelSelect | briefing | playing | paused | result | gameover
    lives: LIVES,
    levelIndex: 0,
    totalScore: 0,
    best: saved.best, // { [id da fase]: melhor pontuação }
    unlocked: levelCount, // quantidade de fases liberadas: todas, desde a primeira vez (nenhuma fase é obrigatória)
    lastResult: null,
    won: false,

    goMenu() { g.phase = 'menu'; },
    openLevelSelect() { g.phase = 'levelSelect'; },

    startCampaign(index) {
      g.levelIndex = Math.min(Math.max(0, index), g.unlocked - 1);
      g.lives = LIVES;
      g.totalScore = 0;
      g.lastResult = null;
      g.won = false;
      g.phase = 'briefing'; // a missão só começa em beginMission()
    },

    // Do briefing para o voo. Refazer a fase (restartLevel) não passa pelo briefing de novo.
    beginMission() { if (g.phase === 'briefing') g.phase = 'playing'; },

    restartLevel() {
      if (g.phase === 'menu' || g.phase === 'levelSelect' || g.phase === 'briefing' || g.phase === 'gameover') return;
      // Refazer uma fase em que já pousou desfaz aqueles pontos (evita somar duas vezes).
      if (g.phase === 'result' && g.lastResult?.outcome !== 'crash') g.totalScore -= g.lastResult.score;
      g.lastResult = null;
      g.phase = 'playing';
    },

    nextLevel() {
      if (g.phase !== 'result' || g.lastResult?.outcome === 'crash') return;
      g.levelIndex = Math.min(levelCount - 1, g.levelIndex + 1);
      g.phase = 'briefing';
    },

    pause() { if (g.phase === 'playing') g.phase = 'paused'; },
    resume() { if (g.phase === 'paused') g.phase = 'playing'; },

    // result = { outcome: 'perfect' | 'hard' | 'crash', score, reasons }
    finishLanding(result) {
      if (g.phase !== 'playing') return;
      g.lastResult = result;
      if (result.outcome === 'crash') {
        g.lives -= 1;
        g.phase = g.lives <= 0 ? 'gameover' : 'result';
        return;
      }
      const id = g.levelIndex + 1;
      g.totalScore += result.score;
      g.best[id] = Math.max(g.best[id] ?? 0, result.score);
      save();
      if (g.levelIndex >= levelCount - 1) { g.won = true; g.phase = 'gameover'; } else g.phase = 'result';
    },
  };
  return g;
}
