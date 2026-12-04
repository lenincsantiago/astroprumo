// Encaixe dos modelos externos da base (assets/modelos) no lugar das formas básicas.
// habitat: o arquivo é mais fino que o módulo antigo, por isso y e z são esticados mais que x.
export const AJUSTE_BASE = {
  habitat: { escala: [12, 17, 17], y: 3.35, giroY: 0, xs: [-18, 0, 18], z: -30 },
  cupula: { escala: [14, 16, 14], y: 3.57, giroY: 0, z: -54 },
  // painel: um modelo repetido; a altura é achatada para ficar baixo como o painel antigo.
  painel: { escala: [10, 6, 11], y: 2.08, giroY: -Math.PI / 2, xs: [-21, -7, 7, 21], zs: [-64, -68] },
  antena: { escala: [18.9, 18.9, 18.9], y: 9.45, giroY: -Math.PI / 2, x: 24, z: -16 },
};
