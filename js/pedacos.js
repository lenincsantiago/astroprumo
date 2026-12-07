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

// Normais por vértice de uma malha indexada, o mesmo que computeVertexNormals do three.js (soma dos produtos vetoriais, que pesa
// pela área), mas em passos (`yield` a cada 20 mil triângulos) para não congelar a tela na construção do chão.
export function* normaisEmPassos(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[c] - pos[b], uy = pos[c + 1] - pos[b + 1], uz = pos[c + 2] - pos[b + 2];
    const vx = pos[a] - pos[b], vy = pos[a + 1] - pos[b + 1], vz = pos[a + 2] - pos[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z;
    n[b] += x; n[b + 1] += y; n[b + 2] += z;
    n[c] += x; n[c + 1] += y; n[c + 2] += z;
    if (t % 60000 === 59997) yield;
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
    if (i % 60000 === 59997) yield;
  }
  return n;
}
