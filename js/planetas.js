// Onde estavam os planetas num dado dia, vistos de Bennu (puro). Planetas: elementos orbitais aproximados do JPL (J2000, válidos de
// 1800 a 2050; erro de fração de grau). Bennu: elementos do JPL SBDB (época 01/01/2011). Órbitas elípticas, sem perturbações.
const G = Math.PI / 180, OBLIQUIDADE = 23.4392911 * G;

// [a (UA), e, i, longitude média L, longitude do periélio, longitude do nó] em J2000 e a variação de cada um por século.
const PLANETAS = {
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  terra: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  marte: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturno: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
};
const BENNU = { a: 1.12639, e: 0.20375, i: 6.0349, no: 2.0609, peri: 66.2231, M0: 101.7039, jd0: 2455562.5, periodoD: 436.65 };

// Posição heliocêntrica eclíptica (UA). peri = argumento do periélio; M = anomalia média (graus).
function posicao(a, e, i, peri, no, M) {
  let E = M * G;
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M * G) / (1 - e * Math.cos(E)); // equação de Kepler
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(peri * G), sw = Math.sin(peri * G), cn = Math.cos(no * G), sn = Math.sin(no * G), ci = Math.cos(i * G), si = Math.sin(i * G);
  return [
    (cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y,
    (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y,
    sw * si * x + cw * si * y,
  ];
}
const diaJuliano = (iso) => Date.parse(iso) / 86400000 + 2440587.5;

export function heliocentrica(nome, iso) {
  const jd = diaJuliano(iso);
  if (nome === 'bennu') return posicao(BENNU.a, BENNU.e, BENNU.i, BENNU.peri, BENNU.no, (BENNU.M0 + (360 / BENNU.periodoD) * (jd - BENNU.jd0)) % 360);
  const T = (jd - 2451545) / 36525, [a, e, i, L, lp, no] = PLANETAS[nome][0].map((v, k) => v + PLANETAS[nome][1][k] * T);
  return posicao(a, e, i, lp - no, no, (((L - lp) % 360) + 360) % 360);
}

// Direção equatorial (a do catálogo de estrelas) e distância (UA) de `de` até `para`; `para` null = o Sol.
export function vista(para, de, iso) {
  const p = para ? heliocentrica(para, iso) : [0, 0, 0], o = heliocentrica(de, iso);
  const [x, y, z] = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], dist = Math.hypot(x, y, z);
  return { dir: [x, y * Math.cos(OBLIQUIDADE) - z * Math.sin(OBLIQUIDADE), y * Math.sin(OBLIQUIDADE) + z * Math.cos(OBLIQUIDADE)].map((c) => c / dist), dist };
}
export const NOMES = Object.keys(PLANETAS);
