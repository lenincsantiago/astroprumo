import { wrapAngle } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { NOMES_ROCHA } from './rochas-ajuste.js';

// Objetos da cratera Tycho (só cenário), no referencial da pista: x = ao longo do voo, z < 0 = atrás da pista.
// tamanho = largura (m) do modelo; giro em y; tomba = inclinação (rad) para o lado.
export const ROVER = { x: 14, z: -16, tamanho: 5, giro: -0.5, tomba: 0 };
export const DESTROCOS = { x: -22, z: -30, tamanho: 7, giro: 0.7, tomba: 1.1 };

// Marca de pneu: o rover veio do fundo da cratera, passou pelos destroços e parou onde está.
export const BITOLA = 3.2, LARGURA_PNEU = 1.4; // m entre os centros das duas marcas e largura de cada uma
const FRENTE = [Math.cos(ROVER.giro), -Math.sin(ROVER.giro)]; // direção do rover (x, z)
const atras = (d) => [ROVER.x - FRENTE[0] * d, ROVER.z - FRENTE[1] * d];
const CAMINHO = [[-48, -135], [-52, -95], [-42, -60], [-24, -42], [-6, -29], atras(6), atras(1.5)];

// Curva suave (Catmull-Rom) pelos pontos do caminho: [{ x, z, dx, dz (direção), s (m andados) }].
export function pontosDaTrilha(passo = 1) {
  const p = [CAMINHO[0], ...CAMINHO, CAMINHO.at(-1)], lista = [];
  let s = 0, antes = null;
  for (let i = 1; i < p.length - 2; i++) {
    const [a, b, c, d] = p.slice(i - 1, i + 3);
    const eixo = (k, t) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / passo);
    for (let j = i === 1 ? 0 : 1; j <= n; j++) {
      const t = j / n, x = eixo(0, t), z = eixo(1, t);
      const dx = eixo(0, t + 0.001) - eixo(0, t - 0.001), dz = eixo(1, t + 0.001) - eixo(1, t - 0.001), m = Math.hypot(dx, dz);
      if (antes) s += Math.hypot(x - antes.x, z - antes.z);
      lista.push(antes = { x, z, dx: dx / m, dz: dz / m, s });
    }
  }
  return lista;
}
const TRILHA = pontosDaTrilha();
export const distanciaDaTrilha = (x, z) => Math.min(...TRILHA.map((p) => Math.hypot(p.x - x, p.z - z)));
const naTrilha = (x, z, tam) => distanciaDaTrilha(x, z) < (BITOLA + LARGURA_PNEU) / 2 + 0.7 * tam;

// Rochas espalhadas: um grupo no pico e o resto pelo fundo, paredes e borda. Determinístico.
export function pedrasTycho(level, total = 55) {
  let a = level.terrain.seed;
  const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  const R = raioDe(level), [cratera] = level.terrain.craters, { pico } = level.terrain;
  const px = R * wrapAngle(pico.angle - level.platform.angle);
  // blocos grandes fixos, à vista na descida e no pouso
  const lista = [[-46, -22, 8], [45, -26, 6.5], [-58, -55, 9.5], [-40, -68, 7]].map(([x, z, tam], i) => ({ x, z, tam, giro: i * 1.7, modelo: i + 2 })).filter((p) => !naTrilha(p.x, p.z, p.tam));
  while (lista.length < total) {
    const noPico = lista.length < total / 4;
    const giro = rnd() * 2 * Math.PI, d = noPico ? rnd() * pico.r : (0.15 + 1.1 * rnd()) * cratera.r;
    const x = (noPico ? px : 0) + d * Math.cos(giro), z = (noPico ? pico.z : 0) + d * Math.sin(giro);
    const tam = lista.length % 6 === 0 ? 7 + 3.5 * rnd() : 1.6 + (noPico ? 3.5 : 4.5) * rnd() ** 2; // uma em cada 6 é um bloco grande
    if (Math.abs(z) < 12 + tam || Math.hypot(x, z) > 1.3 * cratera.r) continue; // fora da linha de voo (sem colisão)
    if (Math.abs(x) < 34 && z < 0 && z > -45) continue; // área da pista, do rover e dos destroços
    if (z > 0 && (z <= 90 || tam > 2)) continue; // na frente, só pequenas e longe: não tapam a câmera
    if (naTrilha(x, z, tam)) continue;
    lista.push({ x, z, tam, giro: rnd() * 2 * Math.PI, modelo: Math.floor(rnd() * NOMES_ROCHA.length) });
  }
  return lista;
}
