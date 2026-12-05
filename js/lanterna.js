// Quando a lanterna do módulo fica acesa (puro). sol = "para cima" local · direção do Sol (menor = mais escuro).
export const LIGA = 0.10;
export const DESLIGA = 0.20; // folga entre os dois limites: não pisca na fronteira entre luz e sombra

// antes: estava acesa. manual: true/false = escolha do jogador; null = automática.
export function lanternaLigada(antes, { sol, noite, semChao, manual }) {
  if (manual !== null) return manual;
  if (semChao) return false; // espaço profundo: não há lado escuro de um mundo
  if (noite || sol < LIGA) return true;
  return sol > DESLIGA ? false : antes;
}
