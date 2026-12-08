// Dados das fases (só configuração, sem lógica). Unidades: metros, kg, m/s², radianos.
// Ângulos: θ = 0 no topo da Lua, cresce no sentido horário (o mesmo sentido da órbita).
// terrain.campo: Lua com crateras com borda, inclusive na linha de voo (js/terrain.js).
// start: alt = altura do módulo sobre o raio da Lua; orbit = começa em órbita circular.
// corpo: mundo da fase (js/bodies.js; padrão lua). modulo: troca o módulo (js/physics.js). ventoMs: vento do ar (corpos com atmosfera).
// local: lugar real na Lua (graus), que decide onde a Terra fica no céu. terra: face da Terra voltada para a Lua. Só nas fases lunares.
// data: dia real (ISO) em que o Sol e os planetas são calculados, vistos de Bennu; sem ela vale solLong.
// solLong: longitude eclíptica do Sol (graus) = a data do céu real (js/ceu.js); a fase 1 usa a de Apollo 11 (20/07/1969).
// objetivo e modificadores: veja js/missions.js (omitidos = pista, sem modificadores).
// sol: altura (graus) do Sol na pista e azimute (0 = norte, 90 = leste, o sentido do voo); omitido nas órbitas.
// wind.amp: aceleração lateral máxima aproximada (m/s²); freq: Hz das rajadas.
const LIMITES = { vy: 2, vx: 1, tiltDeg: 10 };

export const LEVELS = [
  {
    id: 1, nome: 'Mar da Tranquilidade', solLong: 117,
    sol: { altura: 11, azimute: 270 },
    fuel: 600, wind: { amp: 0, freq: 0.1 }, limits: LIMITES,
    local: { lat: 0.7, lon: 23.5 }, terra: { lat: 10, lon: -80 }, // Tranquilidade
    terrain: { seed: 11, campo: true, amp: 1, craters: [{ angle: -0.1, r: 40, depth: 4 }, { angle: 0.085, r: 50, depth: 6 }] },
    platform: { angle: 0, halfWidth: 14 },
    start: { angle: 0, alt: 90 }, // aula: começa em cima da pista, só precisa frear
  },
  {
    id: 2, nome: 'Planície Rochosa', solLong: 200,
    sol: { altura: 3, azimute: 270 },
    fuel: 560, wind: { amp: 0.05, freq: 0.08 }, limits: LIMITES,
    local: { lat: -87.4, lon: -5 }, terra: { lat: 15, lon: 20 }, // cratera Haworth, polo sul
    terrain: { seed: 23, campo: true, amp: 1.4, craters: [{ angle: 2.17, r: 45, depth: 8 }, { angle: 2.01, r: 35, depth: 6 }] },
    platform: { angle: 2.1, halfWidth: 10 },
    start: { angle: 0, alt: 250, orbit: true },
    objetivo: { tipo: 'descarga', segundos: 3 }, // reabastecimento da base
  },
  {
    id: 3, nome: 'Montes Altos', solLong: 300,
    sol: { altura: -6, azimute: 270 },
    fuel: 520, wind: { amp: 0.12, freq: 0.07 }, limits: LIMITES,
    local: { lat: -84.9, lon: 12.9 }, terra: { lat: 25, lon: 90 }, // monte Malapert, polo sul
    terrain: { seed: 37, campo: true, amp: 3.2, craters: [{ angle: -2.67, r: 50, depth: 10 }, { angle: -2.48, r: 40, depth: 9 }] },
    platform: { angle: -2.6, halfWidth: 50 }, // aqui é o campo plano em volta do farol (não há pista)
    start: { angle: 2.083, alt: 250, orbit: true }, // o farol (θ = −2,6) fica 3,2 km à frente, no sentido da órbita: a seta do painel aponta → e ele surge no horizonte
    objetivo: { tipo: 'farol', raio: 50 }, // resgate: o Sol já se pôs no local (sol.altura < 0)
  },
  {
    id: 4, nome: 'Cratera Tycho', solLong: 60,
    sol: { altura: 28, azimute: 270 },
    fuel: 440, wind: { amp: 0.34, freq: 0.12 }, limits: { vy: 1.8, vx: 0.9, tiltDeg: 9 },
    local: { lat: -43.3, lon: -11.4 }, terra: { lat: -25, lon: 135 }, // Tycho
    terrain: { seed: 59, campo: true, amp: 2, craters: [{ angle: 3.1, r: 140, depth: 50, degraus: 1 }], pico: { angle: 3.135, z: -55, r: 36, altura: 14 } },
    platform: { angle: 3.1, halfWidth: 6, semBase: true }, // perto da emenda (θ = ±π): a volta da Lua não pode ter costura
    start: { angle: 1.006, alt: 250, orbit: true }, // 120° a oeste da pista: de dia (o Sol está a oeste)
    objetivo: { tipo: 'retorno', segundos: 3, altitude: 150 }, // recolhe os instrumentos e volta à órbita
  },
  {
    id: 5, nome: 'Conamara Chaos', solLong: 250, corpo: 'europa',
    sol: { altura: 25, azimute: 270 },
    // Júpiter no tamanho real (~12°) e baixo no horizonte, como em Conamara. Só a direção é livre (escolha do Lenin): à frente
    // da câmera (norte); no real ele ficaria a leste, fora da tela.
    jupiter: { azimute: -15, altura: 1.5, escala: 1, inclinacao: 18 },
    luas: { io: 9, ganimedes: 266, calisto: 275 }, // posições reais em 08/12/2026: 12h50 UTC em Europa, vistas da Terra às 13h30 (ângulo em volta de Júpiter, js/ceu.js)
    // Europa: g = 1,315 m/s², sem atmosfera, gelo liso; Sol 27 vezes mais fraco que na Terra (a exposição compensa).
    fuel: 400, wind: { amp: 0, freq: 0.1 }, limits: { vy: 1.8, vx: 0.9, tiltDeg: 9 },
    local: { lat: 9, lon: -86 }, // Conamara Chaos real (9°N, 274°E); só orienta o mapa global de longe (js/render/mapa-europa.js)
    terrain: { seed: 83, amp: 2, gelo: true, vale: true, craters: [] }, // blocos, cristas e o vale da pista: js/europa.js
    platform: { angle: -2.2, halfWidth: 7 },
    start: { angle: 1.989, alt: 250, orbit: true }, // 120° a oeste da pista: de dia (o Sol está a oeste)
    objetivo: { tipo: 'escuta', segundos: 20, fuga: 15, alturaSegura: 60, altitude: 150 }, // escuta o oceano e foge: js/som-oceano.js
  },
  {
    id: 6, nome: 'Monte Olimpo', solLong: 100, corpo: 'marte',
    sol: { altura: 20, azimute: 270 },
    luas: { fobos: 60, deimos: 120 }, // fase (graus) das luas na órbita: onde Fobos e Deimos estão no céu (js/ceu.js)
    local: { lat: 17.6, lon: -133.8 }, // cume do Monte Olimpo no mapa real (o vulcão do jogo fica 110 m ao norte da pista)
    // Marte: g = 3,71 m/s², ar fino (0,020 kg/m³) com arrasto real e vento. Módulo reforçado: motor de 18 kN.
    fuel: 900, wind: { amp: 0, freq: 0.1 }, ventoMs: { amp: 8, freq: 0.05 }, limits: LIMITES,
    modulo: { maxThrust: 18000, maxFuelFlow: 6 },
    terrain: { seed: 71, marte: true, amp: 2.2, craters: [], vulcao: { angle: 2.4, z: -110, raio: 350, altura: 80, penhasco: 25 } }, // js/marte.js
    platform: { angle: 2.4, halfWidth: 9 },
    start: { angle: 0.567, alt: 250, orbit: true }, // o cume fica 11 km à frente
    objetivo: { tipo: 'retorno', segundos: 5, altitude: 150 }, // recolhe lava jovem e volta à órbita
  },
  {
    id: 7, nome: 'Local Nightingale', corpo: 'bennu',
    data: '2020-10-20T22:12:00Z', // a OSIRIS-REx toca Nightingale: Sol e planetas desse dia (js/planetas.js)
    sol: { altura: 40, azimute: 270 },
    local: { lat: 56, lon: 43 }, // Nightingale, no mapa real; só a latitude importa (orienta o eixo do céu: js/ceu.js)
    // Bennu: tamanho e gravidade reais (raio 245 m, g = 6e-5 m/s²). Propulsores de controle fino (30 N): toque e arremetida.
    fuel: 60, wind: { amp: 0, freq: 0.1 }, limits: { vy: 0.2, vx: 0.2, tiltDeg: 10 },
    modulo: { dryMass: 1500, maxThrust: 30, maxFuelFlow: 0.0139 },
    // entulho solto e a cratera onde fica o local Nightingale (a pista é o fundo dela)
    terrain: { seed: 97, amp: 4, entulho: true, craters: [{ angle: 0.3, r: 34, depth: 5, borda: true }, { angle: 0.8, r: 12, depth: 3, borda: true }] },
    platform: { angle: 0.3, halfWidth: 8 },
    start: { angle: 0.22, alt: 60, vr: -0.3, vt: 0.08 }, // já descendo a 0,3 m/s (cair do repouso levaria 27 min)
    objetivo: { tipo: 'amostra', segundos: 5 },
  },
  {
    id: 8, nome: 'Encontro orbital', solLong: 330, // lua
    // Estação em órbita circular lunar (js/docking.js). O módulo está na MESMA órbita, ~15 m atrás da porta e já com o
    // nariz apontado para ela: a aproximação é só com o RCS. A força de Coriolis da órbita empurra o módulo para o lado;
    // o assistente (docking.js) corrige isso sozinho e freia até uma velocidade segura quando o jogador solta I/K.
    fuel: 260, rcsFuel: 20, wind: { amp: 0, freq: 0.1 }, limits: LIMITES,
    local: { lat: -80, lon: 0 }, terra: { lat: -10, lon: -30 }, // órbita sobre o sul
    terrain: { seed: 101, campo: true, amp: 1, craters: [{ angle: 3.15, r: 40, depth: 4 }] },
    platform: { angle: 3.05, halfWidth: 8 }, // não usada (sem pouso), mas o terreno exige
    start: { angle: 0, alt: 250, orbit: true, nariz: Math.PI / 2 },
    alvo: {
      tipo: 'estacao', angle0: 0.0103, alt: 250, rs: 6, // 0,0103 rad × 2250 m ≈ 23 m entre os centros (porta a ~15 m)
      captura: 0.6, limites: { axial: 0.20, lateral: 0.10, desvio: 0.6, alinhamentoDeg: 10, giroDegS: 1 }, assistente: true,
    },
    objetivo: { tipo: 'acoplagem', segundos: 3 },
  },
  {
    id: 9, nome: 'Depósito em órbita profunda', solLong: 30, corpo: 'espaco',
    // Espaço profundo: sem planeta, gravidade ou atmosfera. Depósito de combustível girando a 0,5°/s; a origem é o depósito.
    fuel: 40, rcsFuel: 16, wind: { amp: 0, freq: 0.1 }, limits: LIMITES,
    terrain: { seed: 1, amp: 0, craters: [] },
    platform: { angle: 0, halfWidth: 8 }, // não usada
    // Começa ~25 m à frente da porta, 2 m fora do eixo, com o nariz nela e girando junto com o depósito (velocidade
    // = giro × distância): na linha de aproximação verde. O assistente (docking.js) segura o lado e a velocidade.
    start: { x: 18.00, y: 29.85, vx: 0.2605, vy: -0.1571, angle: -2.5416 },
    alvo: { tipo: 'deposito', ang0: 0.6, giroGrausS: 0.5, rs: 7.5, distMax: 800, assistente: true }, // porta na ponta do tanque (cúpula até 6,5 m)
    objetivo: { tipo: 'acoplagem', segundos: 3 },
  },
];
