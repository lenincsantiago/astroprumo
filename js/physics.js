// Física do módulo: pura (sem DOM nem three.js). Plano de jogo (x, y) com origem no CENTRO do corpo da fase
// (Lua, Marte, Europa, Bennu: js/bodies.js). A gravidade aponta para o centro e vale GM/r² (Newton): mais forte
// perto do corpo, mais fraca longe. Em corpos com atmosfera há arrasto real: ½·ρ·Cd·A·v².
// O "para cima" local é radial (θ = atan2(x, y)).
// Ângulo: 0 = apontando para +y; positivo = sentido horário. De pé em θ => angle = θ.
import { MOON_RADIUS, groundRadius, wrapAngle } from './terrain.js';
import { motorFactor } from './missions.js';
import { raioDe, gravidade, velocidadeCircular, densidade } from './bodies.js';

// Giro (rad/s, horário) do alvo da missão de acoplagem: a estação gira uma volta por órbita (gradiente de gravidade);
// o depósito gira `giroGrausS`. Usado pela estabilização de atitude (o módulo acompanha o giro do alvo).
export function giroAlvo(level) {
  const al = level.alvo;
  if (!al) return 0;
  if (al.tipo === 'estacao') { const r = raioDe(level) + al.alt; return velocidadeCircular(level, r) / r; }
  return (al.giroGrausS ?? 0.5) * Math.PI / 180;
}

export const PHYS = {
  g: 1.62, // gravidade lunar na superfície (m/s²), a real
  dryMass: 2000, // kg, sem combustível (módulo padrão; uma fase pode trocar com `modulo`)
  maxThrust: 12000, // N
  maxFuelFlow: 4, // kg/s com empuxo máximo
  cd: 1.2, // coeficiente de arrasto do módulo
  area: 12, // m², área frontal
  rcsForce: 50, // N por eixo: propulsores de translação (RCS), como nos veículos de acoplagem (reais: ~100–450 N)
  rcsFlow: 50 / (9.80665 * 280), // kg/s por eixo (Isp 280 s)
  angAccel: 2.5, // rad/s² quando o jogador gira
  maxAngVel: 1.2, // rad/s
  angDamp: 1.5, // 1/s: com a tecla solta, a rotação se amortece (para em ~2 s) em vez de girar para sempre
  footX: 1.6, // m, distância horizontal de cada pé ao centro
  footY: 1.8, // m, altura do centro sobre os pés
};

// A Lua do jogo é pequena (2 km), mas a gravidade na superfície é a real (1,62 m/s²): GM = g·R².
export const GM = PHYS.g * MOON_RADIUS ** 2;
// m/s² a r metros do centro. Sem `level` = Lua; com `level`, o corpo da fase (js/bodies.js).
export const gravityAt = (r, level = {}) => gravidade(level, r);

// Velocidade de uma órbita circular: v²/r = GM/r².
export const circularSpeed = (r, level = {}) => velocidadeCircular(level, r);

// Módulo da fase: o padrão (PHYS) com o que `level.modulo` trocar (dryMass, maxThrust, maxFuelFlow).
const moduloCache = new WeakMap();
export function moduloDe(level) {
  if (!level.modulo) return PHYS;
  let m = moduloCache.get(level);
  if (!m) { m = { ...PHYS, ...level.modulo }; moduloCache.set(level, m); }
  return m;
}

// level.start = { angle, alt, vr = 0, vt = 0, orbit = false, nariz = 0 }; alt = altura do centro do módulo sobre o raio do corpo.
// nariz: giro inicial do módulo em relação à vertical local (rad, horário; π/2 = nariz para a frente da órbita).
export function createLander(level) {
  if (level.start.x !== undefined) { // espaço profundo: posição e velocidade cartesianas (origem = o alvo)
    const { x, y, vx = 0, vy = 0, angle = 0 } = level.start;
    return {
      x, y, vx, vy, angle, angVel: 0, fuel: level.fuel,
      rcsFuel: level.rcsFuel ?? 0, mass: moduloDe(level).dryMass + level.fuel + (level.rcsFuel ?? 0),
      throttleApplied: 0, status: 'flying',
    };
  }
  const { angle: th, alt, vr = 0, orbit = false } = level.start;
  const r = raioDe(level) + alt;
  const vt = orbit ? circularSpeed(r, level) : (level.start.vt ?? 0);
  const sn = Math.sin(th), c = Math.cos(th);
  return {
    x: r * sn, y: r * c,
    vx: vr * sn + vt * c, vy: vr * c - vt * sn,
    angle: th + (level.start.nariz ?? 0), angVel: 0,
    fuel: level.fuel,
    rcsFuel: level.rcsFuel ?? 0, // tanque próprio do RCS (sem tanque, sem RCS)
    mass: moduloDe(level).dryMass + level.fuel + (level.rcsFuel ?? 0),
    throttleApplied: 0,
    status: 'flying', // 'flying' | 'touched' (quem avalia o pouso é scoring.js)
  };
}

// Velocidade do ar (m/s, ao longo da tangente) em corpos com atmosfera: rajadas de `level.ventoMs`, determinísticas.
export function ventoAr(level, t) {
  if (!level.ventoMs) return 0;
  const { amp, freq } = level.ventoMs;
  const w = 2 * Math.PI * freq;
  return amp * (0.7 * Math.sin(w * t) + 0.3 * Math.sin(2.3 * w * t + 1.3));
}

// Vento tangente à superfície (m/s²): soma de duas senoides, determinística no tempo t.
export function windAccel(level, t) {
  const { amp, freq } = level.wind;
  const w = 2 * Math.PI * freq;
  return amp * (0.7 * Math.sin(w * t) + 0.3 * Math.sin(2.3 * w * t + 1.3));
}

export function feetPositions(s) {
  const c = Math.cos(s.angle), sn = Math.sin(s.angle);
  return [-PHYS.footX, PHYS.footX].map((ox) => ({
    x: s.x + ox * c + -PHYS.footY * sn,
    y: s.y - ox * sn + -PHYS.footY * c,
  }));
}

// Pontos do casco (além dos pés), no referencial do módulo: cantos do estágio de descida e topo da cúpula.
const HULL = [[-1.6, -0.6], [1.6, -0.6], [-1.2, 1.0], [1.2, 1.0], [0, 2.1]];

function worldPoint(s, ox, oy) {
  const c = Math.cos(s.angle), sn = Math.sin(s.angle);
  return { x: s.x + ox * c + oy * sn, y: s.y - ox * sn + oy * c };
}

const below = (level, p) => Math.hypot(p.x, p.y) <= groundRadius(level, Math.atan2(p.x, p.y));

// Contato com o terreno: pelos pés (feet) e/ou pelo casco (body). null = no ar.
// O casco evita que um módulo virado atravesse o chão antes de os pés tocarem.
export function detectContact(s, level) {
  const feet = feetPositions(s).map((f) => below(level, f));
  const body = HULL.some(([ox, oy]) => { const p = worldPoint(s, ox, oy); return below(level, p); });
  return feet[0] || feet[1] || body ? { feet, body } : null;
}

// Segunda parte da missão de retorno: põe o módulo de pé, logo acima do solo, e o segura (`noSolo`) até o empuxo
// vencer o peso. Sem isso ele cairia e tocaria o chão antes de o acelerador subir.
export function prepararDecolagem(s, level) {
  const th = Math.atan2(s.x, s.y);
  Object.assign(s, { angle: th, angVel: 0, vx: 0, vy: 0, status: 'flying', noSolo: true });
  while (detectContact(s, level)) { s.x += 0.05 * Math.sin(th); s.y += 0.05 * Math.cos(th); }
}

// Avança a simulação `dt` segundos. input = {throttle: 0..1, rotate: -1|0|1}. Muta `s`.
export function step(s, input, dt, level, t) {
  if (s.status !== 'flying') return;

  const throttle = s.fuel > 0 ? Math.min(1, Math.max(0, input.throttle)) : 0;
  s.throttleApplied = throttle;

  const mod = moduloDe(level);
  const force = throttle * mod.maxThrust * motorFactor(level, t); // motor_falho entrega só uma fração do empuxo
  const a = force / s.mass;
  const r = Math.hypot(s.x, s.y);
  const wind = windAccel(level, t);
  const ux = r > 1e-9 ? s.x / r : 0, uy = r > 1e-9 ? s.y / r : 0; // no centro (o alvo, no espaço profundo) não há "para cima"
  const g = r > 1e-9 ? gravityAt(r, level) : 0;
  if (s.noSolo) {
    if (a <= g) { // parado na pista: só gasta combustível
      s.fuel = Math.max(0, s.fuel - throttle * mod.maxFuelFlow * dt);
      s.mass = mod.dryMass + s.fuel + s.rcsFuel;
      return;
    }
    s.noSolo = false;
  }
  let ax = a * Math.sin(s.angle) - g * ux + wind * uy;
  let ay = a * Math.cos(s.angle) - g * uy - wind * ux;
  const rho = densidade(level, r - raioDe(level)); // arrasto: ½·ρ·Cd·A·|v_rel|·v_rel / m (zero sem atmosfera)
  if (rho > 0) {
    const vw = ventoAr(level, t), tx = uy, ty = -ux; // vento ao longo da tangente
    const rx = s.vx - vw * tx, ry = s.vy - vw * ty, vrel = Math.hypot(rx, ry);
    const k = (0.5 * rho * PHYS.cd * PHYS.area * vrel) / s.mass;
    ax -= k * rx; ay -= k * ry;
  }
  // RCS: translação ao longo dos eixos do módulo (x = direita do módulo, y = nariz), 25 N por eixo.
  const rc = input.rcs;
  if (rc && s.rcsFuel > 0 && (rc.x || rc.y)) {
    const cx = Math.max(-1, Math.min(1, rc.x || 0)), cy = Math.max(-1, Math.min(1, rc.y || 0));
    const gasto = PHYS.rcsFlow * (Math.abs(cx) + Math.abs(cy)) * dt;
    const k = Math.min(1, s.rcsFuel / gasto); // o que resta no tanque limita o empuxo do passo
    const f = (PHYS.rcsForce * k) / s.mass, ca = Math.cos(s.angle), sa = Math.sin(s.angle);
    ax += f * (cx * ca + cy * sa);
    ay += f * (-cx * sa + cy * ca);
    s.rcsFuel = Math.max(0, s.rcsFuel - gasto * k);
  }
  s.vx += ax * dt;
  s.vy += ay * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  s.fuel = Math.max(0, s.fuel - throttle * mod.maxFuelFlow * dt);
  s.mass = mod.dryMass + s.fuel + s.rcsFuel;

  s.angVel = Math.max(-PHYS.maxAngVel, Math.min(PHYS.maxAngVel, s.angVel + input.rotate * PHYS.angAccel * dt));
  if (input.rotate === 0) { // sem tecla: a rotação se amortece (estabilização leve do módulo)
    // Nas missões de acoplagem a estabilização tende ao giro DO ALVO (atitude fixa em relação a ele), não a zero.
    const alvo = giroAlvo(level);
    s.angVel = alvo + (s.angVel - alvo) * Math.exp(-PHYS.angDamp * dt);
    if (Math.abs(s.angVel - alvo) < 1e-3) s.angVel = alvo;
  }
  s.angle += s.angVel * dt;
  s.angle = wrapAngle(s.angle);

  if (detectContact(s, level)) s.status = 'touched';
}
