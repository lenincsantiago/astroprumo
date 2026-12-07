// Giro do céu real (puro). O catálogo de estrelas está em coordenadas equatoriais J2000 (x: equinócio, z: polo norte celeste).
// Cada fase conhece duas direções no mundo do jogo: o Sol e o eixo de rotação do corpo. No céu real, o Sol fica na eclíptica
// (data = longitude eclíptica `solLong` da fase) e o eixo tem coordenadas conhecidas (BODIES[x].polo). Com as duas direções
// dos dois lados, a rotação fica determinada (método TRIAD). O Sol bate exato; o eixo, o melhor possível: as alturas do Sol
// do jogo não são todas fisicamente possíveis, então o polo pode sair uns graus fora (constelações continuam rígidas).
import { bodyOf } from './bodies.js';
import { direcaoDoSol } from './sombra-rocha.js';
import { poloDoMundo } from './missions.js';

const G = Math.PI / 180, OBLIQUIDADE = 23.4392911 * G;
const unit = (v) => v.map((c) => c / Math.hypot(...v));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Direção equatorial a partir de ascensão reta e declinação (graus).
export const vetorEq = (ra, dec) => [Math.cos(dec * G) * Math.cos(ra * G), Math.cos(dec * G) * Math.sin(ra * G), Math.sin(dec * G)];
// Sol na eclíptica, em longitude eclíptica (graus).
export const solEq = (lambda) => [Math.cos(lambda * G), Math.sin(lambda * G) * Math.cos(OBLIQUIDADE), Math.sin(lambda * G) * Math.sin(OBLIQUIDADE)];

const triad = (a, b) => { const t2 = unit(cruz(a, b)); return [a, t2, cruz(a, t2)]; };

// Matriz 3x3 (linhas) que leva um vetor equatorial ao mundo do jogo.
export function girarCeu(solMundo, poloMundo, solCeu, poloCeu) {
  const W = triad(unit(solMundo), unit(poloMundo)), E = triad(unit(solCeu), unit(poloCeu));
  return [0, 1, 2].map((i) => [0, 1, 2].map((j) => W[0][i] * E[0][j] + W[1][i] * E[1][j] + W[2][i] * E[2][j]));
}
export const aplicar = (m, v) => m.map((l) => l[0] * v[0] + l[1] * v[1] + l[2] * v[2]);

// Rotação do céu da fase. `solLong` omitido: 0 (Sol no equinócio de março).
export function orientarCeu(level) {
  const polo = bodyOf(level).polo;
  return girarCeu(direcaoDoSol(level), poloDoMundo(level), solEq(level.solLong ?? 0), vetorEq(polo.ra, polo.dec));
}
