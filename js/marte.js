// Relevo de Marte, puro e determinístico: ondulações, crateras com borda, dunas, mesas de topo plano, canais
// sinuosos e o Monte Olimpo. A física e o desenho usam as mesmas funções.
// Coordenadas: θ ao longo do plano de voo, z = R·φ para os lados (z < 0 = ao fundo, longe da câmera).
import { wrapAngle, mulberry32 } from './terrain.js';
import { raioDe } from './bodies.js';

const FATIAS = 512;
const suave = (t) => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };

// Cada ponto só testa as peças da sua fatia de ângulo (a malha tem centenas de milhares de pontos).
function fatiar(R, lista, alcance) {
  const f = Array.from({ length: FATIAS }, () => []), passo = (2 * Math.PI) / FATIAS;
  for (const p of lista) {
    const meio = alcance(p) / R;
    const de = Math.floor((p.angle - meio + Math.PI) / passo), ate = Math.floor((p.angle + meio + Math.PI) / passo);
    for (let i = de; i <= ate; i++) f[((i % FATIAS) + FATIAS) % FATIAS].push(p);
  }
  return (theta) => f[Math.min(FATIAS - 1, Math.floor(((wrapAngle(theta) + Math.PI) / (2 * Math.PI)) * FATIAS))];
}

const cache = new WeakMap();
export function pecasMarte(level) {
  let p = cache.get(level);
  if (p) return p;
  const R = raioDe(level), rnd = mulberry32(level.terrain.seed + 3000), entre = (a, b) => a + (b - a) * rnd();
  const pista = level.platform;
  const angulo = (i, n) => wrapAngle(((i + rnd()) / n) * 2 * Math.PI); // um por trecho da volta: nada fica vazio
  const longeDaPista = (angle, z, r) => Math.hypot(R * wrapAngle(angle - pista.angle), z) > r + 120;

  const crateras = [];
  const faixa = (n, z0, z1, r0, r1, fundo) => {
    for (let i = 0; i < n; i++) {
      const r = r0 + (r1 - r0) * rnd() ** 2.5, c = { angle: angulo(i, n), z: entre(z0, z1), r, depth: r * fundo * entre(0.7, 1.3) };
      const fora = Math.max(Math.abs(z0), Math.abs(z1)) > 140; // as de fora não podem alcançar a linha de voo
      if (longeDaPista(c.angle, c.z, 1.5 * r) && (!fora || Math.abs(c.z) > 1.5 * r + 10)) crateras.push(c);
    }
  };
  faixa(320, -140, 140, 6, 30, 0.09); // linha de voo: rasas
  faixa(800, -1100, -140, 10, 60, 0.13); // ao fundo
  faixa(300, 140, 700, 8, 36, 0.11); // lado da câmera
  faixa(150, -3200, -1100, 40, 140, 0.11); // vistas da órbita
  faixa(100, 700, 3200, 30, 110, 0.11);

  const mesas = [];
  const mesa = (n, z0, z1, r0, r1, h0, h1, livre) => {
    for (let i = 0; i < n; i++) {
      const r = entre(r0, r1), z = entre(z0, z1), m = { angle: angulo(i, n), z, r, h: entre(h0, h1), rampa: livre ? entre(7, 13) : entre(16, 24), f1: entre(0, 6.3), f2: entre(0, 6.3) };
      m.rampa = Math.min(m.rampa, 0.6 * r); // a rampa cabe dentro do raio: o topo é plano, sem bico no centro
      if (longeDaPista(m.angle, z, r + livre) && (livre === 0 || Math.abs(z) - 1.4 * r > 60)) mesas.push(m);
    }
  };
  mesa(110, -1000, -190, 25, 80, 10, 30, 20); // ao fundo: no horizonte
  mesa(36, -110, 20, 30, 45, 2.5, 4.5, 0); // na linha de voo: baixas e de encosta mansa
  mesa(30, 260, 800, 20, 50, 6, 14, 20);

  const dunas = [];
  const campo = (n, z0, z1, a0, a1) => {
    for (let i = 0; i < n; i++) {
      dunas.push({ angle: angulo(i, n), z: entre(z0, z1), rx: entre(90, 260), rz: entre(50, 130), alt: entre(a0, a1), onda: entre(30, 48), rumo: entre(-0.5, 0.5), fase: entre(0, 6.3) });
    }
  };
  campo(40, -90, 60, 0.6, 1.2);
  campo(60, -800, -280, 2, 4.5);
  campo(24, 280, 600, 1.5, 3);

  const canais = Array.from({ length: 7 }, (_, i) => ({
    angle: angulo(i, 7), z: entre(-850, -300), comp: entre(700, 1800), larg: entre(22, 50), fundo: entre(7, 14), vai: entre(40, 110), passo: entre(110, 220), fase: entre(0, 6.3),
  }));

  p = { crateras, mesas, dunas, canais };
  p.perto = {
    crateras: fatiar(R, crateras, (c) => 1.5 * c.r),
    mesas: fatiar(R, mesas, (m) => 1.5 * m.r),
    dunas: fatiar(R, dunas, (d) => 1.2 * Math.max(d.rx, d.rz)),
    canais: fatiar(R, canais, (c) => c.comp / 2),
  };
  Object.defineProperty(p, 'perto', { enumerable: false });
  cache.set(level, p);
  return p;
}

// Crateras do vulcão: [x, y (m do centro), raio, fundo]. Seis colapsos sobrepostos, como no Monte Olimpo.
const CALDEIRA = [[0, 0, 40, 11], [30, 14, 24, 8], [-34, 8, 20, 6], [-12, -30, 22, 7], [26, -24, 15, 5], [-26, 34, 14, 4]];

// Distância ao centro do vulcão, com o contorno irregular: [d, dx, dy].
function noVulcao(level, theta, z) {
  const v = level.terrain.vulcao, x = raioDe(level) * wrapAngle(theta - v.angle), y = z - v.z, a = Math.atan2(y, x);
  return [Math.hypot(x, y) / (1 + 0.035 * Math.sin(5 * a + 1) + 0.02 * Math.sin(11 * a)), x, y];
}

function alturaVulcao(v, d, x, y) {
  const borda = suave((v.raio + 6 - d) / 12); // penhasco: 12 m de rampa
  if (borda === 0) return 0;
  const encosta = Math.min(1, Math.max(0, (v.raio - d) / (v.raio - 100)));
  let h = borda * (v.penhasco + (v.altura - v.penhasco) * encosta);
  h += borda * 1.2 * Math.sin(d / 17 + 3 * Math.atan2(y, x)) * suave((d - 130) / 60); // derrames de lava na encosta
  let cava = 0;
  for (const [cx, cy, r, fundo] of CALDEIRA) cava = Math.max(cava, fundo * suave((r - Math.hypot(x - cx, y - cy)) / 7));
  return h - cava;
}

function planicie(level, p, theta, z) {
  const R = raioDe(level), { amp } = level.terrain;
  const K = Math.round(R / 22), L = Math.round(R / 9); // ondas inteiras na volta: sem emenda
  let h = amp * (0.6 * Math.sin(K * theta + 1.7 * Math.sin(z / 95) + 1) + 0.4 * Math.sin(L * theta + z / 41 + 2 * Math.sin(z / 63)));
  for (const c of p.perto.crateras(theta)) {
    if (Math.abs(z - c.z) > 1.5 * c.r) continue;
    const d = Math.hypot(R * wrapAngle(theta - c.angle), z - c.z) / c.r;
    if (d >= 1.5) continue;
    h -= (d < 1 ? c.depth * (1 - d * d) ** 2 : 0) - 0.25 * c.depth * (d < 1 ? d ** 4 : ((1.5 - d) / 0.5) ** 2);
  }
  for (const m of p.perto.mesas(theta)) {
    if (Math.abs(z - m.z) > 1.5 * m.r) continue;
    const x = R * wrapAngle(theta - m.angle), y = z - m.z, a = Math.atan2(y, x);
    const r = m.r * (1 + 0.22 * Math.sin(3 * a + m.f1) + 0.12 * Math.sin(7 * a + m.f2));
    const dentro = r - Math.hypot(x, y);
    if (dentro > -m.rampa) h += m.h * (0.25 * suave((dentro + m.rampa) / m.rampa) + 0.75 * suave(dentro / m.rampa)); // pé de entulho e paredão
  }
  h += duna(R, p, theta, z)[0];
  for (const c of p.perto.canais(theta)) {
    const x = R * wrapAngle(theta - c.angle);
    if (Math.abs(x) >= c.comp / 2) continue;
    const d = Math.abs(z - c.z - c.vai * Math.sin(x / c.passo + c.fase) - 0.3 * c.vai * Math.sin(x / (0.37 * c.passo))) / c.larg;
    if (d < 1) h -= c.fundo * suave((1 - d) / 0.45) * suave((c.comp / 2 - Math.abs(x)) / 150);
  }
  return h;
}

// [altura da duna, quanto o ponto é areia 0..1]
function duna(R, p, theta, z) {
  let h = 0, areia = 0;
  for (const d of p.perto.dunas(theta)) {
    const x = R * wrapAngle(theta - d.angle), y = z - d.z;
    const e = 1 - Math.hypot(x / d.rx, y / d.rz);
    if (e <= 0) continue;
    const env = suave(e / 0.45);
    const t = (x * Math.cos(d.rumo) + y * Math.sin(d.rumo)) / d.onda + 0.35 * Math.sin(y / 23 + d.fase), f = t - Math.floor(t);
    h += d.alt * env * (f < 0.68 ? suave(f / 0.68) : 1 - suave((f - 0.68) / 0.32)); // lado do vento suave, face íngreme
    areia = Math.max(areia, env);
  }
  return [h, areia];
}

export function alturaMarte(level, theta, phi = 0) {
  const p = pecasMarte(level), z = raioDe(level) * phi, v = level.terrain.vulcao;
  if (!v) return planicie(level, p, theta, z);
  const [d, x, y] = noVulcao(level, theta, z);
  const fora = suave((d - v.raio) / 90); // sob o vulcão a planície some
  return (fora > 0 ? fora * planicie(level, p, theta, z) : 0) + alturaVulcao(v, d, x, y);
}

const doVulcao = (level, theta, z) => (level.terrain.vulcao ? noVulcao(level, theta, z) : [Infinity, 0, 0]);

// Pintura: areia das dunas (0..1)
export function areiaEm(level, theta, phi) {
  const z = raioDe(level) * phi;
  return doVulcao(level, theta, z)[0] < (level.terrain.vulcao?.raio ?? 0) + 40 ? 0 : duna(raioDe(level), pecasMarte(level), theta, z)[1];
}

// Pintura: lava escura (fundo das caldeiras e derrames que descem do cume), 0..1
export function lavaEm(level, theta, phi) {
  const [d, x, y] = doVulcao(level, theta, raioDe(level) * phi), v = level.terrain.vulcao;
  if (!v || d >= v.raio) return 0;
  let m = 0;
  for (const [cx, cy, r] of CALDEIRA) m = Math.max(m, suave((r - 3 - Math.hypot(x - cx, y - cy)) / 5));
  const a = Math.atan2(y, x), raios = Math.sin(9 * a + Math.sin(d / 31)) * Math.sin(4 * a - d / 57 + 2);
  // o vulcão inteiro é um pouco mais escuro que a planície: de longe, o contorno aparece
  return Math.max(m, 0.3 * suave((v.raio - d) / 8), 0.6 * suave((raios - 0.25) / 0.5) * suave((d - 60) / 40));
}

// Aviso antes do Monte Olimpo (a câmera de lado não mostra o vulcão a tempo): vt = velocidade horizontal (+ = θ cresce),
// altura = m do módulo acima do raio do planeta. Devolve a distância (m, de 10 em 10) até o penhasco na linha de voo.
export function avisoOlimpo(level, theta, vt, altura) {
  const v = level.terrain.vulcao;
  if (!v) return null;
  const u = raioDe(level) * wrapAngle(theta - v.angle), d = Math.abs(u) - Math.sqrt(v.raio ** 2 - v.z ** 2);
  if (d <= 0 || u * vt >= 0 || Math.abs(vt) < 1 || altura > 300) return null;
  return d <= Math.min(2000, Math.max(600, 15 * Math.abs(vt))) ? Math.round(d / 10) * 10 : null;
}
