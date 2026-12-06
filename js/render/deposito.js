import * as THREE from 'three';
import { AJUSTE_OBJETOS } from './objetos-ajuste.js';
import { carregarModelo } from './modelo.js';
import { luzPosicao, pontaDe, VERMELHA, VERDE, BRANCA } from './posicao.js';

// Depósito de combustível (alvo da missão 9) no referencial LOCAL: +y = a direção da porta, que gira junto com o
// depósito (0,5°/s). Tanque cilíndrico (13 m de ponta a ponta) com faixas de aviso e um colar de acoplagem em +y, na
// ponta da cúpula: rs ≥ 7,5 (com rs menor a porta ficaria dentro do tanque e o módulo "entraria" nele).
// group.userData.tick(t) pisca as luzes da porta.
export function createDeposito(rs = 7.5) {
  const group = new THREE.Group();
  const tank = new THREE.MeshStandardMaterial({ color: 0xcfd6df, roughness: 0.5, metalness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.7, metalness: 0.4 });
  const warn = new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.6, metalness: 0.2 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x6fffb0, emissiveIntensity: 3 });
  const add = (geo, mat, x = 0, y = 0, z = 0, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const inicio = group.children.length;
  // Tanque principal (ao longo de y), tampas e faixas de aviso.
  add(new THREE.CylinderGeometry(3, 3, 7, 28), tank, 0, 0, 0);
  add(new THREE.SphereGeometry(3, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), tank, 0, 3.5, 0);
  add(new THREE.SphereGeometry(3, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), tank, 0, -3.5, 0);
  for (const y of [-2, 2]) add(new THREE.CylinderGeometry(3.06, 3.06, 0.9, 28, 1, true), warn, 0, y, 0);
  // Estrutura de suporte e antena (não giram em relação ao tanque: é um corpo só).
  add(new THREE.CylinderGeometry(0.1, 0.1, 6, 6), dark, 3.4, 0, 0);
  add(new THREE.SphereGeometry(0.7, 12, 8), dark, 3.4, 3.2, 0);

  const reserva = group.children.slice(inicio); // casco simples: sai quando o modelo 3D chega
  // luzes de posição nos lados e no fundo do tanque
  const [direita, esquerda, fundo] = [luzPosicao(VERMELHA, 3.5, 0, 0), luzPosicao(VERDE, -3.2, 0, 0), luzPosicao(BRANCA, 0, -6.6, 0)];
  group.add(direita, esquerda, fundo);
  carregarModelo('SM_Deposito', AJUSTE_OBJETOS.deposito, (modelo) => {
    direita.position.copy(pontaDe(modelo, 'x', 1));
    esquerda.position.copy(pontaDe(modelo, 'x', -1));
    fundo.position.copy(pontaDe(modelo, 'y', -1));
    for (const o of reserva) o.geometry.dispose();
    group.remove(...reserva);
    group.add(modelo);
  });

  // Colar de acoplagem em +y: pescoço saindo da cúpula, cone, anel de luzes e alvo central.
  add(new THREE.CylinderGeometry(1.1, 1.1, rs - 1.1 - 6, 16), dark, 0, (6 + rs - 1.1) / 2, 0);
  add(new THREE.CylinderGeometry(1.9, 1.1, 1.0, 24, 1, true), dark, 0, rs - 0.1 - 0.5 + 0.0, 0).material.side = THREE.DoubleSide;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.3, 0.3, 0.3), lightMat, Math.cos(a) * 1.7, rs + 0.1, Math.sin(a) * 1.7);
  }
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), lightMat, 0, rs + 0.05, 0);

  group.userData.tick = (t) => { lightMat.emissiveIntensity = 2 + 2 * (0.5 + 0.5 * Math.sin(t * 5)); };
  return group;
}
