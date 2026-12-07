// Vista de longe: quanto o chão deixa o detalhe repetido (fotos de 5 a 90 m) e passa a mostrar o mapa do planeta.
// O peso depende da distância entre a câmera e o ponto do chão (não da altitude), então o horizonte visto de baixo também melhora.
// d0: até aqui só o detalhe de perto. d1: daqui em diante só o mapa. Valores (m) ajustados olhando as capturas (tools/capturar-horizonte.mjs).
export const VISTA = {
  lua: { d0: 150, d1: 900 },
  marte: { d0: 150, d1: 900 },
  europa: { d0: 150, d1: 900 },
};

// 0 até d0, 1 a partir de d1, curva suave no meio. Entrada inválida (negativa, NaN) vale 0.
export function pesoLonge(dist, d0, d1) {
  if (!(dist > d0)) return 0;
  const t = Math.min(1, (dist - d0) / (d1 - d0));
  return t * t * (3 - 2 * t);
}

// Mesma curva no shader.
export const glslPesoLonge = `float pesoLonge(float dist, float d0, float d1) { return smoothstep(d0, d1, dist); }`;
