// Referencial local da Lua: converte o estado (x, y centrado na Lua) em "para cima / tangente / altitude".
import { groundRadius, platformY, wrapAngle } from './terrain.js';
import { raioDe, densidade, bodyOf, velocidadeCircular } from './bodies.js';
import { feetPositions, PHYS, gravityAt, moduloDe } from './physics.js';

// Tangente = sentido da órbita (+θ). tilt > 0 = inclinado para esse sentido.
export function localFrame(s) {
  const r = Math.hypot(s.x, s.y);
  const theta = Math.atan2(s.x, s.y);
  const up = { x: s.x / r, y: s.y / r };
  const tan = { x: up.y, y: -up.x };
  return {
    r, theta, up, tan,
    vr: s.vx * up.x + s.vy * up.y,
    vt: s.vx * tan.x + s.vy * tan.y,
    tilt: wrapAngle(s.angle - theta),
  };
}

// Metros entre o pé mais baixo e o solo logo abaixo dele (nunca negativo).
export function altitude(s, level) {
  let alt = Infinity;
  for (const f of feetPositions(s)) alt = Math.min(alt, Math.hypot(f.x, f.y) - groundRadius(level, Math.atan2(f.x, f.y)));
  return Math.max(0, alt);
}

// Metros do pé mais baixo acima da pista (não do chão logo abaixo): passar sobre uma muralha não muda a conta.
export const alturaNaPista = (s, level) => Math.min(...feetPositions(s).map((f) => Math.hypot(f.x, f.y))) - raioDe(level) - platformY(level);

// Metros ao longo da superfície do centro da pista até o módulo (com sinal; + = à frente no sentido da órbita).
export const padOffset = (s, level) => raioDe(level) * wrapAngle(Math.atan2(s.x, s.y) - level.platform.angle);

// Sem combustível e numa trajetória que não toca o chão em 10 min: o módulo nunca mais pousa.
export function isStranded(s, level) {
  return s.fuel <= 0 && !predictPath(s, level, { seconds: 600, dt: 1, max: 700 }).impact;
}

// Missão de retorno: vence com `altitudeMin` m de altitude e velocidade para a frente (ou para trás) de órbita circular.
// Exigir a órbita inteira dentro da área de voo deixava uma janela de ~1 s para desligar o motor.
export const emOrbita = (s, level, altitudeMin) => altitude(s, level) >= altitudeMin
  && Math.abs(localFrame(s).vt) >= velocidadeCircular(level, Math.hypot(s.x, s.y)) - 0.05;

// Sem combustível e sem como cumprir `emOrbita`: parado na pista, ou numa órbita que nunca junta as duas marcas.
// Uma trajetória que ainda vai bater no solo não entra aqui: o próprio toque encerra a missão.
export function semVolta(s, level, altitudeMin) {
  if (s.fuel > 0) return false;
  if (s.noSolo) return true;
  const { points, impact } = predictPath(s, level, { seconds: 600, dt: 1, max: 700 });
  const h = s.x * s.vy - s.y * s.vx; // momento angular: sem motor nem ar ele não muda, e a velocidade lateral a r é h/r
  return !impact && !points.some((p) => {
    const r = Math.hypot(p.x, p.y);
    return r - groundRadius(level, Math.atan2(p.x, p.y)) - PHYS.footY >= altitudeMin && Math.abs(h) / r >= velocidadeCircular(level, r) - 0.05;
  });
}

// Trajetória sem empuxo nem vento (para o traço de previsão), COM o arrasto do ar do corpo (Marte). { points: [{x, y}], impact: bool }.
// Termina ao tocar o solo (último ponto interpolado no impacto), em `seconds` ou em `max` pontos.
export function predictPath(s, level, { seconds = 150, dt = 0.5, max = 400 } = {}) {
  let { x, y, vx, vy } = s;
  const points = [{ x, y }];
  const massa = s.mass ?? moduloDe(level).dryMass + (s.fuel ?? level.fuel ?? 0);
  const R = raioDe(level);
  const margin = (px, py) => Math.hypot(px, py) - groundRadius(level, Math.atan2(px, py)) - PHYS.footY;
  // Com atmosfera o arrasto pede passos menores (o erro do passo de 0,5 s chegava a 100 m): cada ponto do traço
  // vale `n` passos internos de dt/n (≤ 0,04 s). Sem atmosfera, n = 1 (como sempre).
  const n = bodyOf(level).atmosfera ? Math.max(1, Math.ceil(dt / 0.04)) : 1, h = dt / n;
  for (let t = 0; t < seconds && points.length < max; t += dt) {
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(x, y);
      if (r < 1) return { points, impact: false };
      const m0 = margin(x, y);
      if (m0 <= 0) return { points, impact: true };
      const g = gravityAt(r, level);
      vx -= (g * x / r) * h; vy -= (g * y / r) * h;
      const rho = densidade(level, r - R); // o mesmo arrasto de step(), sem o vento (determinístico)
      if (rho > 0) { const k = (0.5 * rho * PHYS.cd * PHYS.area * Math.hypot(vx, vy) * h) / massa; vx -= k * vx; vy -= k * vy; }
      const nx = x + vx * h, ny = y + vy * h;
      const m1 = margin(nx, ny);
      if (m1 <= 0) {
        const f = m0 / (m0 - m1);
        points.push({ x: x + (nx - x) * f, y: y + (ny - y) * f });
        return { points, impact: true };
      }
      x = nx; y = ny;
    }
    points.push({ x, y });
  }
  return { points, impact: false };
}
