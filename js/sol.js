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

// Estrelas na Lua e em Europa como o olho vê: o clarão do chão iluminado as esconde. seno = altura do Sol no chão sob o módulo.
// Pontos [altura do Sol em graus, brilho do céu de 0 a 1], ajustados no olho.
const CEU_LUA = [[-5, 1], [3, 0.45], [11, 0.2], [20, 0.08]];
export function brilhoEstrelasDe(seno) {
  const h = (Math.asin(Math.min(1, Math.max(-1, seno))) * 180) / Math.PI;
  const i = CEU_LUA.findIndex(([altura]) => h < altura);
  if (i === 0) return CEU_LUA[0][1];
  if (i < 0) return CEU_LUA[CEU_LUA.length - 1][1];
  const [h0, v0] = CEU_LUA[i - 1], [h1, v1] = CEU_LUA[i];
  return v0 + ((v1 - v0) * (h - h0)) / (h1 - h0);
}
