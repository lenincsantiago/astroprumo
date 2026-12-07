// Relevo de Europa (Conamara Chaos), puro e determinístico: matriz de gelo quebrado, placas (blocos com paredão)
// e cristas duplas (duas elevações paralelas com um vale). A física e o desenho usam as mesmas funções.
// Coordenadas: θ ao longo do plano de voo, z = R·φ para os lados. Escala reduzida: o corpo tem só 2 km de raio.
import { wrapAngle, mulberry32 } from './terrain.js';
import { raioDe } from './bodies.js';

const RAMPA = 2.5; // m: largura do paredão
const FAIXA = 25; // m: até onde vai o marrom, a partir do eixo
const FATIAS = 256;
const PASSO = 4; // m: colunas da malha desenhada; a altura é reta entre elas, então o que se vê é o que se toca

const suave = (t) => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s); };

// Posição do ponto no referencial girado da peça: [ao longo, atravessado], em m.
function local(R, f, theta, phi) {
  const x = R * wrapAngle(theta - f.angle), y = R * phi - f.z, c = Math.cos(f.rot), s = Math.sin(f.rot);
  return [x * c + y * s, y * c - x * s];
}

// Cada ponto só testa as peças da sua fatia de ângulo (a malha tem ~200 mil pontos).
function fatiar(R, lista, alcance) {
  const f = Array.from({ length: FATIAS }, () => []), passo = (2 * Math.PI) / FATIAS;
  for (const p of lista) {
    const meio = alcance(p) / R;
    const de = Math.floor((p.angle - meio + Math.PI) / passo), ate = Math.floor((p.angle + meio + Math.PI) / passo);
    for (let i = de; i <= ate; i++) f[((i % FATIAS) + FATIAS) % FATIAS].push(p);
  }
  return (theta) => f[Math.min(FATIAS - 1, Math.floor(((wrapAngle(theta) + Math.PI) / (2 * Math.PI)) * FATIAS))];
}

// Bloco: polígono irregular (vértices numa elipse, por isso sempre convexo), guardado como as retas dos lados.
function poligono(rnd, r) {
  const n = 5 + Math.floor(rnd() * 4), giro = rnd() * 2 * Math.PI, achata = 0.6 + 0.4 * rnd();
  const v = Array.from({ length: n }, (_, k) => {
    const t = ((k + 0.5 * (rnd() - 0.5)) / n) * 2 * Math.PI, x = r * Math.cos(t), y = r * achata * Math.sin(t);
    return [x * Math.cos(giro) - y * Math.sin(giro), x * Math.sin(giro) + y * Math.cos(giro)];
  });
  return v.map(([x, y], k) => {
    const [x2, y2] = v[(k + 1) % n], c = Math.hypot(x2 - x, y2 - y), nx = (y2 - y) / c, ny = (x - x2) / c;
    return [nx, ny, nx * x + ny * y];
  });
}

// n ângulos em volta do corpo, com intervalos bem desiguais.
function sortearVolta(rnd, n) {
  const passos = Array.from({ length: n }, () => 0.25 + 1.75 * rnd()), total = passos.reduce((a, b) => a + b);
  let soma = rnd() * total;
  return passos.map((p) => wrapAngle(((soma += p) / total) * 2 * Math.PI));
}

// Blocos em zonas de caos: grandes ao fundo (vistos no horizonte), pequenos na linha de voo, raros perto da câmera.
function criarPlacas(level, rnd) {
  const R = raioDe(level), pista = level.platform, lista = [];
  const entre = (a, b) => a + (b - a) * rnd();
  const tentar = (zona, angle, z, r, h, rampa) => {
    const p = { zona, angle: wrapAngle(angle), z, r, h, rampa };
    if (Math.hypot(R * wrapAngle(p.angle - pista.angle), z) - r < 80 + pista.halfWidth) return;
    if (lista.some((q) => Math.hypot(R * wrapAngle(p.angle - q.angle), z - q.z) < r + q.r + 3)) return;
    const minimo = { fundo: 6, voo: 3, frente: 2 }[zona];
    Object.assign(p, { lados: poligono(rnd, r), incl: rnd() * Math.min(0.3 * h, h - minimo), rumo: rnd() * 2 * Math.PI });
    lista.push(p);
  };
  for (const angle of sortearVolta(rnd, 25)) { // fundo
    const z = entre(-360, -190), n = 3 + Math.floor(rnd() * 5);
    tentar('fundo', angle, z, entre(45, 65), entre(11, 17), entre(7, 10));
    for (let i = 1; i < n * 2; i++) tentar('fundo', angle + entre(-160, 160) / R, Math.min(-120, Math.max(-450, z + entre(-110, 110))), entre(20, 36), entre(6, 13), entre(5, 8));
  }
  const volta = 2 * Math.PI * R;
  for (let s = rnd() * 300; s < volta - 200;) { // linha de voo: zona, trecho liso, zona...
    const n = 4 + Math.floor(rnd() * 7), comp = entre(80, 160), meio = (s + comp / 2) / R;
    const antes = lista.length;
    tentar('voo', meio, entre(-6, 6), entre(11, 15), entre(6, 9), RAMPA);
    for (let i = 0; i < 60 && lista.length - antes < n; i++) tentar('voo', meio + entre(-comp / 2, comp / 2) / R, entre(-35, 25), entre(4, 9), entre(3, 7), RAMPA);
    s += comp + entre(220, 600);
  }
  for (const angle of sortearVolta(rnd, 34)) tentar('frente', angle, entre(32, 58), entre(3, 8), entre(2, 4), RAMPA);
  return lista;
}

// Cristas duplas curvas: curva = quanto as pontas se afastam da reta (m). Como em Europa, cruzam-se por toda parte.
function criarCristas(level, rnd) {
  const R = raioDe(level), pista = level.platform, lista = [];
  const entre = (a, b) => a + (b - a) * rnd();
  const nova = (angle, z, rot) => {
    const c = { angle, z, rot, comp: entre(120, 600), curva: entre(-60, 60), vao: entre(3, 7), h: entre(2, 4) };
    const cos = Math.cos(rot), sen = Math.sin(rot);
    for (let x = -c.comp / 2; x <= c.comp / 2; x += 3) {
      const y = c.curva * (2 * x / c.comp) ** 2;
      if (Math.hypot(R * wrapAngle(angle - pista.angle) + x * cos - y * sen, z + x * sen + y * cos) < 85 + c.vao) return; // longe do vale da pista
    }
    lista.push(c);
  };
  sortearVolta(rnd, 34).forEach((angle, i) => {
    const z = entre(-380, 100), rot = entre(0.3, 2.8);
    nova(angle, z, rot);
    if (i % 2 === 0) nova(angle + entre(-30, 30) / R, z + entre(-20, 20), rot + entre(0.7, 1.4));
  });
  return lista;
}

// Faixas largas avermelhadas (só cor): longas, quase deitadas no sentido do voo, com listras paralelas por dentro.
function criarFaixas(level, rnd) {
  const entre = (a, b) => a + (b - a) * rnd();
  return sortearVolta(rnd, 14).map((angle) => ({
    angle, z: entre(-420, 60), rot: entre(-0.6, 0.6) + (rnd() < 0.3 ? 1.4 : 0), comp: entre(350, 900), curva: entre(-90, 90), meia: entre(14, 40),
  }));
}

const cache = new WeakMap();
function pecas(level) {
  let r = cache.get(level);
  if (r) return r;
  const rnd = mulberry32(level.terrain.seed + 2000), R = raioDe(level);
  const placas = criarPlacas(level, rnd), cristas = criarCristas(level, rnd);
  const vale = criarVale(level, mulberry32(level.terrain.seed + 7000));
  const faixas = criarFaixas(level, mulberry32(level.terrain.seed + 3000));
  r = {
    placas, cristas, vale,
    faixasEm: fatiar(R, faixas, (f) => f.comp / 2 + Math.abs(f.curva) + f.meia),
    placasEm: fatiar(R, placas, (p) => p.r + 2 * p.rampa),
    paredesEm: fatiar(R, [...placas, ...vale], (p) => p.r + 2 * p.rampa),
    cristasEm: fatiar(R, cristas, (c) => c.comp / 2 + Math.abs(c.curva) + FAIXA),
  };
  cache.set(level, r);
  return r;
}

export const placas = (level) => pecas(level).placas;
export const macicos = (level) => pecas(level).vale;
export const cristas = (level) => pecas(level).cristas;

// Distância (m) do ponto à borda do bloco: negativa por dentro; null se está longe.
function bordaPlaca(R, p, theta, phi) {
  const x = R * wrapAngle(theta - p.angle), y = R * phi - p.z, alcance = p.r + 2 * p.rampa;
  if (Math.abs(x) > alcance || Math.abs(y) > alcance) return null;
  let d = -Infinity;
  for (const [nx, ny, c] of p.lados) d = Math.max(d, nx * x + ny * y - c);
  return [d, x * Math.cos(p.rumo) + y * Math.sin(p.rumo)]; // rumo: para onde o topo se inclina
}

// Ponto no referencial da crista: [ao longo, atravessado em relação à curva].
function naCrista(R, c, theta, phi) {
  const [x, y] = local(R, c, theta, phi);
  return [x, y - c.curva * (2 * x / c.comp) ** 2];
}

const pontas = (c, x) => suave((c.comp / 2 - Math.abs(x)) / 30); // a crista some aos poucos nas pontas

const VALE_MEIA = 30; // m: meia-largura do chão do vale
const FENDA = -24; // m em z: a fenda avermelhada corre atrás da pista

// Maciços do vale, um a um: [u (m da pista), z, raio, altura, rampa]. Vindo da órbita (u < 0) o lado é mais baixo e em
// degraus; o outro é alto e íngreme. No fim, o entulho de gelo no pé deles.
const MACICOS = [
  [50, 0, 15, 28, 6], [59, -24, 17, 24, 6], [48, -50, 13, 20, 6], [54, -80, 18, 22, 8],
  [-42, 2, 9, 8, 5], [-55, -2, 12, 19, 6], [-68, -18, 11, 12, 6], [-47, -36, 14, 16, 6], [-60, -64, 17, 15, 8],
  [29, -13, 2.5, 2.8, 1.5], [31, 7, 2.2, 2, 1.5], [28, -33, 3, 3.2, 1.5], [-29, -16, 2.8, 3, 1.5], [-28, 9, 2, 1.8, 1.5], [-30, -50, 3, 2.8, 1.5],
];

function criarVale(level, rnd) {
  if (!level.terrain.vale) return [];
  const R = raioDe(level);
  return MACICOS.map(([u, z, r, h, rampa]) => ({
    angle: wrapAngle(level.platform.angle + u / R), z, r, h, rampa, lados: poligono(rnd, r), incl: 0.12 * h * rnd(), rumo: rnd() * 2 * Math.PI,
  }));
}

// Colunas de gelo partido: o plano é dividido em células tortas de ~9 m, cada uma com a sua altura (0..1 de queda).
function degrau(u, z) {
  const i = Math.floor((u + 3 * Math.sin(z / 7)) / 8), j = Math.floor((z + 0.35 * u) / 10);
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Altura dos maciços no ponto: topo em degraus, paredes quase verticais; do lado da câmera (z > 14) somem, para não tapar o módulo.
function alturaVale(level, theta, phi, u) {
  const R = raioDe(level), z = R * phi, camera = suave((14 - z) / 8);
  if (!camera || Math.abs(u) > 100) return 0;
  const dente = 1 - 0.3 * degrau(u, z);
  let alto = 0;
  for (const q of pecas(level).vale) {
    const borda = bordaPlaca(R, q, theta, phi);
    const rampa = 0.6 * q.rampa; // mais íngreme que os blocos soltos
    if (!borda || borda[0] >= rampa) continue;
    const topo = q.h - q.incl * Math.min(1, Math.max(0, 0.5 + borda[1] / (2 * q.r)));
    alto = Math.max(alto, topo * suave(1 - borda[0] / rampa));
  }
  return alto * dente * camera;
}

export const fendaZ = (u) => FENDA - 2 * Math.sin(u / 7); // linha do meio da fenda (z, m), a u metros da pista
// Distância (m) até o meio da fenda, ou Infinity fora do vale.
const naFenda = (u, z) => (Math.abs(u) < VALE_MEIA ? Math.abs(z - fendaZ(u)) : Infinity);

const doVale = (level, theta) => raioDe(level) * wrapAngle(theta - level.platform.angle);

export const colunasEuropa = (R) => 2 * Math.round((Math.PI * R) / PASSO); // par: as pontas ±π caem em colunas

export function alturaEuropa(level, theta, phi = 0) {
  const n = colunasEuropa(raioDe(level)), passo = (2 * Math.PI) / n, { angle } = level.platform;
  const k = wrapAngle(theta - angle) / passo, i = Math.floor(k), t = k - i;
  const a = relevo(level, angle + i * passo, phi);
  return t < 1e-9 ? a : a + (relevo(level, angle + (i + 1) * passo, phi) - a) * t;
}

function relevo(level, theta, phi) {
  const R = raioDe(level), { amp } = level.terrain, z = R * phi, e = R / 2000, p = pecas(level);
  // Matriz: ondas inteiras ao redor do corpo (sem emenda); o valor absoluto dá as quinas do gelo quebrado.
  let h = amp * (0.5 * Math.sin(90 * e * theta + 2.5 * Math.sin(z / 30)) + 0.6 * Math.abs(Math.sin(173 * e * theta + z / 11)) - 0.35
    + 0.2 * Math.sin(410 * e * theta - z / 6 + 3 * Math.sin(z / 17)));
  let alto = 0;
  for (const c of p.cristasEm(theta)) {
    const [x, y] = naCrista(R, c, theta, phi), t = (Math.abs(y) - c.vao) / c.vao;
    if (Math.abs(t) < 1) alto = Math.max(alto, c.h * (1 - t * t) ** 2 * pontas(c, x));
  }
  for (const q of p.placasEm(theta)) {
    const borda = bordaPlaca(R, q, theta, phi);
    if (!borda || borda[0] >= q.rampa) continue;
    const topo = q.h - q.incl * Math.min(1, Math.max(0, 0.5 + borda[1] / (2 * q.r)));
    alto = Math.max(alto, topo * suave(1 - borda[0] / q.rampa));
  }
  if (level.terrain.vale) {
    const u = doVale(level, theta);
    h *= 1 - 0.6 * suave((80 - Math.abs(u)) / 20) * suave((70 - Math.abs(z)) / 20); // chão do vale mais calmo
    alto = Math.max(alto, alturaVale(level, theta, phi, u));
    h -= 2 * suave((4 - naFenda(u, z)) / 3);
  }
  return h * (1 - 0.75 * suave((Math.abs(z) - 250) / 200) * (alto ? 0 : 1)) + alto; // longe do voo, ondas baixas: na malha grossa viravam listras
}

// 0..1: quanto o ponto é tingido de marrom (1 no vale e nas encostas da crista dupla).
export function faixaEm(level, theta, phi) {
  const R = raioDe(level);
  let v = level.terrain.vale ? suave((7 - naFenda(doVale(level, theta), R * phi)) / 4) : 0;
  for (const f of pecas(level).faixasEm(theta)) {
    const [x, y] = naCrista(R, f, theta, phi);
    const listra = 0.55 + 0.25 * Math.cos(y / 2.6) * Math.cos(y / 7.3);
    v = Math.max(v, listra * suave((f.meia - Math.abs(y)) / 8) * pontas(f, x));
  }
  for (const c of pecas(level).cristasEm(theta)) {
    const [x, y] = naCrista(R, c, theta, phi);
    v = Math.max(v, suave((FAIXA - Math.abs(y)) / (FAIXA - c.vao)) * pontas(c, x));
  }
  return v;
}

// 0..1: o ponto está num paredão de bloco (some aos poucos 3 m para dentro e para fora).
export function paredeEm(level, theta, phi) {
  const R = raioDe(level);
  let v = 0;
  for (const p of pecas(level).paredesEm(theta)) {
    const borda = bordaPlaca(R, p, theta, phi);
    if (borda) v = Math.max(v, suave(1 - Math.max(-borda[0], borda[0] - p.rampa) / 3));
  }
  return v;
}
