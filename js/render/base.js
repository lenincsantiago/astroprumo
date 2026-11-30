import * as THREE from 'three';
import { BASE_ZONE } from '../terrain.js';

// Base espacial pequena, no referencial local da pista (x = tangente, y = para cima, z = para fora do plano).
// Ocupa BASE_ZONE (atrás da pista). Retorna um Group; group.userData.tick(tempo) pisca a luz da antena.
export function createBase(raio = 2000) {
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.5, metalness: 0.3 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x8d96a3, roughness: 0.6, metalness: 0.5 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x1b2a55, roughness: 0.3, metalness: 0.7 });
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x332a1a, emissive: 0xffd9a0, emissiveIntensity: 1.6 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x6fd6ff, emissiveIntensity: 2.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x300808, emissive: 0xff2a2a, emissiveIntensity: 3 });

  const add = (geo, mat, x, y, z, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y - (x * x + z * z) / (2 * raio), z); // a Lua é curva: o chão cai (x²+z²)/2R longe da pista
    if (rot) m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Três módulos deitados (ao longo de x) ligados por tubos, com janelas acesas.
  const zMod = -30;
  for (const x of [-18, 0, 18]) {
    add(new THREE.CylinderGeometry(4, 4, 12, 20), hull, x, 4, zMod, [0, 0, Math.PI / 2]);
    for (const dx of [-3, 0, 3]) add(new THREE.BoxGeometry(1.4, 0.9, 0.2), windowMat, x + dx, 5.2, zMod + 3.9);
  }
  for (const x of [-9, 9]) add(new THREE.CylinderGeometry(1.1, 1.1, 6, 12), trim, x, 3.2, zMod, [0, 0, Math.PI / 2]);

  // Cúpula de controle atrás dos módulos, ligada por um tubo.
  add(new THREE.SphereGeometry(7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hull, 0, 0, -54);
  add(new THREE.CylinderGeometry(1.1, 1.1, 10, 12), trim, 0, 2.6, -43, [Math.PI / 2, 0, 0]);
  add(new THREE.BoxGeometry(5, 1.4, 0.2), windowMat, 0, 3.4, -47.1);

  // Painéis solares inclinados sobre postes, em duas fileiras.
  for (const z of [-64, -68]) {
    for (const x of [-21, -7, 7, 21]) {
      add(new THREE.BoxGeometry(11, 0.2, 3.4), panel, x, 2.4, z, [-0.5, 0, 0]);
      add(new THREE.CylinderGeometry(0.2, 0.2, 2.4, 6), trim, x, 1.2, z);
    }
  }

  // Antena com prato e luz vermelha piscante.
  add(new THREE.CylinderGeometry(0.3, 0.45, 18, 8), trim, 24, 9, -16);
  add(new THREE.SphereGeometry(2.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), trim, 24, 13, -16, [Math.PI * 0.65, 0, 0]);
  const red = add(new THREE.SphereGeometry(0.45, 10, 8), redMat, 24, 18.4, -16);

  // Balizas azuis nos cantos da área da base (aparecem no bloom e deixam achar a base no escuro).
  const { halfWidth, zMin, zMax } = BASE_ZONE;
  for (const x of [-halfWidth + 2, halfWidth - 2]) {
    for (const z of [zMax - 3, zMin + 3]) add(new THREE.BoxGeometry(0.7, 1.6, 0.7), beaconMat, x, 0.8, z);
  }

  group.userData.tick = (t) => { red.visible = Math.sin(t * 4) > -0.3; };
  return group;
}
