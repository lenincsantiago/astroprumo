// Encaixe dos modelos externos (assets/modelos) da estação, do depósito, do farol e da broca.
export const AJUSTE_OBJETOS = {
  // estação: o eixo do arquivo (z) vira o eixo da porta (x); a ponta fica logo atrás do cone de encaixe (x = −6).
  estacao: { escala: [11.6, 11.6, 11.6], y: 0, giroY: Math.PI / 2 },
  // depósito: em pé, sob o colar de acoplagem; engrossado para o raio do tanque antigo (~3 m).
  deposito: { escala: [16, 13.2, 16], y: 0, giroY: 0 },
  // farol: 13,2 m de altura, com a lente na altura da luz antiga (12,3 m).
  farol: { escala: [13.2, 13.2, 13.2], y: 6.6, giroY: -Math.PI / 4 },
  // broca: 3,4 m de altura; x e z = onde fica em relação ao módulo pousado (ao lado e atrás dele).
  broca: { escala: [3.4, 3.4, 3.4], y: 1.7, giroY: 0, x: 4.2, z: -4.5 },
};
