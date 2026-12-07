// Relevo de horizonte: feições grandes e baixas bem longe da rota, para a silhueta do mundo aparecer quando se sobe.
// A câmera fica do lado z > 0 e olha para z < 0, então o horizonte está no lado negativo: as feições ficam todas lá.
// Puro e determinístico (semente da fase). Somado ao terreno em js/terrain.js; a física não o lê (a rota é z = 0).
// Tamanho: raio de 900 a 1300 m, para a malha (passo de até 300 m em alta e 600 m em baixa, longe da pista) pintá-las sem linhas extras.
import { raioDe, bodyOf, semChao } from './bodies.js';
import { mulberry32, wrapAngle } from './terrain.js';
import { jogoDoMapa } from './render/mapa-lua.js';

export const DIST_MIN = 1500; // m: da pista e do plano de voo (z = 0)
const ZONA = [1800, 3000]; // |z| (m) onde ficam as geradas
const cache = new WeakMap();

// { tipo: 'macico' | 'cratera' | 'vulcao', angle, phi, r, h }. h > 0 sobe; em 'cratera', h é a profundidade.
export function feicoesLonge(level) {
  if (semChao(level) || bodyOf(level).id === 'bennu') return [];
  let lista = cache.get(level);
  if (lista) return lista;
  const R = raioDe(level), t = level.terrain, rnd = mulberry32(t.seed + 7000), entre = (a, b) => a + (b - a) * rnd();
  const corpo = bodyOf(level).id;
  const [qtd, tipos, alt, zona] = corpo === 'marte' ? [3, ['vulcao'], [55, 85], [1800, 4500]]
    : corpo === 'europa' ? [4, ['macico'], [18, 30], ZONA]
      : [6, ['macico', 'cratera'], [60, 110], ZONA];
  lista = [];
  if (corpo === 'marte' && level.local) { // Alba Mons, no mapa real (40,5°N, 110°O): ao norte do Olimpo, do lado do horizonte
    const { theta, phi } = jogoDoMapa(level, 40.5, -110);
    lista.push({ tipo: 'vulcao', angle: theta, phi, r: 1300, h: 70 });
  }
  const { angle: pista } = level.platform;
  for (let i = 0, tentativas = 0; i < qtd && tentativas < 200; tentativas++) {
    const angle = wrapAngle(((i + 0.15 + 0.7 * rnd()) / qtd) * 2 * Math.PI - Math.PI), z = -entre(zona[0], zona[1]);
    const tipo = tipos[i % tipos.length], r = entre(900, 1300), h = entre(alt[0], alt[1]);
    if (Math.hypot(R * wrapAngle(angle - pista), z) < DIST_MIN) continue;
    if (t.craters.some((c) => c.degraus && Math.hypot(R * wrapAngle(angle - c.angle), z) < 1.5 * (r + c.r))) continue;
    if (lista.some((f) => Math.hypot(R * wrapAngle(angle - f.angle), z - R * f.phi) < f.r + r)) continue; // sem sobrepor
    lista.push({ tipo, angle, phi: z / R, r, h });
    i++;
  }
  cache.set(level, lista);
  return lista;
}

// Altura (m) somada por todas as feições. Morro: (1 − d²)²; cratera: bacia com borda levantada.
export function alturaFeicoes(level, theta, phi) {
  const lista = feicoesLonge(level);
  if (!lista.length) return 0;
  const R = raioDe(level);
  let h = 0;
  for (const f of lista) {
    if (Math.abs(phi - f.phi) * R > 1.4 * f.r) continue;
    const d = Math.hypot(R * wrapAngle(theta - f.angle), R * (phi - f.phi)) / f.r;
    if (f.tipo === 'cratera') {
      if (d < 1) h -= f.h * (1 - d * d) ** 2;
      if (d < 1.4) h += 0.3 * f.h * Math.max(0, 1 - Math.abs(d - 1) / 0.4);
    } else if (d < 1) h += f.h * (1 - d * d) ** 2;
  }
  return h;
}
