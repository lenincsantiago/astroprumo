import { wrapAngle } from '../terrain.js';
import { raioDe } from '../bodies.js';

// Objetos da cratera Tycho (só cenário), no referencial da pista: x = ao longo do voo, z < 0 = atrás da pista.
// tamanho = largura (m) do modelo; giro em y; tomba = inclinação (rad) para o lado.
export const ROVER = { x: 14, z: -16, tamanho: 5, giro: -0.5, tomba: 0 };
export const DESTROCOS = { x: -22, z: -30, tamanho: 7, giro: 0.7, tomba: 1.1 };

// Rochas espalhadas: um grupo no pico e o resto pelo fundo, paredes e borda. Determinístico.
export function pedrasTycho(level, total = 70) {
  let a = level.terrain.seed;
  const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  const R = raioDe(level), [cratera] = level.terrain.craters, { pico } = level.terrain;
  const px = R * wrapAngle(pico.angle - level.platform.angle);
  const lista = [];
  while (lista.length < total) {
    const noPico = lista.length < total / 4;
    const giro = rnd() * 2 * Math.PI, d = noPico ? rnd() * pico.r : (0.15 + 1.1 * rnd()) * cratera.r;
    const x = (noPico ? px : 0) + d * Math.cos(giro), z = (noPico ? pico.z : 0) + d * Math.sin(giro);
    const tam = 1.2 + (noPico ? 4 : 6) * rnd() ** 3;
    if (Math.abs(z) < 12 + tam || Math.hypot(x, z) > 1.3 * cratera.r) continue; // fora da linha de voo (sem colisão)
    if (Math.abs(x) < 34 && z < 0 && z > -45) continue; // área da pista, do rover e dos destroços
    if (z > 0 && (z <= 90 || tam > 2)) continue; // na frente, só pequenas e longe: não tapam a câmera
    lista.push({ x, z, tam, giro: rnd() * 2 * Math.PI, modelo: lista.length % 2 });
  }
  return lista;
}
