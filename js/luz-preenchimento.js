// Luz de preenchimento (o que o Sol não alcança), conforme a altura do Sol em cada lugar (puro).
// As cores são lineares e já incluem a força da luz. A conta em GLSL está em js/render/luz-preenchimento.js.
import { bodyOf, semChao } from './bodies.js';
import { modificadoresDe, orientarTerra } from './missions.js';
import { direcaoDoSol } from './sombra-rocha.js';

export const CURVA_DIA = [-0.15, 0.2]; // seno da altura do Sol: toda noite e todo dia
export const CURVA_POEIRA = [-0.2, 0.3]; // Marte: o brilho da poeira no ar demora um pouco mais
export const POEIRA = { noite: 0.01, dia: 0.12 }; // quanto da cor do objeto a poeira devolve

// Noite: metade da luz anterior (céu 0x3a4a78 e chão 0x1a1816, em linear, vezes 0,7 / 2).
const NOITE_CEU = [0.042311, 0.068478, 0.187821].map((c) => c * 0.35);
const NOITE_CHAO = [0.01033, 0.009134, 0.008023].map((c) => c * 0.35);
// Dia: o que o chão iluminado devolve (de baixo) e um céu fraco (de cima), na cor do mundo. Escolha de visual.
const DIA = {
  lua: { ceu: [0.05, 0.05, 0.05], chao: [0.07, 0.07, 0.07] },
  europa: { ceu: [0.04, 0.052, 0.075], chao: [0.06, 0.075, 0.1] },
  marte: { ceu: [0.078, 0.058, 0.04], chao: [0.065, 0.043, 0.026] },
  bennu: { ceu: [0.13, 0.13, 0.13], chao: [0.11, 0.11, 0.11] }, // forte: as sombras mostram os detalhes
};

const suave = ([a, b], v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const quantoDia = (seno) => suave(CURVA_DIA, seno);
export const brilhoPoeira = (seno) => POEIRA.noite + (POEIRA.dia - POEIRA.noite) * suave(CURVA_POEIRA, seno);

// Luar da Terra: à noite a Terra ilumina a Lua com um cinza azulado, mais forte quanto mais "cheia" ela está vista de lá
// (Sol do lado oposto ao da Terra). Cor linear, só para o chão (o módulo continua escuro sem a lanterna).
export const LUAR_CHEIO = [0.05, 0.068, 0.105];
export function luarDaTerra(level) {
  const terra = orientarTerra(level);
  if (!terra || bodyOf(level).id !== 'lua') return [0, 0, 0];
  const t = terra.pos, s = direcaoDoSol(level), cos = (t[0] * s[0] + t[1] * s[1] + t[2] * s[2]) / (Math.hypot(...t) * Math.hypot(...s));
  return LUAR_CHEIO.map((c) => (c * (1 - cos)) / 2); // fração iluminada da Terra: 0 (nova) a 1 (cheia)
}

// null = a fase fica com a luz de sempre (noturna e espaço profundo).
export function preenchimentoDe(level) {
  if (semChao(level) || modificadoresDe(level).includes('noite')) return null;
  const id = bodyOf(level).id, dia = DIA[id] ?? DIA.lua;
  return { diaCeu: dia.ceu, diaChao: dia.chao, noiteCeu: NOITE_CEU, noiteChao: NOITE_CHAO, poeira: id === 'marte' };
}
