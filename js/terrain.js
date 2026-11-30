import { raioDe, bodyOf, semChao } from './bodies.js';

// Altura do terreno h(θ, φ) sobre a Lua esférica: pura e determinística (usada pela física e pelo desenho).
// θ = ângulo no plano de jogo (0 = topo, cresce para +x); φ = latitude (só relevo visual).
export const MOON_RADIUS = 2000; // m: raio da Lua (os outros corpos: veja js/bodies.js; o código usa raioDe(level))
const BLEND = 12; // metros de transição entre o terreno e a área plana (pista + base)
export const PAD_HALF_DEPTH = 9; // a pista ocupa ±9 m em z
export const BASE_ZONE = { halfWidth: 30, zMin: -70, zMax: -9 }; // base atrás da pista (z < 0 = longe da câmera)
// Ondas inteiras ao redor do corpo: o terreno fecha sem emenda em θ = ±π. Escalam com o raio: 0,045 e 0,11 ondas
// por metro (90 e 220 na Lua; a mais curta tem ~57 m, e a malha desenhada consegue seguir).
const ondasCache = new Map();
const ondas = (R) => { let k = ondasCache.get(R); if (!k) { k = [Math.max(2, Math.round(0.045 * R)), Math.max(4, Math.round(0.11 * R))]; ondasCache.set(R, k); } return k; };

export function wrapAngle(a) {
  const t = a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI)); // [-π, π)
  return t === -Math.PI ? Math.PI : t;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const phaseCache = new Map();
function phases(seed) {
  let p = phaseCache.get(seed);
  if (!p) {
    const r = mulberry32(seed);
    p = [r() * 2 * Math.PI, r() * 2 * Math.PI, r() * 2 * Math.PI];
    phaseCache.set(seed, p);
  }
  return p;
}

// Crateras só visuais, espalhadas pela Lua (a física só lê o plano de jogo, φ = 0): nenhuma encosta nesse plano.
// Muitas pequenas e poucas grandes; as grandes ficam longe do plano. Determinístico pela semente da fase.
const scatterCache = new WeakMap();
export function scatterCraters(level, count = 500) {
  let list = scatterCache.get(level);
  if (list) return list;
  const rnd = mulberry32(level.terrain.seed + 9000);
  const R = raioDe(level), escala = R / 2000; // corpos menores: crateras menores e menos delas (Lua = 1)
  count = Math.max(60, Math.round(count * escala * escala));
  list = [];
  for (let i = 0; i < count; i++) {
    const r = (12 + 140 * rnd() ** 3) * escala;
    const phi = Math.asin(2 * rnd() - 1);
    const angle = (rnd() * 2 - 1) * Math.PI;
    const depth = r * (0.08 + 0.12 * rnd());
    if (Math.abs(R * Math.sin(phi)) > r + 5) list.push({ angle, phi, r, depth });
  }
  scatterCache.set(level, list);
  return list;
}

const craterDrop = (R, theta, phi, c) => {
  const cp = c.phi ?? 0;
  const cosd = Math.min(1, Math.sin(phi) * Math.sin(cp) + Math.cos(phi) * Math.cos(cp) * Math.cos(theta - c.angle));
  const d = (R * Math.acos(cosd)) / c.r;
  return d < 1 ? c.depth * (1 - d * d) ** 2 : 0;
};

// Terreno sem a área plana: ondulações + crateras da fase + (fora do plano) crateras visuais.
function rawHeight(level, theta, phi = 0) {
  const { seed, amp, craters } = level.terrain;
  const [p1, p2] = phases(seed);
  // As cristas das ondas serpenteiam em z (os termos em sin(z) valem 0 no plano de jogo, φ = 0): sem listras retas vistas de cima.
  const R = raioDe(level), K = ondas(R);
  const z = R * phi;
  const e = R / 2000; // as ondas fora do plano de voo acompanham o tamanho do corpo (Lua = 1)
  let h = amp * (0.65 * Math.sin(K[0] * theta + 62 * e * phi + 2.5 * Math.sin(z / 30) + p1) + 0.35 * Math.sin(K[1] * theta - 94 * e * phi + 2 * Math.sin(z / 21) + p2));
  for (const c of craters) h -= craterDrop(R, theta, phi, c);
  if (phi !== 0) {
    for (const c of scatterCraters(level)) {
      if (Math.abs(phi - c.phi) * R > c.r) continue; // longe demais em latitude: descarta rápido
      h -= craterDrop(R, theta, phi, c);
    }
  }
  return h;
}

// Altura da pista: fixa por fase, então é calculada uma vez.
const padCache = new WeakMap();
export function platformY(level) {
  let y = padCache.get(level);
  if (y === undefined) { y = rawHeight(level, level.platform.angle); padCache.set(level, y); }
  return y;
}

// Só a Lua tem a base; nos outros mundos não há área plana atrás da pista.
export const temBase = (level) => bodyOf(level).id === 'lua';

const rectDist = (a, b, halfA, halfB) => Math.hypot(Math.max(0, Math.abs(a) - halfA), Math.max(0, Math.abs(b) - halfB));

// Altura (m) acima do raio do corpo (raioDe(level)).
export function terrainHeightAt(level, theta, phi = 0) {
  const { angle, halfWidth } = level.platform;
  const py = platformY(level);
  const R = raioDe(level);
  const u = R * wrapAngle(theta - angle), v = R * phi;
  const zc = (BASE_ZONE.zMin + BASE_ZONE.zMax) / 2, zh = (BASE_ZONE.zMax - BASE_ZONE.zMin) / 2;
  const pista = rectDist(u, v, halfWidth, PAD_HALF_DEPTH);
  const dist = temBase(level) ? Math.min(pista, rectDist(u, v - zc, BASE_ZONE.halfWidth, zh)) : pista; // a base (área plana atrás da pista) só existe na Lua
  if (dist < 1e-6) return py;
  const raw = rawHeight(level, theta, phi);
  if (dist >= BLEND) return raw;
  const t = dist / BLEND;
  const s = t * t * (3 - 2 * t); // smoothstep
  return py + (raw - py) * s;
}

// Posições (m) de lo a hi, ordenadas, para a malha desenhada: passo `fine` até `plateau` de distância de c,
// depois cresce com a distância até `cap`. Perto da pista a malha é fina; longe dela, larga.
// far = { from, cap } (opcional): além de `from` m de c o passo vira `cap` (partes que quase ninguém vê ou que a física não lê).
export function meshAxis(c, lo, hi, fine, cap, plateau, far = null) {
  const out = [c];
  for (const dir of [1, -1]) {
    const limit = dir > 0 ? hi : lo;
    for (let p = c; ;) {
      const d = Math.abs(p - c);
      p += dir * (far && d >= far.from ? far.cap : d < plateau ? fine : Math.min(cap, fine + 0.1 * (d - plateau)));
      if (dir * p >= dir * limit) { out.push(limit); break; }
      out.push(p);
    }
  }
  return out.sort((x, y) => x - y);
}

// Sem chão (espaço profundo): −∞, então nada toca o "solo".
export const groundRadius = (level, theta) => (semChao(level) ? -Infinity : raioDe(level) + terrainHeightAt(level, theta, 0));
