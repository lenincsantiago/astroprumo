import * as THREE from 'three';
import { createLanderModel } from './lander.js';
import { AJUSTE_OBJETOS } from './objetos-ajuste.js';
import { carregarModelo } from './modelo.js';

// Farol de emergência e módulo caído (missão de resgate noturno), no referencial local do alvo
// (x = tangente, y = para cima, z = para fora do plano). Tudo dentro do campo plano em volta do farol, mas
// FORA do plano de voo (z = 0, onde o módulo pousa): o poste fica em z = -6 e nada atravessa o módulo.
// group.userData.tick(tempo) pulsa a luz do farol.
export function createFarol(raio = 2000, zona = 50) {
  const group = new THREE.Group();
  const Z0 = -6; // o poste e o anel ficam atrás do plano de voo
  const sag = (x, z) => (x * x + z * z) / (2 * raio); // a Lua é curva: o chão cai longe do centro
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d96a3, roughness: 0.5, metalness: 0.6 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x9fe0ff, emissiveIntensity: 4 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 12, 8), steel);
  pole.position.set(0, 6, Z0);
  pole.castShadow = true;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), lampMat);
  lamp.position.set(0, 12.4, Z0);
  group.add(pole, lamp);
  carregarModelo('SM_Farol', AJUSTE_OBJETOS.farol, (modelo) => {
    modelo.position.z = Z0;
    pole.geometry.dispose();
    group.remove(pole);
    lamp.scale.setScalar(0.6); // a luz continua em código, dentro da lente do modelo
    lamp.position.y = 12.3;
    group.add(modelo);
  });

  // Anel de luzes baixas em volta do poste: mostra a área de pouso (raio ~6 m).
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x6fd6ff, emissiveIntensity: 3 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 6, z = Z0 + Math.sin(a) * 6;
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), ringMat);
    l.position.set(x, 0.25 - sag(x, z), z);
    group.add(l);
  }

  // Clarão do farol: visível de longe (até o horizonte da Lua) para o jogador achá-lo no escuro.
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(159,224,255,0.6)'); gr.addColorStop(1, 'rgba(159,224,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const flareMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const flare = new THREE.Sprite(flareMat);
  flare.scale.set(40, 40, 1);
  flare.position.set(0, 12.4, Z0);
  const onde = new THREE.Vector3();
  flare.onBeforeRender = (_r, _s, camera) => { // de perto o clarão encolhe, para o farol aparecer
    const t = Math.min(40, Math.max(6, 0.14 * camera.position.distanceTo(flare.getWorldPosition(onde))));
    flare.scale.set(t, t, 1);
  };
  group.add(flare);

  // Luz do farol sobre o terreno em volta.
  const glow = new THREE.PointLight(0x9fe0ff, 0, 90, 2);
  glow.position.set(0, 13, Z0);
  group.add(glow);

  // Módulo caído: o mesmo modelo do módulo, escurecido, tombado e semi-enterrado.
  const wreck = createLanderModel().group;
  wreck.traverse((o) => {
    if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.4); o.material.emissive?.set(0x000000); }
  });
  wreck.position.set(11, 1.0, -10);
  wreck.rotation.set(0.25, 0.7, 0.5);
  group.add(wreck);

  // Limite do pouso (`zona` m do farol): dois marcos âmbar com feixe de luz visível de longe, em x = ±zona, e uma
  // fileira de luzes no chão em cada um (o terreno só é plano em |z| ≤ 9, por isso os marcos ficam no plano de voo).
  const zonaMat = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffa31a, emissiveIntensity: 4 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffa31a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  for (const sx of [-1, 1]) {
    const x = sx * zona;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 70, 8, 1, true), beamMat);
    beam.position.set(x, 35 - sag(x, 0), 0);
    group.add(beam);
    for (let z = -8; z <= 8; z += 2) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), zonaMat);
      l.position.set(x, 0.25 - sag(x, z), z);
      group.add(l);
    }
  }

  group.userData.tick = (t) => {
    const pulso = 0.5 + 0.5 * Math.sin(t * 3);
    lampMat.emissiveIntensity = 2.5 + 3 * pulso;
    glow.intensity = 500 + 900 * pulso;
    flareMat.opacity = 0.55 + 0.45 * pulso;
  };
  return group;
}
