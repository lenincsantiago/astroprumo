// Regulagem da "câmera" conforme o Sol (puro): com o Sol baixo o chão recebe pouca luz, e a exposição abre.
const REFERENCIA = 0.5; // seno da altura do Sol (30°) a partir da qual não se abre
const MAXIMA = 2.4;

// seno = altura do Sol no chão sob o módulo. Abaixo do horizonte volta a 1 (aos poucos): à noite quem ilumina é a
// lanterna e o farol, que não devem estourar.
export function exposicaoDe(seno) {
  const aberta = Math.min(MAXIMA, Math.max(1, Math.sqrt(REFERENCIA / Math.max(seno, 0.04))));
  const t = Math.min(1, Math.max(0, (seno + 0.08) / 0.1)); // -4,6° a +1,1°
  return 1 + (aberta - 1) * t * t * (3 - 2 * t);
}
