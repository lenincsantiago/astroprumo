// Corpos celestes (puro): dados reais por mundo. Cada fase declara `corpo: 'marte'` etc. (padrão: a Lua).
// Escala: Lua e Europa têm raio de 2 km e Marte, 6 km, para a curvatura dele quase sumir (as velocidades orbitais reais de 1,7 a 3,5 km/s não cabem num
// jogo), mas com a GRAVIDADE REAL da superfície. Bennu usa tamanho e gravidade reais.
// g: gravidade na superfície (m/s²). atmosfera: { rho0 kg/m³ no solo (real), H m de altura de escala } ou null.
// A altura de escala de Marte é COMPRIMIDA: a real (11,1 km) deixaria o ar denso demais na altitude de órbita do jogo
// (250 m), e o módulo cairia em menos de um minuto. Com a escala 1:1700 do planeta daria 6,5 m (arrasto nulo);
// 150 m deixa o ar fraco na órbita e perceptível só na descida final. ρ₀ é o valor real.
// limiteAltura: acima disso (m) o módulo "se perdeu no espaço".
// polo: eixo de rotação em ascensão reta e declinação J2000 (graus), para girar o céu real (js/ceu.js).
// Visual: solGraus (diâmetro do Sol visto dali), ceu (fundo e neblina), solFator (multiplica o Sol), corTerreno/corPoeira (RGB 0..255), corpoNoCeu.
export const BODIES = {
  lua: {
    id: 'lua', nome: 'Lua', raio: 2000, g: 1.62, atmosfera: null, limiteAltura: 1200,
    solGraus: 0.53, ceu: { fundo: 0x000004, neblina: null }, solFator: 1, corTerreno: [140, 138, 134], corPoeira: [0.55, 0.53, 0.5], corpoNoCeu: 'terra', polo: { ra: 266.86, dec: 65.64 },
  },
  marte: {
    id: 'marte', nome: 'Marte', raio: 6000, g: 3.71, atmosfera: { rho0: 0.020, H: 150 }, limiteAltura: 1200,
    solGraus: 0.35, ceu: { fundo: 0x000003, neblina: 0xc2a27a, zenite: 0x8c7155 }, solFator: 0.9, corTerreno: [156, 112, 76], corPoeira: [0.72, 0.54, 0.38], corpoNoCeu: null, polo: { ra: 317.68, dec: 52.89 },
  },
  europa: {
    id: 'europa', nome: 'Europa', raio: 2000, g: 1.315, atmosfera: null, limiteAltura: 1200,
    solGraus: 0.10, ceu: { fundo: 0x000006, neblina: null }, solFator: 0.8, corTerreno: [218, 215, 204], corPoeira: [0.8, 0.85, 0.9], corpoNoCeu: 'jupiter', polo: { ra: 268.06, dec: 64.50 },
  },
  bennu: {
    id: 'bennu', nome: 'Bennu', raio: 245, g: 6e-5, atmosfera: null, limiteAltura: 300,
    solGraus: 0.47, ceu: { fundo: 0x000003, neblina: null }, solFator: 1, corTerreno: [128, 124, 118], corPoeira: [0.45, 0.44, 0.42], corpoNoCeu: null, polo: { ra: 86.6, dec: -65.1 },
  },

  // Espaço profundo: sem planeta (g = 0), sem atmosfera e sem chão. A origem das coordenadas é o alvo da missão;
  // o limite de área é a distância ao alvo (level.alvo.distMax), não a altitude.
  espaco: {
    id: 'espaco', nome: 'Espaço profundo', raio: 1, g: 0, atmosfera: null, semChao: true, limiteAltura: Infinity,
    solGraus: 0.53, ceu: { fundo: 0x000003, neblina: null }, solFator: 1, corTerreno: [0, 0, 0], corPoeira: [0, 0, 0], corpoNoCeu: null, polo: { ra: 270, dec: 66.56 },
  },
};

export const semChao = (level) => bodyOf(level).semChao === true;
export const bodyOf = (level) => BODIES[level.corpo ?? 'lua'];
export const raioDe = (level) => bodyOf(level).raio;
export const gmDe = (level) => bodyOf(level).g * bodyOf(level).raio ** 2; // GM = g·R²

// Gravidade (m/s²) a r metros do centro: Newton, GM/r².
export const gravidade = (level, r) => gmDe(level) / (r * r);

// Velocidade de uma órbita circular a r metros do centro: v²/r = GM/r².
export const velocidadeCircular = (level, r) => Math.sqrt(gmDe(level) / r);

// Densidade do ar (kg/m³) a h metros de altitude: ρ₀·exp(−h/H); 0 sem atmosfera.
export function densidade(level, h) {
  const a = bodyOf(level).atmosfera;
  return a ? a.rho0 * Math.exp(-Math.max(0, h) / a.H) : 0;
}
