// Direção do Sol em cada fase e a forma da sombra desenhada das rochas (puro).
import { wrapAngle } from './terrain.js';
import { modificadoresDe } from './missions.js';

// Sol mais perto da pista que da partida (45% do caminho): a pista, onde se pousa, fica bem iluminada; o lado oposto
// fica escuro. Monte Olimpo: a partida é longe, mas o cume continua claro. Retorna a direção no mundo.
export function direcaoDoSol(level) {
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
