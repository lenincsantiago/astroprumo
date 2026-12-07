// Reparte a grade do chão em pedaços (puro). A grade tem `cols` vértices por linha e, em cada quadrado, dois triângulos
// (6 índices), em fileiras por linha. O pedaço (k, r) leva os quadrados das colunas [⌊k(cols−1)/n⌋, ⌊(k+1)(cols−1)/n⌋) e das
// linhas [⌊r·L/m⌋, ⌊(r+1)·L/m⌋), com L = número de fileiras. Serve ao corte de tela: o que está fora do quadro (ou atrás do
// horizonte) não é desenhado. Ordem da lista: por faixa de colunas e, dentro dela, por faixa de linhas.
export function repartirIndices(indices, cols, n, m = 1) {
  const fileira = (cols - 1) * 6, linhas = indices.length / fileira, partes = [];
  for (let k = 0; k < n; k++) {
    const de = Math.floor((k * (cols - 1)) / n) * 6, ate = Math.floor(((k + 1) * (cols - 1)) / n) * 6, largura = ate - de;
    for (let r = 0; r < m; r++) {
      const j0 = Math.floor((r * linhas) / m), j1 = Math.floor(((r + 1) * linhas) / m), meu = new Uint32Array((j1 - j0) * largura);
      for (let j = j0, q = 0; j < j1; j++, q += largura) meu.set(indices.subarray(j * fileira + de, j * fileira + ate), q);
      partes.push(meu);
    }
  }
  return partes;
}
