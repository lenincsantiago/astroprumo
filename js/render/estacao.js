import * as THREE from 'three';
import { AJUSTE_OBJETOS } from './objetos-ajuste.js';
import { carregarModelo } from './modelo.js';
import { luzPosicao, pontaDe, VERMELHA, VERDE, BRANCA } from './posicao.js';

// Estação Prumo (alvo da missão 8) no referencial LOCAL da estação: x = tangente da órbita, y = "para cima",
// z = para fora do plano. A porta fica na traseira (−x) e fica de frente para quem se aproxima. O raio do casco
// usado na colisão é 6 m (js/docking.js). group.userData.tick(t) pisca as luzes da porta.
export function createEstacao(rs = 6) {
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xe4e8ee, roughness: 0.45, metalness: 0.35 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x8d96a3, roughness: 0.55, metalness: 0.55 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x1b2a55, roughness: 0.3, metalness: 0.7 });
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
  // Módulo principal (ao longo de x), módulo vertical e laboratório lateral.
  add(new THREE.CylinderGeometry(2.6, 2.6, 9, 24), hull, 0.5, 0, 0, [0, 0, Math.PI / 2]);
  add(new THREE.CylinderGeometry(1.8, 1.8, 7, 20), hull, 1.5, 0, 0);
  add(new THREE.CylinderGeometry(1.6, 1.6, 6, 20), trim, 3.5, 0, 0, [Math.PI / 2, 0, 0]);
  // Painéis solares (para fora do plano, vistos de frente pela câmera) e antena.
  for (const z of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.12, 0.12, 7, 6), trim, 1.5, 0, z * 5.2, [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(9, 0.12, 4.2), panel, 1.5, 0, z * 8.2);
  }
  add(new THREE.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), trim, 3.5, 4.2, 0);

  const reserva = group.children.slice(inicio); // casco simples: sai quando o modelo 3D chega
  // luzes de posição nas pontas (acompanham o modelo quando ele chega)
  const [cima, baixo, popa] = [luzPosicao(VERMELHA, 1.5, 4.5, 0), luzPosicao(VERDE, 1.5, -3.5, 0), luzPosicao(BRANCA, 5.2, 0, 0)];
  group.add(cima, baixo, popa);
  carregarModelo('SM_Estacao', AJUSTE_OBJETOS.estacao, (modelo) => {
    cima.position.copy(pontaDe(modelo, 'y', 1));
    baixo.position.copy(pontaDe(modelo, 'y', -1));
    popa.position.copy(pontaDe(modelo, 'x', 1));
    for (const o of reserva) o.geometry.dispose();
    group.remove(...reserva);
    group.add(modelo);
  });

  // Porta traseira em −x: cone de encaixe, anel de luzes e alvo de alinhamento.
  const cone = add(new THREE.CylinderGeometry(1.1, 1.9, 1.4, 24, 1, true), trim, -rs + 0.7, 0, 0, [0, 0, Math.PI / 2]);
  cone.material = trim.clone(); cone.material.side = THREE.DoubleSide;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(new THREE.BoxGeometry(0.3, 0.3, 0.3), lightMat, -rs - 0.1, Math.cos(a) * 1.7, Math.sin(a) * 1.7);
  }
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), lightMat, -rs - 0.05, 0, 0, [0, 0, Math.PI / 2]);

  group.userData.tick = (t) => { lightMat.emissiveIntensity = 2 + 2 * (0.5 + 0.5 * Math.sin(t * 5)); };
  return group;
}
