import { fieldCraters, wrapAngle, BASE_ZONE } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { objetivoDe } from '../missions.js';
import { pecasMarte } from '../marte.js';
import { placas, macicos, alturaEuropa } from '../europa.js';

// Rochas da Lua (só cenário): u = metros ao longo do voo a partir da pista; z < 0 = atrás dela.
// A Lua é dividida em fatias: só as próximas do módulo são desenhadas.
export const FATIAS_ROCHA = 48;
// A e B: Tripo. C a F: Poly Haven moon_rock_01, 02, 05 e 06 (CC0).
export const NOMES_ROCHA = ['A', 'B', 'C', 'D', 'E', 'F'].map((l) => `SM_Rocha${l}`);
const VOLTA = 2 * Math.PI * 2000;
export const fatiaDaRocha = (u, volta = VOLTA) => Math.min(FATIAS_ROCHA - 1, Math.max(0, Math.floor((u / volta + 0.5) * FATIAS_ROCHA)));

export function rochasDaLua(level) {
  if (level.terrain.marte) return rochasDeMarte(level);
  if (level.terrain.gelo) return blocosDeEuropa(level);
  if (level.corpo === 'bennu') return rochasDeBennu(level);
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
    lista.push({ u, z, tam, giro: rnd() * 2 * Math.PI, modelo: Math.floor(rnd() * NOMES_ROCHA.length), ...extra });
  };
  // Como na Lua real: planícies quase limpas; os blocos se juntam nas bordas das crateras jovens (uma em cada 3).
  for (const c of fieldCraters(level).filter((x) => x.r >= 20).filter((x, i) => i % 3 === 0)) {
    const cu = R * wrapAngle(c.angle - pista), cz = c.phi * R;
    const meio = rnd() * 2 * Math.PI, n = 3 + Math.round(c.r / 6);
    for (let i = 0; i < n; i++) {
      const giro = meio + (rnd() - 0.5) * (i % 3 ? 1.4 : 6), d = c.r * (0.92 + 0.3 * rnd()); // a maioria num trecho da borda
      const tam = i % 4 === 0 ? 6 + c.r * 0.1 * (0.5 + rnd()) : 2.4 + 4.5 * rnd() ** 2; // uma em cada 4 é um bloco que se vê de longe
      por(cu + d * Math.cos(giro), cz + d * Math.sin(giro), Math.min(11, tam));
    }
  }
  // algumas ao redor da pista, onde o jogador olha mais tempo
  for (let i = 0; i < 40; i++) por((rnd() - 0.5) * 360, -15 - rnd() * 150, i % 2 ? 2 + 2 * rnd() ** 2 : 6 + 3 * rnd() ** 2);
  // raras soltas, por toda a volta, quase sempre pequenas
  for (let i = 0; i < 90; i++) por((rnd() - 0.5) * VOLTA, (rnd() * 2 - 1) * 170, 2 + 4 * rnd() ** 3);
  // até o horizonte: um grupo aqui e ali e uma ou outra isolada (desenhadas com uma forma bem simples)
  for (let u = -VOLTA / 2; u < VOLTA / 2; u += 100) {
    for (let z = -170; z > -790; z -= 100) {
      const cu = u + rnd() * 100, cz = z - rnd() * 100, sorte = rnd();
      const n = sorte < 0.06 ? 5 : sorte < 0.16 ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const du = i ? (rnd() - 0.5) * 36 : 0, dz = i ? (rnd() - 0.5) * 36 : 0;
        por(cu + du, Math.min(-170, cz + dz), 5 + 6 * rnd() ** 2, { longe: true });
      }
    }
  }
  return lista;
}

// Bennu (raio 245 m, volta de ~1,5 km): monte de entulho, como nas fotos da OSIRIS-REx. Milhares de pedrinhas, blocos
// médios, uns poucos enormes e o paredão de blocos na borda da cratera Nightingale. tom = claro ou escuro de cada pedra.
function rochasDeBennu(level) {
  let a = level.terrain.seed + 77;
  const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  const volta = 2 * Math.PI * raioDe(level), { halfWidth } = level.platform;
  const lista = [];
  const por = (u, z, tam, extra) => {
    if (z > 0 && tam > 3) return; // na frente: só pequenas, para não tapar a câmera
    if (Math.abs(z) < 12 + tam && tam > 0.9) return; // linha de voo (sem colisão): só pedrisco
    if (Math.abs(u) <= halfWidth + 2 && Math.abs(z) <= 11) return; // local da amostra
    const tom = rnd() < 0.06 ? 1.5 + 0.4 * rnd() : 0.7 + 0.5 * rnd();
    lista.push({ u, z, tam, tom, giro: rnd() * 2 * Math.PI, modelo: Math.floor(rnd() * NOMES_ROCHA.length), ...extra });
  };
  for (let i = 0; i < 7000; i++) por((rnd() - 0.5) * volta, -100 + 140 * rnd(), 0.5 + 2 * rnd() ** 3, { longe: true, miuda: true });
  for (let i = 0; i < 220; i++) por((rnd() - 0.5) * 400, -14 - rnd() * 110, i % 4 ? 1.2 + 2 * rnd() ** 2 : 3 + 4 * rnd() ** 2); // em volta do local
  for (let i = 0; i < 260; i++) por((rnd() - 0.5) * volta, (rnd() * 2 - 1) * 170, 1.2 + 3.5 * rnd() ** 3);
  for (let i = 0; i < 24; i++) por((rnd() - 0.5) * volta, -40 - rnd() * 130, 9 + 15 * rnd() ** 2); // blocos grandes
  for (let i = 0; i < 18; i++) { // paredão: três andares, mais estreito em cima
    const andar = i < 9 ? 0 : i < 15 ? 1 : 2;
    por(30 + (rnd() - 0.5) * (22 - 7 * andar), -46 - 8 * rnd(), 10 - 2 * andar + 3 * rnd(), { sobe: 5 * andar });
  }
  return lista;
}

// Marte: blocos nas bordas das crateras e no pé das mesas, cascalho grosso perto da linha de voo e grupos até o horizonte.
function rochasDeMarte(level) {
  let a = level.terrain.seed + 77;
  const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  const R = raioDe(level), volta = 2 * Math.PI * R, { angle: pista, halfWidth } = level.platform, v = level.terrain.vulcao;
  const lista = [], pecas = pecasMarte(level);
  const por = (u, z, tam, extra) => {
    const d = R * wrapAngle(u / R);
    if (z > 0 && (z < 60 || tam > 3)) return;
    if (Math.abs(z) < 12 + tam) return;
    if (Math.abs(d) <= halfWidth + 20 && Math.abs(z) <= 25) return;
    if (v && Math.hypot(d + R * wrapAngle(pista - v.angle), z - v.z) <= 75) return; // caldeira limpa
    lista.push({ u: d, z, tam, giro: rnd() * 2 * Math.PI, modelo: Math.floor(rnd() * NOMES_ROCHA.length), ...extra });
  };
  const emVolta = (peca, n, de, ate) => {
    for (let i = 0; i < n; i++) {
      const g = rnd() * 2 * Math.PI, d = peca.r * (de + (ate - de) * rnd());
      por(R * wrapAngle(peca.angle - pista) + d * Math.cos(g), peca.z + d * Math.sin(g), i % 4 ? 1.5 + 3.5 * rnd() ** 2 : 4 + 4 * rnd());
    }
  };
  const perto = (p) => p.z > -220 && p.z < 140;
  pecas.crateras.filter((c) => c.r >= 14 && perto(c)).filter((c, i) => i % 3 === 0).forEach((c) => emVolta(c, 6, 0.9, 1.25));
  pecas.mesas.filter((m) => m.z > -420 && m.z < 20).forEach((m) => emVolta(m, 7, 1.05, 1.4));
  for (let i = 0; i < 110; i++) por((rnd() - 0.5) * 420, -15 - rnd() * 170, i % 3 ? 1.2 + 2 * rnd() ** 2 : 3 + 4 * rnd() ** 2); // em volta da pista
  for (let i = 0; i < 700; i++) por((rnd() - 0.5) * volta, (rnd() * 2 - 1) * 170, 1.5 + 4 * rnd() ** 3);
  for (let u = -volta / 2; u < volta / 2; u += 110) {
    for (let z = -180; z > -1100; z -= 130) {
      const cu = u + rnd() * 110, cz = z - rnd() * 130, sorte = rnd(), n = sorte < 0.1 ? 5 : sorte < 0.25 ? 1 : 0;
      for (let i = 0; i < n; i++) por(cu + (i ? (rnd() - 0.5) * 40 : 0), Math.min(-180, cz + (i ? (rnd() - 0.5) * 40 : 0)), 5 + 7 * rnd() ** 2, { longe: true });
    }
  }
  return lista;
}

// Europa (terreno caótico): lascas de gelo inclinadas em volta dos blocos do relevo, entulho no vale e grupos até o horizonte.
function blocosDeEuropa(level) {
  let a = level.terrain.seed + 77;
  const rnd = () => (a = (a * 48271) % 2147483647) / 2147483647;
  const R = raioDe(level), volta = 2 * Math.PI * R, { angle: pista, halfWidth } = level.platform;
  const lista = [];
  const por = (u, z, tam, extra) => {
    const d = R * wrapAngle(u / R);
    if (z > 0 && (z < 60 || tam > 3)) return; // na frente: longe e pequenos, para não tapar a câmera
    if (Math.abs(z) < 12 + tam) return; // fora da linha de voo (sem colisão)
    if (Math.abs(d) <= halfWidth + 20 && z > -34 - tam) return; // pista e fenda
    lista.push({ u: d, z, tam, giro: rnd() * 2 * Math.PI, inclina: (rnd() - 0.5) * 0.9, modelo: Math.floor(rnd() * NOMES_ROCHA.length), ...extra });
  };
  // Muralha do vale: lascas empilhadas no pé, nas faces e no topo. Podem chegar mais perto do voo que as outras
  // (a borda fica a 5 m do plano), porque ali a parede já é o próprio chão.
  for (const m of macicos(level).filter((q) => q.h > 5)) {
    const cu = R * wrapAngle(m.angle - pista);
    for (let i = 0; i < 26; i++) {
      const g = rnd() * 2 * Math.PI, d = m.r * (i % 3 ? 0.85 + 0.35 * rnd() : 0.7 * rnd()), tam = 4 + 7 * rnd() ** 2;
      const u = cu + d * Math.cos(g), z = m.z + d * Math.sin(g);
      if (z > -5 - tam / 2 || Math.abs(u) - tam / 2 < halfWidth + 14) continue;
      lista.push({ u, z, tam, giro: rnd() * 2 * Math.PI, inclina: (rnd() - 0.5) * 0.7, modelo: Math.floor(rnd() * NOMES_ROCHA.length), muralha: true });
    }
  }
  // Face da muralha voltada para a câmera: lascas encostadas que nunca passam da altura da parede no plano de voo,
  // então não tapam o módulo (para estar atrás delas ele teria de estar dentro do gelo).
  const alto = (u, z) => alturaEuropa(level, pista + u / R, z / R);
  for (let u = -76; u <= 76; u += 3.5) {
    for (const z0 of [4, 8, 11]) {
      const cu = u + 2 * (rnd() - 0.5), z = z0 + 1.5 * (rnd() - 0.5);
      if (Math.abs(cu) < halfWidth + 24) continue;
      const folga = Math.min(alto(cu - 3, 0), alto(cu, 0), alto(cu + 3, 0)) - alto(cu, z);
      const tam = Math.min(8, folga / 0.7) * (0.6 + 0.4 * rnd());
      if (tam < 2.5 || Math.abs(cu) - tam / 2 < halfWidth + 14) continue;
      lista.push({ u: cu, z, tam, giro: rnd() * 2 * Math.PI, inclina: (rnd() - 0.5) * 0.5, modelo: Math.floor(rnd() * NOMES_ROCHA.length), face: true });
    }
  }
  for (const p of placas(level).filter((q) => q.z > -330)) {
    for (let i = 0; i < 6; i++) {
      const g = rnd() * 2 * Math.PI, d = p.r * (0.7 + 0.8 * rnd());
      por(R * wrapAngle(p.angle - pista) + d * Math.cos(g), p.z + d * Math.sin(g), i % 3 ? 2 + 3 * rnd() ** 2 : 5 + 6 * rnd());
    }
  }
  for (let i = 0; i < 90; i++) por((rnd() - 0.5) * 220, -16 - rnd() * 130, i % 4 ? 1 + 2.5 * rnd() ** 2 : 4 + 4 * rnd()); // em volta do vale
  for (let u = -volta / 2; u < volta / 2; u += 75) { // campos de gelo partido logo atrás da linha de voo, por toda a volta
    const cu = u + rnd() * 75, cz = -22 - rnd() * 90, n = 3 + Math.floor(rnd() * 7);
    for (let i = 0; i < n; i++) por(cu + (rnd() - 0.5) * 34, cz + (rnd() - 0.5) * 26, i ? 1.5 + 3.5 * rnd() ** 2 : 6 + 5 * rnd());
  }
  for (let u = -volta / 2; u < volta / 2; u += 110) {
    for (let z = -200; z > -800; z -= 120) {
      const cu = u + rnd() * 110, cz = z - rnd() * 120, n = rnd() < 0.22 ? 6 : 0;
      for (let i = 0; i < n; i++) por(cu + (rnd() - 0.5) * 40, cz + (rnd() - 0.5) * 40, 5 + 8 * rnd() ** 2, { longe: true });
    }
  }
  return lista;
}
