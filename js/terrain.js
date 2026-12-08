import { raioDe, bodyOf, semChao } from './bodies.js';
import { alturaEuropa, colunasEuropa } from './europa.js';
import { alturaMarte } from './marte.js';
import { alturaFeicoes } from './relevo-longe.js';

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

export function mulberry32(seed) {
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

// Dentro de uma cratera em degraus só ficam as crateras pequenas: as grandes esconderiam a parede e o fundo.
const taparia = (level, angle, z, r) => r > 16 && level.terrain.craters.some((c) => c.degraus && Math.hypot(raioDe(level) * wrapAngle(angle - c.angle), z) < 1.5 * c.r);

// Crateras só visuais, espalhadas pela Lua (a física só lê o plano de jogo, φ = 0): nenhuma encosta nesse plano.
// Muitas pequenas e poucas grandes; as grandes ficam longe do plano. Determinístico pela semente da fase.
const scatterCache = new WeakMap();
export function scatterCraters(level, count = 500) {
  if (level.terrain.gelo || level.terrain.marte) return []; // Europa quase não tem crateras; as de Marte estão em marte.js
  const alcance = level.terrain.campo ? 1.5 : 1; // com borda, a cratera vai até 1,5 raio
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
    if (Math.abs(R * Math.sin(phi)) > r * alcance + 5 && !taparia(level, angle, R * phi, r)) list.push({ angle, phi, r, depth });
  }
  scatterCache.set(level, list);
  return list;
}

// Campo de crateras (terrain.campo, usado na Lua): uma faixa de ±150 m em torno do plano de voo, inclusive nele.
// Muitas pequenas e poucas grandes; determinístico pela semente da fase. Longe da pista e da base, para não deformá-las.
const fieldCache = new WeakMap();
export function fieldCraters(level, count = 700) {
  if (!level.terrain.campo) return [];
  let list = fieldCache.get(level);
  if (list) return list;
  const rnd = mulberry32(level.terrain.seed + 4000);
  const R = raioDe(level), { angle: pista, halfWidth } = level.platform;
  list = [];
  for (let i = 0; i < count; i++) {
    const angle = (rnd() * 2 - 1) * Math.PI, z = (rnd() * 2 - 1) * 150;
    const r = 8 + 52 * rnd() ** 3, depth = r * (0.075 + 0.08 * rnd());
    if (Math.hypot(R * wrapAngle(angle - pista), z) > 1.5 * r + halfWidth + 20 && !taparia(level, angle, z, r)) list.push({ angle, phi: z / R, r, depth });
  }
  fieldCache.set(level, list);
  return list;
}

// Crateras grandes ao fundo (z < 0), para a Lua vista de longe: a borda (até 1,5 raio) não chega à linha de voo.
// Uma por trecho da volta; ficam de fora as que alcançariam a pista, a base ou a cratera em degraus.
const bigCache = new WeakMap();
export function bigCraters(level, count = 25) {
  if (!level.terrain.campo) return [];
  let list = bigCache.get(level);
  if (list) return list;
  const rnd = mulberry32(level.terrain.seed + 6000);
  const R = raioDe(level), pista = level.platform.angle;
  list = [];
  for (let i = 0; i < count; i++) {
    const angle = wrapAngle(((i + 0.2 + 0.6 * rnd()) / count) * 2 * Math.PI);
    const r = 60 + 60 * rnd(), depth = r * (0.2 + 0.06 * rnd()), z = -(1.5 * r + 15 + 120 * rnd());
    const naPista = Math.hypot(R * wrapAngle(angle - pista), z) <= 1.5 * r + 90;
    const naGrande = level.terrain.craters.some((c) => c.degraus && Math.hypot(R * wrapAngle(angle - c.angle), z) <= 1.5 * (r + c.r));
    if (!naPista && !naGrande) list.push({ angle, phi: z / R, r, depth });
  }
  bigCache.set(level, list);
  return list;
}

// As crateras do campo separadas em fatias de ângulo: cada ponto só testa as da sua fatia (a malha tem ~180 mil pontos).
const FATIAS = 256;
const fatiaDe = (theta) => Math.floor(((wrapAngle(theta) + Math.PI) / (2 * Math.PI)) * FATIAS) % FATIAS;
const fatiasCache = new WeakMap();
function craterasPerto(level, theta) {
  let f = fatiasCache.get(level);
  if (!f) {
    f = Array.from({ length: FATIAS }, () => []);
    const R = raioDe(level), passo = (2 * Math.PI) / FATIAS;
    for (const c of fieldCraters(level)) {
      const meio = (1.6 * c.r) / R;
      const de = Math.floor((c.angle - meio + Math.PI) / passo), ate = Math.floor((c.angle + meio + Math.PI) / passo);
      for (let i = de; i <= ate; i++) f[((i % FATIAS) + FATIAS) % FATIAS].push(c);
    }
    fatiasCache.set(level, f);
  }
  return f[fatiaDe(theta)];
}

export const FUNDO = 0.55;
// Cratera grande (c.degraus): fundo plano até 0,55 raio, parede em patamares e borda levantada que some a 1,5 raio.
const craterEmDegraus = (d, { depth, degraus }) => {
  if (d <= FUNDO) return depth;
  const borda = 0.2 * depth;
  if (d >= 1) return d >= 1.5 ? 0 : -borda * ((1.5 - d) / 0.5) ** 2;
  const t = ((d - FUNDO) / (1 - FUNDO)) * degraus, k = Math.floor(t), f = t - k;
  return depth - (depth + borda) * ((k + f * f * (3 - 2 * f)) / degraus);
};

// Quanto a cratera rebaixa o ponto (negativo = levanta). borda: fundo em tigela com a beirada alta, até 1,5 raio.
const craterDrop = (R, theta, phi, c, borda) => {
  const cp = c.phi ?? 0;
  const cosd = Math.min(1, Math.sin(phi) * Math.sin(cp) + Math.cos(phi) * Math.cos(cp) * Math.cos(theta - c.angle));
  const d = (R * Math.acos(cosd)) / c.r;
  if (c.degraus) return craterEmDegraus(d, c);
  const tigela = d < 1 ? c.depth * (1 - d * d) ** 2 : 0;
  if (!borda || d >= 1.5) return tigela;
  return tigela - 0.25 * c.depth * (d < 1 ? d ** 4 : ((1.5 - d) / 0.5) ** 2);
};

// Terreno sem a área plana: o do mundo + as feições grandes do horizonte (js/relevo-longe.js, só longe da rota).
function rawHeight(level, theta, phi = 0) {
  return alturaBase(level, theta, phi) + alturaFeicoes(level, theta, phi);
}

// Ondulações + crateras da fase + (fora do plano) crateras visuais.
function alturaBase(level, theta, phi) {
  if (level.terrain.gelo) return alturaEuropa(level, theta, phi);
  if (level.terrain.marte) return alturaMarte(level, theta, phi);
  const { seed, amp, craters, campo, pico, entulho: solto } = level.terrain;
  const [p1, p2] = phases(seed);
  // As cristas das ondas serpenteiam em z (os termos em sin(z) valem 0 no plano de jogo, φ = 0): sem listras retas vistas de cima.
  const R = raioDe(level), K = ondas(R);
  const z = R * phi;
  const e = R / 2000; // as ondas fora do plano de voo acompanham o tamanho do corpo (Lua = 1)
  let h = amp * (0.65 * Math.sin(K[0] * theta + 62 * e * phi + 2.5 * Math.sin(z / 30) + p1) + 0.35 * Math.sin(K[1] * theta - 94 * e * phi + 2 * Math.sin(z / 21) + p2));
  for (const c of craters) h -= craterDrop(R, theta, phi, c, campo || c.borda);
  if (solto) h += entulho(R, theta, phi);
  if (pico) { // pico central de cratera, fora da linha de voo
    const d = Math.hypot(R * wrapAngle(theta - pico.angle), z - pico.z) / pico.r;
    if (d < 1) h += pico.altura * (1 - d * d) ** 2;
  }
  const alcance = campo ? 1.5 : 1;
  if (campo && Math.abs(z) < 250) { // fora da faixa do campo (±150 m + a maior borda) não há o que somar
    for (const c of craterasPerto(level, theta)) {
      if (Math.abs(phi - c.phi) * R > 1.5 * c.r) continue;
      h -= craterDrop(R, theta, phi, c, true);
    }
  }
  if (phi < 0) {
    for (const c of bigCraters(level)) {
      if (Math.abs(phi - c.phi) * R > 1.5 * c.r) continue;
      h -= craterDrop(R, theta, phi, c, true);
    }
  }
  if (phi !== 0) {
    for (const c of scatterCraters(level)) {
      if (Math.abs(phi - c.phi) * R > alcance * c.r) continue; // longe demais em latitude: descarta rápido
      h -= craterDrop(R, theta, phi, c, campo);
    }
  }
  return h;
}

// Entulho de Bennu (terrain.entulho): ruído em 3D sobre a esfera (fecha sozinho, sem emenda), em três tamanhos de monte.
const sorte = (i, j, k) => {
  let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const mistura = (a, b, t) => a + (b - a) * t;
function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  const face = (dk) => mistura(mistura(sorte(i, j, k + dk), sorte(i + 1, j, k + dk), u), mistura(sorte(i, j + 1, k + dk), sorte(i + 1, j + 1, k + dk), u), v);
  return mistura(face(0), face(1), w);
}
const MONTES = [[24, 3.2], [11, 1.8], [6, 0.8]]; // [tamanho, altura] em metros
function entulho(R, theta, phi) {
  const x = R * Math.sin(theta) * Math.cos(phi), y = R * Math.cos(theta) * Math.cos(phi), z = R * Math.sin(phi);
  return MONTES.reduce((h, [l, a]) => h + a * (ruido(x / l, y / l, z / l) - 0.5), 0);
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

// Até onde a malha usa o passo fino: 45 m da pista, ou até a borda de uma cratera em degraus (parede íngreme).
export const plateauMalha = (level) => Math.max(45, ...level.terrain.craters.filter((c) => c.degraus).map((c) => 1.25 * c.r));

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

// Colunas da malha (m ao longo da superfície, a partir da pista). cap = passo máximo longe dela (qualidade).
export function colunasMalha(level, cap, half = Math.PI * raioDe(level)) {
  if (level.terrain.marte) return colunasMarte(half, cap);
  if (level.terrain.entulho) { // Bennu é pequena: colunas iguais e curtas na volta toda, para o entulho aparecer
    const n = Math.ceil((2 * half) / (cap > 12 ? 3.5 : 2.5));
    return Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * 2 * half);
  }
  if (!level.terrain.gelo) return meshAxis(0, -half, half, 1.5, cap, plateauMalha(level));
  const n = colunasEuropa(raioDe(level)); // Europa: colunas iguais em toda qualidade, as mesmas da física
  return Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * 2 * half);
}

// Linhas da malha (m para os lados, z): finas perto do voo, com uma linha em z = 0. Em Europa as colunas são fixas,
// então a qualidade baixa (sem sombras) economiza aqui, com linhas mais espaçadas.
export function linhasMalha(level, tier) {
  const half = (Math.PI * raioDe(level)) / 2;
  if (level.terrain.marte) return faixas(half, tier, tier.shadows
    ? [[70, 2.5], [480, 9], [900, 24]] : [[60, 5], [480, 16], [900, 36]], tier.shadows ? [[70, 3], [220, 12], [600, 28]] : [[60, 5], [220, 20], [600, 44]]);
  if (level.terrain.entulho) return meshAxis(-30, -half, half, 2.5, tier.shadows ? 8 : 14, 60);
  if (!level.terrain.gelo) return meshAxis(-30, -half, half, 2.5, tier.moonCap.lat, 60, { from: 700, cap: tier.moonCap.latFar });
  // Europa: finas no voo (±70 m) e quase tanto ao fundo, até os blocos grandes acabarem (−520 m); depois abrem.
  const [fino, fundo] = tier.shadows ? [2.5, 6] : [5, 14];
  const zs = [0];
  for (const dir of [-1, 1]) {
    const fimFino = 70, fimFundo = dir < 0 ? 520 : 70;
    for (let d = 0, passo = fino; d < half;) {
      if (d >= fimFundo) passo = Math.min(d < 700 ? tier.moonCap.lat : tier.moonCap.latFar, passo * 1.15);
      else if (d >= fimFino) passo = fundo;
      d = Math.min(half, d + passo);
      zs.push(dir * d);
    }
  }
  return zs.sort((a, b) => a - b);
}

// Marte: finas na pista, 4 m no resto do Monte Olimpo (penhasco e caldeira) e, na volta toda, 1,1 vez o passo da
// qualidade (é o triplo da volta da Lua).
function colunasMarte(half, cap) {
  const perto = meshAxis(0, -460, 460, 1.5, 3.5, 40);
  const n = Math.ceil((half - 460) / (1.1 * cap)), passo = (half - 460) / n;
  const fora = Array.from({ length: n }, (_, i) => 460 + (i + 1) * passo);
  return [...fora.map((u) => -u).reverse(), ...perto, ...fora];
}

// Linhas por faixas [até |z|, passo], ao fundo e do lado da câmera; depois abrem até o limite da qualidade.
function faixas(metade, tier, fundo, frente) {
  const half = Math.min(metade, 5000); // a mais de 5 km para os lados nada aparece (o horizonte em órbita fica a 4 km)
  const zs = [0];
  for (const [dir, lista] of [[-1, fundo], [1, frente]]) {
    for (let d = 0, passo = lista[0][1]; d < half;) {
      const f = lista.find(([ate]) => d < ate);
      passo = f ? f[1] : Math.min(d < 1800 ? tier.moonCap.lat : tier.moonCap.latFar, passo * 1.5);
      d = Math.min(half, d + passo);
      zs.push(dir * d);
    }
  }
  return zs.sort((a, b) => a - b);
}

// Sem chão (espaço profundo): −∞, então nada toca o "solo".
export const groundRadius = (level, theta) => (semChao(level) ? -Infinity : raioDe(level) + terrainHeightAt(level, theta, 0));
