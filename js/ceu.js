// Giro do céu real (puro). O catálogo de estrelas está em coordenadas equatoriais J2000 (x: equinócio, z: polo norte celeste).
// Cada fase conhece duas direções no mundo do jogo: o Sol e o eixo de rotação do corpo. No céu real, o Sol fica na eclíptica
// (data = longitude eclíptica `solLong` da fase) e o eixo tem coordenadas conhecidas (BODIES[x].polo). Com as duas direções
// dos dois lados, a rotação fica determinada (método TRIAD). O Sol bate exato; o eixo, o melhor possível: as alturas do Sol
// do jogo não são todas fisicamente possíveis, então o polo pode sair uns graus fora (constelações continuam rígidas).
import { bodyOf } from './bodies.js';
import { direcaoDoSol } from './sombra-rocha.js';
import { poloDoMundo } from './missions.js';
import { vista } from './planetas.js';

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

// Onde o Sol está entre as estrelas: com `level.data`, o Sol visto de Bennu naquele dia (js/planetas.js); senão `solLong`.
export const solCeuDe = (level) => (level.data ? vista(null, 'bennu', level.data).dir : solEq(level.solLong ?? 0));

// Rotação do céu da fase. `solLong` omitido: 0 (Sol no equinócio de março).
export function orientarCeu(level) {
  const polo = bodyOf(level).polo;
  return girarCeu(direcaoDoSol(level), poloDoMundo(level), solCeuDe(level), vetorEq(polo.ra, polo.dec));
}

// Luas de Marte (dados reais). Observador na superfície; o Sol do jogo fica parado, então o observador gira com o planeta:
// a lua anda no céu à taxa da órbita menos a rotação de Marte (Fobos nasce no oeste, Deimos no leste, devagar).
export const MARTE = { raioKm: 3389.5, diaSideralH: 24.6229 };
export const LUAS_MARTE = {
  fobos: { aKm: 9376, periodoH: 7.6539, raioKm: 11.08 },
  deimos: { aKm: 23463.2, periodoH: 30.312, raioKm: 6.2 },
};
const sub = (a, b) => a.map((c, i) => c - b[i]);
const mul = (a, k) => a.map((c) => c * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Direção unitária e distância (km) da lua vista de `up` (vertical do observador, unitária). A órbita é circular no equador:
// fase (graus) conta a partir da projeção do Sol no plano do equador; t em segundos; polo = eixo de Marte no mundo.
export function luaVista(polo, solMundo, lua, faseGraus, t, up) {
  const p = unit(polo), e1 = unit(sub(solMundo, mul(p, dot(solMundo, p)))), e2 = cruz(p, e1);
  const w = 2 * Math.PI * (1 / (lua.periodoH * 3600) - 1 / (MARTE.diaSideralH * 3600)), f = faseGraus * G + w * t;
  const v = [0, 1, 2].map((i) => lua.aKm * (Math.cos(f) * e1[i] + Math.sin(f) * e2[i]) - MARTE.raioKm * up[i]);
  const dist = Math.hypot(...v);
  return { dir: mul(v, 1 / dist), dist };
}

// Luas de Júpiter vistas de Europa (dados reais: raio da órbita, período e raio da lua). Todas no plano do equador de Júpiter,
// então aparecem em fila na linha do equador dele.
export const EUROPA_ORBITA = { aKm: 671100, periodoD: 3.551 };
export const LUAS_JUPITER = {
  io: { aKm: 421800, periodoD: 1.769, raioKm: 1821.6 },
  ganimedes: { aKm: 1070400, periodoD: 7.155, raioKm: 2634.1 },
  calisto: { aKm: 1882700, periodoD: 16.689, raioKm: 2410.3 },
};
// dirJup e eixo: unitários e perpendiculares, no mundo (js/missions.js orientarJupiter). fase (graus): ângulo da lua em volta de
// Júpiter a partir da direção de Europa; t em s. Devolve direção, distância (km) e se a lua está além do plano de Júpiter.
export function luaDeJupiter(dirJup, eixo, lua, faseGraus, t, europa = EUROPA_ORBITA) {
  const lado = cruz(dirJup, eixo), f = faseGraus * G + (2 * Math.PI * t * (1 / lua.periodoD - 1 / europa.periodoD)) / 86400;
  const v = [0, 1, 2].map((i) => europa.aKm * dirJup[i] + lua.aKm * (Math.sin(f) * lado[i] - Math.cos(f) * dirJup[i]));
  const dist = Math.hypot(...v);
  return { dir: mul(v, 1 / dist), dist, atras: dot(v, dirJup) > europa.aKm };
}
