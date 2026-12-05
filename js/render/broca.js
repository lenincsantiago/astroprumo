import * as THREE from 'three';
import { terrainHeightAt, platformY } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { AJUSTE_OBJETOS } from './objetos-ajuste.js';
import { carregarModelo } from './modelo.js';

// Broca de coleta da missão 6, no referencial da pista: aparece ao lado do módulo pousado, perfura enquanto recolhe a
// lava e fica no cume depois da decolagem. Só desenho. userData.cena({ coleta, coletou, uModulo }, dt, menosMovimento).
export function createBroca(level) {
  const group = new THREE.Group();
  const R = raioDe(level), py = platformY(level), { x, z } = AJUSTE_OBJETOS.broca;
  const broca = new THREE.Group(), corpo = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, roughness: 0.5, metalness: 0.6 });
  const mastro = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 8), metal);
  mastro.position.y = 1.5;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 1.8), metal);
  base.position.y = 0.5;
  corpo.add(mastro, base); // formas simples; saem quando o modelo chega
  const luzMat = new THREE.MeshStandardMaterial({ color: 0x301808, emissive: 0xffa31a, emissiveIntensity: 3 });
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), luzMat);
  luz.position.y = 3.55;
  broca.add(corpo, luz);
  carregarModelo('SM_Broca', AJUSTE_OBJETOS.broca, (modelo) => {
    corpo.traverse((o) => o.geometry?.dispose());
    corpo.clear();
    corpo.add(modelo);
    luz.position.set(0.47, 3.5, 0.88); // sobre o motor do modelo, que não fica no centro do arquivo
  });
  broca.visible = false;
  group.add(broca);

  let tempo = 0;
  group.userData.cena = ({ coleta, coletou, uModulo }, dt, menosMovimento = false) => {
    broca.visible = Boolean(coleta) || coletou;
    if (!broca.visible) return;
    tempo += dt;
    const u = uModulo + x, chegada = coleta ? Math.min(1, coleta.t / 0.8) : 1;
    if (coleta) { // acompanha o módulo só até ele decolar; depois fica onde perfurou
      const alto = terrainHeightAt(level, level.platform.angle + u / R, z / R) - py - (u * u + z * z) / (2 * R);
      broca.position.set(u, Math.max(alto, 0), z);
    }
    broca.scale.setScalar(0.2 + 0.8 * chegada);
    corpo.position.y = coleta && !menosMovimento ? 0.03 * Math.sin(tempo * 60) : 0; // vibração da perfuração
    luzMat.emissive.set(coleta ? 0xffa31a : 0x2dff9a); // âmbar perfurando, verde com a amostra recolhida
    luzMat.emissiveIntensity = coleta ? 2 + 2 * Math.abs(Math.sin(tempo * 6)) : 3;
  };
  return group;
}
