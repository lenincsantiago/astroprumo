// Encontro e acoplagem (puro): o ALVO (estação em órbita ou depósito girando) é calculado por fórmula exata no
// tempo t; só o módulo é simulado (physics.js). A regra de acoplagem usa o movimento relativo entre as portas.
// Convenções do jogo: ângulo horário a partir de +y; nariz do módulo = (sin a, cos a); um ponto a d = (dx, dy)
// do centro de um corpo que gira a `w` (horário) tem velocidade extra w·(dy, −dx).
import { raioDe } from './bodies.js';
import { circularSpeed } from './physics.js';
import { wrapAngle } from './terrain.js';

// Limites da captura (adaptados das acoplagens reais): aproximação, velocidade lateral, desvio, alinhamento, giro.
export const LIMITES_ACOPLAGEM = { axial: 0.10, lateral: 0.05, desvio: 0.3, alinhamentoDeg: 5, giroDegS: 0.5 };
export const CAPTURA_DIST = 0.3; // m entre as portas para a captura
export const NARIZ = 2.3; // m do centro do módulo até a sua porta (no nariz)
export const RAIO_CASCO_MODULO = 1.8; // m: colisão com o casco do alvo

const DEG = Math.PI / 180;

// Limites e distância de captura da fase: os padrões, com o que `level.alvo.limites` / `level.alvo.captura` trocar.
export const limitesDe = (level) => ({ ...LIMITES_ACOPLAGEM, ...level.alvo?.limites });
const capturaDe = (level) => level.alvo?.captura ?? CAPTURA_DIST;

// Estado do alvo no instante t: centro, velocidade, ângulo/giro (horários), porta (posição, direção, velocidade).
export function alvoEstado(level, t) {
  const al = level.alvo;
  let x, y, vx, vy, ang, w, portDirX, portDirY;
  const rs = al.rs ?? (al.tipo === 'estacao' ? 6 : 4);
  if (al.tipo === 'estacao') {
    const r = raioDe(level) + al.alt, v = circularSpeed(r, level);
    w = v / r;
    const th = (al.angle0 ?? 0) + w * t;
    x = r * Math.sin(th); y = r * Math.cos(th);
    vx = v * Math.cos(th); vy = -v * Math.sin(th);
    ang = th; // apontada para "cima" local (gradiente de gravidade)
    portDirX = -Math.cos(th); portDirY = Math.sin(th); // porta na traseira: −tangente
  } else { // deposito: parado e girando
    x = al.x0 ?? 0; y = al.y0 ?? 0; vx = al.vx ?? 0; vy = al.vy ?? 0;
    w = (al.giroGrausS ?? 0.5) * DEG;
    ang = (al.ang0 ?? 0) + w * t;
    portDirX = Math.sin(ang); portDirY = Math.cos(ang);
  }
  const dx = portDirX * rs, dy = portDirY * rs;
  return {
    x, y, vx, vy, ang, w, rs, portDirX, portDirY,
    portX: x + dx, portY: y + dy, portVx: vx + w * dy, portVy: vy - w * dx,
  };
}

// Porta do módulo (no nariz): posição e velocidade.
function portaDoModulo(s) {
  const dx = Math.sin(s.angle) * NARIZ, dy = Math.cos(s.angle) * NARIZ;
  return { x: s.x + dx, y: s.y + dy, vx: s.vx + s.angVel * dy, vy: s.vy - s.angVel * dx };
}

// Movimento relativo entre as portas (eixo = direção da porta do alvo; + = módulo na frente dela).
export function relativo(s, level, t) {
  const a = alvoEstado(level, t), m = portaDoModulo(s);
  const rx = m.x - a.portX, ry = m.y - a.portY;
  const px = -a.portDirY, py = a.portDirX; // perpendicular (90° anti-horário)
  // Velocidade relativa NO REFERENCIAL DO ALVO (que gira com ele): tira a rotação do referencial, w·(ry, −rx). Longe
  // da porta isso é o que importa (dois corpos na mesma órbita têm velocidade relativa ~0 nesse referencial, embora o
  // vetor da velocidade inercial de cada um aponte para um lado); na porta (rx = ry = 0) coincide com a diferença direta.
  const vrx = m.vx - a.portVx - a.w * ry, vry = m.vy - a.portVy + a.w * rx;
  const alvoNariz = Math.atan2(-a.portDirX, -a.portDirY); // para onde o nariz do módulo deve apontar
  return {
    dist: Math.hypot(rx, ry),
    axial: rx * a.portDirX + ry * a.portDirY,
    lateral: rx * px + ry * py,
    closing: -(vrx * a.portDirX + vry * a.portDirY), // + = aproximando
    latVel: vrx * px + vry * py,
    alignDeg: Math.abs(wrapAngle(s.angle - alvoNariz)) / DEG,
    giroDegS: Math.abs(s.angVel - a.w) / DEG,
    lim: limitesDe(level), // limites da captura nesta fase (painel e avaliação)
  };
}

// Resultado da captura: dentro de metade dos limites = perfeita; até o limite = "hard" (vale metade);
// acima de algum limite (ou se afastando) = acoplagem brusca.
export function avaliarAcoplagem(rel) {
  const L = rel.lim ?? LIMITES_ACOPLAGEM;
  const itens = [
    ['aproximacao', rel.closing, L.axial], ['lateral', Math.abs(rel.latVel), L.lateral], ['desvio', Math.abs(rel.lateral), L.desvio],
    ['alinhamento', rel.alignDeg, L.alinhamentoDeg], ['giro', rel.giroDegS, L.giroDegS],
  ];
  const razoes = itens.map(([, v, l]) => v / l);
  if (!(rel.closing > 0) || razoes.some((r) => r > 1)) {
    return { outcome: 'crash', reasons: ['acoplagem_brusca'], medidas: itens.filter(([, v, l]) => v > l).map(([nome, valor, limite]) => ({ nome, valor, limite })) };
  }
  return { outcome: razoes.every((r) => r <= 0.5) ? 'perfect' : 'hard', reasons: [] };
}

// Assistente de acoplagem (fases com `alvo.assistente`), como a rotação que já se estabiliza sozinha:
// - lateral: enquanto o jogador não aperta J/L, o RCS lateral anula a velocidade lateral e puxa o módulo para o eixo
//   da porta (a força de Coriolis da órbita não o empurra para fora);
// - aproximação: enquanto o jogador não aperta I/K, o RCS freia até uma velocidade segura que diminui perto da porta
//   (menos de 0,1 m/s na captura);
// - segurando I: acelera só até essa velocidade segura (segurar I até a porta nunca passa do limite). K manda sempre.
// O eixo x do RCS (direita do módulo) coincide com o eixo `lateral` quando o nariz aponta para a porta; o eixo y (nariz)
// com a aproximação (`closing`).
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
export function assistente(rcs, rel) {
  let { x, y } = rcs;
  if (!x) { x = clamp1(-20 * (rel.latVel + 0.15 * rel.lateral)); if (Math.abs(x) < 0.02) x = 0; }
  const seguro = Math.min(0.3, 0.06 + 0.03 * Math.max(0, rel.axial));
  if (!y) y = rel.closing > seguro ? clamp1(-20 * (rel.closing - seguro)) : 0;
  else if (y > 0 && rel.closing >= seguro) y = clamp1(-20 * (rel.closing - seguro)); // já no limite: segura (ou freia)
  return { ...rcs, x, y };
}

// Depois de cada passo: captura (portas a ≤ 0,3 m, ou `alvo.captura`), colisão com o casco, ou nada.
export function checarAcoplagem(s, level, t) {
  const rel = relativo(s, level, t);
  if (rel.dist <= capturaDe(level)) return { tipo: 'captura', r: avaliarAcoplagem(rel), rel };
  const a = alvoEstado(level, t);
  if (Math.hypot(s.x - a.x, s.y - a.y) < a.rs + RAIO_CASCO_MODULO) return { tipo: 'colisao' };
  return null;
}

// Prende o módulo à porta do alvo (nariz oposto à direção da porta) e o faz acompanhar o alvo no instante t.
export function acoplar(s, level, t) {
  const a = alvoEstado(level, t);
  s.angle = Math.atan2(-a.portDirX, -a.portDirY);
  s.angVel = a.w;
  const nx = Math.sin(s.angle), ny = Math.cos(s.angle); // nariz = −direção da porta
  s.x = a.portX - nx * NARIZ; s.y = a.portY - ny * NARIZ;
  const dx = nx * NARIZ, dy = ny * NARIZ; // porta do módulo em relação ao centro dele
  s.vx = a.portVx - s.angVel * dy; s.vy = a.portVy + s.angVel * dx;
  s.status = 'docked';
}
