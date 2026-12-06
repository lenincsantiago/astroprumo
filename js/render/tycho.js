import * as THREE from 'three';
import { terrainHeightAt, platformY } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { solDaPista } from '../sombra-rocha.js';
import { criarRochas, criarSombras, prepararRocha } from './rochas.js';
import { ROVER, DESTROCOS, pedrasTycho } from './tycho-ajuste.js';
import { criarTrilha } from './trilha.js';
import { NOMES_ROCHA } from './rochas-ajuste.js';

// Cenário da cratera Tycho no referencial da pista. Sem colisão: se um modelo não carregar, o jogo segue sem ele.
// altura(u, z) = altura do chão desenhado (a trilha precisa colar nele).
export function createTycho(level, altura) {
  const group = new THREE.Group();
  const R = raioDe(level), py = platformY(level);
  // ponto do chão (x, z) no referencial da pista, acompanhando a curva da Lua
  const chao = (x, z, h = terrainHeightAt(level, level.platform.angle + x / R, z / R)) => {
    const u = x / R, phi = z / R, r = R + h;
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

  group.add(criarTrilha((x, z) => chao(x, z, altura(x, z))));

  const pedras = pedrasTycho(level);
  const centro = new THREE.Vector3(0, -(R + py), 0), cima = (p) => p.clone().sub(centro).normalize();
  group.add(criarSombras(pedras, chao, cima, solDaPista(level)));
  NOMES_ROCHA.forEach((nome, qual) => carregar(nome, (m) => group.add(criarRochas(prepararRocha(m), pedras.filter((p) => p.modelo === qual), chao))));

  group.userData.tick = (t) => { luz.visible = comRover && Math.sin(t * 5) > 0; };
  return group;
}
