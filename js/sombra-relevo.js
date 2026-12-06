// O relevo tapa o Sol (puro): caminha do ponto na direção do Sol e vê se o chão fica no caminho.
const ALCANCE = 300; // m: paredões mais distantes que isto não entram na conta
const BORDA = 0.04; // largura da penumbra (rad)
const FUNDO_DA_NOITE = -0.25; // seno: abaixo disso o planeta já tapa o Sol (js/sombra-planeta.js)

// Tempo (ms) que a conta pode usar neste quadro: até 4; quase nada se o quadro anterior já passou de 20 ms, para a
// queda de FPS não fazer o jogo baixar a qualidade (js/render/fps-governor.js).
export const orcamentoDoQuadro = (quadroMs) => Math.min(4, Math.max(0.5, 20 - quadroMs));

// p = ponto no mundo (centro do planeta na origem); sol = direção unitária; alturaEm(theta, phi) = chão (m) sobre o
// raio; hMax = maior altura do chão. Retorna 0 (tapado) a 1 (ao Sol).
export function solNoRelevo(p, sol, raio, alturaEm, hMax) {
  const r = Math.hypot(p[0], p[1], p[2]);
  if ((p[0] * sol[0] + p[1] * sol[1] + p[2] * sol[2]) / r < FUNDO_DA_NOITE) return 1;
  let luz = 1;
  for (let d = 2; d <= ALCANCE; d += Math.max(1.5, 0.12 * d)) {
    const x = p[0] + sol[0] * d, y = p[1] + sol[1] * d, z = p[2] + sol[2] * d, l = Math.hypot(x, y, z), h = l - raio;
    if (h > hMax && x * sol[0] + y * sol[1] + z * sol[2] > 0) break; // subindo e acima de tudo
    const folga = h - alturaEm(Math.atan2(x, y), Math.asin(z / l));
    luz = Math.min(luz, 0.5 + folga / (BORDA * d));
    if (luz <= 0) return 0;
  }
  return luz;
}

// Média com os vizinhos (pesos 1-2-1 nas duas direções) da coluna i da grade: sem ela a borda sai serrilhada, porque a
// passagem de luz para sombra é mais estreita que os quadrados da malha.
export function suavizarColuna(cru, saida, cols, linhas, i) {
  const a = Math.max(0, i - 1), b = Math.min(cols - 1, i + 1);
  for (let j = 0; j < linhas; j++) {
    const k = j * cols, antes = Math.max(0, j - 1) * cols, depois = Math.min(linhas - 1, j + 1) * cols;
    const media = (l) => cru[l + a] + 2 * cru[l + i] + cru[l + b];
    saida[k + i] = (media(antes) + 2 * media(k) + media(depois)) / 16;
  }
}
