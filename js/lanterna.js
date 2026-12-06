// Quando a lanterna do módulo fica acesa (puro). sol = "para cima" local · direção do Sol (menor = mais escuro).
export const LIGA = 0.01; // Sol no horizonte
export const DESLIGA = 0.035; // 2° // folga entre os dois limites: não pisca na fronteira entre luz e sombra

// antes: estava acesa. manual: true/false = escolha do jogador; null = automática.
// moduloAoSol (0..1, só na acoplagem em órbita): lá no alto o que importa é o próprio módulo ter Sol, não o chão.
export function lanternaLigada(antes, { sol, noite, semChao, manual, moduloAoSol, relevo = 1 }) {
  if (manual !== null) return manual;
  if (semChao) return false; // espaço profundo: não há lado escuro de um mundo
  if (moduloAoSol !== undefined) return moduloAoSol < 0.5 ? true : moduloAoSol > 0.8 ? false : antes;
  if (noite || sol < LIGA || relevo < 0.5) return true; // relevo (0..1): o morro tapando o Sol no lugar
  return sol > DESLIGA && relevo > 0.8 ? false : antes;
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

const FAROL_ALCANCE = 150; // m: farol de acoplagem na ponta do módulo

// Intensidade do farol para o alvo a `distancia` m: claridade quase constante, mais fraca encostando.
// noSol (0..1): com o alvo iluminado pelo Sol a vista não está adaptada ao escuro, e o farol quase não se nota.
export function intensidadeDoFarol(distancia, noSol = 0) {
  const d = Math.min(FAROL_ALCANCE, Math.max(4, distancia));
  // alta de propósito: ilumina de frente o que a câmera vê de lado, e faz as vezes da vista que se adapta ao escuro
  const claridade = 3.5 + 5.5 * Math.min(1, (d - 4) / 14); // 3,5 encostando; 9 a partir de 18 m
  return claridade * (1 - 0.9 * noSol) * d ** DECAIMENTO;
}
