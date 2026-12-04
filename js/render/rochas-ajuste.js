import { fieldCraters, wrapAngle, BASE_ZONE } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { objetivoDe } from '../missions.js';

// Rochas da Lua (só cenário): u = metros ao longo do voo a partir da pista; z < 0 = atrás dela.
// A Lua é dividida em fatias: só as próximas do módulo são desenhadas.
export const FATIAS_ROCHA = 48;
const VOLTA = 2 * Math.PI * 2000;
export const fatiaDaRocha = (u) => Math.min(FATIAS_ROCHA - 1, Math.max(0, Math.floor((u / VOLTA + 0.5) * FATIAS_ROCHA)));

export function rochasDaLua(level) {
  let a = level.terrain.seed + 77;
  const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  const R = raioDe(level), { angle: pista, halfWidth } = level.platform;
  const farol = objetivoDe(level).tipo === 'farol';
  const cratera = level.platform.semBase ? level.terrain.craters[0].r : 0; // a Tycho tem a própria lista lá dentro
  const lista = [];
  const por = (u, z, tam, extra) => {
    if (cratera && Math.hypot(u, z) < 1.35 * cratera) return;
    if (z > 0 && (z < 60 || tam > 3)) return; // na frente: longe e pequenas, para não tapar a câmera
    if (Math.abs(z) < 12 + tam) return; // fora da linha de voo (sem colisão)
    if (Math.abs(u) < BASE_ZONE.halfWidth + 8 + tam && z < 30 && z > BASE_ZONE.zMin - 8 - tam) return; // base
    if (Math.abs(u) <= halfWidth + 20 && Math.abs(z) <= 25) return; // pista
    if (farol && Math.hypot(u, z) <= 58) return;
    lista.push({ u, z, tam, giro: rnd() * 2 * Math.PI, modelo: lista.length % 2, ...extra });
  };
  // grupos nas bordas das crateras: mais e maiores nas crateras maiores
  for (const c of fieldCraters(level)) {
    if (c.r < 20) continue;
    const cu = R * wrapAngle(c.angle - pista), cz = c.phi * R;
    const meio = rnd() * 2 * Math.PI, n = 3 + Math.round(c.r / 6);
    for (let i = 0; i < n; i++) {
      const giro = meio + (rnd() - 0.5) * (i % 3 ? 1.4 : 6), d = c.r * (0.92 + 0.3 * rnd()); // a maioria num trecho da borda
      const tam = i % 4 === 0 ? 6 + c.r * 0.1 * (0.5 + rnd()) : 2.4 + 4.5 * rnd() ** 2; // uma em cada 4 é um bloco que se vê de longe
      por(cu + d * Math.cos(giro), cz + d * Math.sin(giro), Math.min(11, tam));
    }
  }
  // ao redor da pista, onde o jogador olha mais tempo
  for (let i = 0; i < 130; i++) por((rnd() - 0.5) * 520, -15 - rnd() * 175, i % 5 ? 2.5 + 3 * rnd() ** 2 : 6.5 + 4 * rnd());
  // soltas, por toda a volta
  for (let i = 0; i < 700; i++) por((rnd() - 0.5) * VOLTA, (rnd() * 2 - 1) * 170, 2 + 4 * rnd() ** 3);
  // recheio: uma grade sorteada garante que nenhum trecho perto da linha de voo fique vazio
  for (let u = -VOLTA / 2; u < VOLTA / 2; u += 70) {
    for (const z of [-150, -105, -55]) por(u + rnd() * 70, z + (rnd() - 0.5) * 40, 3 + 4.5 * rnd() ** 2, { recheio: true });
    for (const z of [62, 110]) por(u + rnd() * 70, z + rnd() * 55, 2 + rnd(), { recheio: true }); // na frente, pequenas
  }
  // até o horizonte: só rochas maiores, com um grupo aqui e ali (desenhadas com uma forma bem simples)
  for (let u = -VOLTA / 2; u < VOLTA / 2; u += 100) {
    for (let z = -170; z > -790; z -= 100) {
      const cu = u + rnd() * 100, cz = z - rnd() * 100, grupo = rnd() < 0.2;
      const n = grupo ? 5 : rnd() < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const du = i && grupo ? (rnd() - 0.5) * 36 : i * 40, dz = i && grupo ? (rnd() - 0.5) * 36 : 0;
        por(cu + du, Math.min(-170, cz + dz), 5 + 6 * rnd() ** 2, { longe: true });
      }
    }
  }
  return lista;
}
