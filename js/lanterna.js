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

export const DECAIMENTO = 1.4; // como a luz do foco enfraquece com a distância
const PERTO = 30, LONGE = 250; // m de altitude: claridade cheia até PERTO, fraca em LONGE (a órbita)
const FORTE = 2.2, FRACA = 0.35;

// Claridade da mancha no chão conforme a altitude (m). Sem chão (infinito) vale como perto: é a luz sobre o alvo.
export function claridadeNoChao(alt) {
  if (!Number.isFinite(alt)) return FORTE;
  const k = Math.log(Math.min(LONGE, Math.max(PERTO, alt)) / PERTO) / Math.log(LONGE / PERTO);
  return FORTE * (FRACA / FORTE) ** k;
}

// Intensidade do foco para a mancha ter essa claridade. cos = cosseno do ângulo do foco com a vertical.
export function intensidadeDoFoco(alt, cos) {
  const altura = Number.isFinite(alt) ? Math.max(alt, 12) : 12;
  return claridadeNoChao(alt) * (altura / cos) ** DECAIMENTO;
}
