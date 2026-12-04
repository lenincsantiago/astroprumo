import * as THREE from 'three';
import { terrainHeightAt, platformY } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { ROVER, DESTROCOS, pedrasTycho } from './tycho-ajuste.js';

// Cenário da cratera Tycho no referencial da pista. Sem colisão: se um modelo não carregar, o jogo segue sem ele.
export function createTycho(level) {
  const group = new THREE.Group();
  const R = raioDe(level), py = platformY(level);
  // ponto do chão (x, z) no referencial da pista, acompanhando a curva da Lua
  const chao = (x, z) => {
    const u = x / R, phi = z / R, r = R + terrainHeightAt(level, level.platform.angle + u, phi);
    return new THREE.Vector3(r * Math.sin(u) * Math.cos(phi), r * Math.cos(u) * Math.cos(phi) - (R + py), r * Math.sin(phi));
  };
  async function carregar(nome, usar) {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const { scene } = await new GLTFLoader().loadAsync(`assets/modelos/${nome}.gltf`);
      scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      usar(scene);
    } catch (e) {
      console.warn(`Modelo ${nome} não carregou.`, e);
    }
  }
  // Escala pela largura, gira, tomba e apoia o ponto mais baixo um pouco enterrado no chão.
  const apoiar = (modelo, { x, z, tamanho, giro, tomba }) => {
    modelo.scale.setScalar(tamanho);
    modelo.rotation.set(0, giro, tomba);
    const caixa = new THREE.Box3().setFromObject(modelo, true);
    modelo.position.set(x, chao(x, z).y - caixa.min.y - 0.15, z);
    group.add(modelo);
  };

  const luzMat = new THREE.MeshStandardMaterial({ color: 0x302008, emissive: 0xffb020, emissiveIntensity: 3 });
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), luzMat);
  luz.visible = false;
  group.add(luz);
  let comRover = false;
  carregar('SM_Rover', (m) => {
    apoiar(m, ROVER);
    const caixa = new THREE.Box3().setFromObject(m, true);
    luz.position.set(ROVER.x, caixa.max.y + 0.25, ROVER.z); // sobre o mastro, para achar o rover no escuro
    comRover = true;
  });
  carregar('SM_Destrocos', (m) => apoiar(m, DESTROCOS));

  const pedras = pedrasTycho(level);
  ['SM_RochaA', 'SM_RochaB'].forEach((nome, qual) => carregar(nome, (m) => {
    const malha = m.getObjectByProperty('isMesh', true);
    const minhas = pedras.filter((p) => p.modelo === qual);
    const inst = new THREE.InstancedMesh(malha.geometry, malha.material, minhas.length);
    inst.receiveShadow = true; // sem projetar sombra: quase todas ficam fora do alcance dela e custariam o dobro
    const o = new THREE.Object3D();
    minhas.forEach((p, i) => {
      o.position.copy(chao(p.x, p.z));
      o.position.y += 0.15 * p.tam; // parte de baixo enterrada
      o.rotation.set(0, p.giro, 0);
      o.scale.setScalar(p.tam);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    inst.computeBoundingSphere();
    group.add(inst);
  }));

  group.userData.tick = (t) => { luz.visible = comRover && Math.sin(t * 5) > 0; };
  return group;
}
