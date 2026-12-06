// Direção do Sol em cada fase e a forma da sombra desenhada das rochas (puro).
import { wrapAngle } from './terrain.js';
import { modificadoresDe } from './missions.js';

// Direção do Sol no mundo. Com `level.sol`: a altura e o azimute reais do lugar, medidos na pista. Sem ele (órbitas):
// o Sol mais perto da pista que da partida (45% do caminho).
export function direcaoDoSol(level) {
  if (level.sol) {
    const e = (level.sol.altura * Math.PI) / 180, z = (level.sol.azimute * Math.PI) / 180, a = level.platform.angle;
    const leste = Math.cos(e) * Math.sin(z), norte = Math.cos(e) * Math.cos(z), cima = Math.sin(e); // norte do jogo = −z
    return [leste * Math.cos(a) + cima * Math.sin(a), cima * Math.cos(a) - leste * Math.sin(a), -norte];
  }
  const desvio = 0.45 * wrapAngle(level.start.angle - level.platform.angle), max = level.terrain.vulcao ? 0.55 : Math.PI;
  const a = level.platform.angle + Math.max(-max, Math.min(max, desvio));
  return [0.8 * Math.sin(a), 0.8 * Math.cos(a), 0.6];
}

// O mesmo Sol no referencial da pista (x = ao longo do voo, y = para cima); null na fase noturna.
export function solDaPista(level) {
  if (modificadoresDe(level).includes('noite')) return null;
  const [x, y, z] = direcaoDoSol(level), c = Math.cos(level.platform.angle), s = Math.sin(level.platform.angle);
  return [x * c - y * s, x * s + y * c, z];
}

const MANCHA = 1.3, EXTRA_MAX = 2.7; // em vezes o tamanho da rocha: mancha sem Sol; no total, até 4

const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const diaCom = (h) => { const t = Math.min(1, Math.max(0, (h + 0.02) / 0.14)); return t * t * (3 - 2 * t); }; // 0 = sem Sol

// cima = vertical no lugar da rocha (decide dia e noite); chao = normal do chão ali (a inclinação muda o comprimento);
// sol = direção do Sol (mesmo referencial) ou null.
// lado = direção no chão para longe do Sol (null se não há); comp, larg e desvio em vezes o tamanho da rocha.
export function sombraDaRocha(cima, sol, chao = cima) {
  const h = sol ? ponto(sol, chao) : -1; // seno da altura do Sol sobre o chão
  const dia = sol ? Math.min(diaCom(ponto(sol, cima)), diaCom(h)) : 0;
  const noChao = sol ? chao.map((c, i) => h * c - sol[i]) : [0, 0, 0];
  const horizontal = Math.hypot(...noChao);
  const temLado = dia > 0 && horizontal > 1e-6;
  const extra = temLado ? dia * Math.min(EXTRA_MAX, (0.7 * horizontal) / Math.max(h, 0.01)) : 0; // 0,7: altura da rocha
  return {
    lado: temLado ? noChao.map((v) => v / horizontal) : null,
    comp: MANCHA + extra, larg: MANCHA + 0.2 * dia, desvio: extra / 2,
  };
}
