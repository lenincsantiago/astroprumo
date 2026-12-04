import * as THREE from 'three';
import { PHYS } from '../physics.js';
import { createFlame } from './flame.js';
import { AJUSTE_MODELO } from './lander-ajuste.js';

// Módulo lunar de formas básicas (reserva do modelo externo, ver usarModelo). Origem = centro de massa (mesmo ponto da física).
export function createLanderModel({ reducedMotion = false } = {}) {
  const group = new THREE.Group();
  const corpo = new THREE.Group(); // formas básicas; trocadas pelo modelo externo quando ele carrega
  group.add(corpo);
  const gold = new THREE.MeshStandardMaterial({ color: 0xc89b3c, roughness: 0.35, metalness: 0.85 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.5, metalness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.7, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.1, metalness: 0.9 });

  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    corpo.add(m);
    return m;
  };

  add(new THREE.CylinderGeometry(1.5, 1.7, 1.2, 8), gold, 0, -0.2, 0); // estágio de descida
  add(new THREE.CylinderGeometry(1.1, 1.3, 1.0, 10), grey, 0, 0.9, 0); // cabine
  add(new THREE.SphereGeometry(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), grey, 0, 1.4, 0); // cúpula
  add(new THREE.BoxGeometry(0.9, 0.35, 0.3), glass, 0, 1.0, 1.05); // janela
  // Porta de acoplagem no nariz (a 2,3 m do centro, como em js/docking.js): anel azul e cone de encaixe.
  const portaMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x6fd6ff, emissiveIntensity: 1.6 });
  add(new THREE.TorusGeometry(0.5, 0.07, 8, 20), portaMat, 0, 2.15, 0, [Math.PI / 2, 0, 0]);
  add(new THREE.CylinderGeometry(0.28, 0.5, 0.3, 16, 1, true), dark, 0, 2.05, 0);
  add(new THREE.ConeGeometry(0.7, 0.8, 14, 1, true), dark, 0, -1.2, 0).rotation.x = Math.PI; // bocal

  // Pernas: do corpo até o pé (±footX, -footY); quatro pernas, pés em z = ±0.9
  const legMat = new THREE.MeshStandardMaterial({ color: 0xb0b4ba, roughness: 0.5, metalness: 0.7 });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x8d9299, roughness: 0.6, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = new THREE.Vector3(sx * 0.9, -0.55, sz * 0.5);
      const b = new THREE.Vector3(sx * PHYS.footX, -PHYS.footY + 0.1, sz * 0.9);
      const len = a.distanceTo(b);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 6), legMat);
      leg.position.copy(a).add(b).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      leg.castShadow = true;
      corpo.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.1, 12), footMat);
      foot.position.set(b.x, -PHYS.footY + 0.05, b.z);
      foot.castShadow = true;
      corpo.add(foot);
    }
  }

  const flame = createFlame({ reducedMotion });
  flame.mesh.position.set(0, -1.55, 0);
  group.add(flame.mesh);

  // Se o arquivo não carregar (rede, CDN), o jogo segue com as formas básicas.
  async function usarModelo() {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const { scene } = await new GLTFLoader().loadAsync('assets/modelos/SM_Modulo.gltf');
      scene.scale.setScalar(AJUSTE_MODELO.escala);
      scene.position.y = AJUSTE_MODELO.y;
      scene.rotation.y = AJUSTE_MODELO.giroY;
      scene.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      group.remove(corpo);
      group.add(scene);
    } catch (e) {
      console.warn('Modelo 3D do módulo não carregou; usando o simples.', e);
    }
  }

  return { group, flame, usarModelo };
}
