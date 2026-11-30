import { feetPositions } from './physics.js';
import { wrapAngle } from './terrain.js';
import { bodyOf, raioDe } from './bodies.js';
import { localFrame, padOffset } from './orbit.js';
import { objetivoDe, alvoRaio, temEspera } from './missions.js';
import { alvoEstado } from './docking.js';

const PERFECT_FRACTION = 0.5; // pouso perfeito: metade dos limites da fase

// Avalia o módulo no instante do toque. Retorna {outcome: 'perfect'|'hard'|'crash', reasons}.
// O objetivo da fase (js/missions.js) decide onde vale pousar: na pista (pista, descarga) ou perto do farol.
// Na descarga a carga é frágil: um pouso duro (que em outras missões vale metade) a derruba.
export function evaluateLanding(s, level) {
  const { vy, vx, tiltDeg } = level.limits;
  const { angle, halfWidth } = level.platform;
  const objetivo = objetivoDe(level);
  const f = localFrame(s);
  const tilt = Math.abs((f.tilt * 180) / Math.PI);
  const reasons = [];

  // cada pé: distância ao longo da superfície até o centro da pista (dá a volta pela emenda θ = ±π)
  const R = raioDe(level);
  const noPouso = (p) => Math.abs(R * wrapAngle(Math.atan2(p.x, p.y) - angle)) <= halfWidth;
  if (objetivo.tipo === 'farol') {
    if (!(Math.abs(padOffset(s, level)) <= objetivo.raio)) reasons.push('fora_do_farol');
  } else if (!feetPositions(s).every(noPouso)) reasons.push('fora_da_plataforma');
  if (!(Math.abs(f.vr) < vy)) reasons.push('velocidade_vertical');
  if (!(Math.abs(f.vt) < vx)) reasons.push('velocidade_horizontal');
  if (!(tilt < tiltDeg)) reasons.push('inclinacao');
  if (reasons.length) return { outcome: 'crash', reasons };

  const perfect = Math.abs(f.vr) < vy * PERFECT_FRACTION
    && Math.abs(f.vt) < vx * PERFECT_FRACTION
    && tilt < tiltDeg * PERFECT_FRACTION;
  if (!perfect && temEspera(objetivo)) return { outcome: 'crash', reasons: [objetivo.tipo === 'amostra' ? 'amostra_danificada' : 'carga_danificada'] };
  return { outcome: perfect ? 'perfect' : 'hard', reasons };
}

// Base 1000 + combustível (até 500) + precisão no centro (até 300) + suavidade (até 200).
// Pouso duro vale metade; explosão vale zero.
export function computeScore(s, level, outcome) {
  if (outcome === 'crash') return 0;
  if (objetivoDe(level).tipo === 'acoplagem') { // acoplagem: 1000 + combustível principal (300) + RCS (500) + 200 pela captura
    const total = 1000 + 300 * Math.min(1, s.fuel / level.fuel) + 500 * Math.min(1, s.rcsFuel / level.rcsFuel) + 200;
    return Math.round(outcome === 'hard' ? total / 2 : total);
  }
  const fuel = 500 * Math.min(1, s.fuel / level.fuel);
  const center = 300 * (1 - Math.min(1, Math.abs(padOffset(s, level)) / alvoRaio(level)));
  const smooth = 200 * (1 - Math.min(1, Math.abs(localFrame(s).vr) / level.limits.vy));
  const total = 1000 + fuel + center + smooth;
  return Math.round(outcome === 'hard' ? total / 2 : total);
}

// Fora da área de jogo: conta como explosão ("perdeu-se no espaço").
// Cada corpo tem a sua altura máxima (m): acima dela o módulo se perdeu no espaço. Nas missões de acoplagem também
// vale a distância ao alvo (`alvo.distMax`, padrão 3000 m): afastar-se demais é perder o alvo.
export function isOutOfBounds(s, level, t = 0) {
  if (level.alvo) {
    const a = alvoEstado(level, t);
    if (Math.hypot(s.x - a.x, s.y - a.y) > (level.alvo.distMax ?? 3000)) return true;
  }
  return Math.hypot(s.x, s.y) - raioDe(level) > bodyOf(level).limiteAltura;
}
