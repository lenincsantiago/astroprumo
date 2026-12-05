import * as THREE from 'three';
import { intensidadeDoFoco, DECAIMENTO } from '../lanterna.js';

// Lanterna do módulo: três focos (frente, esquerda, direita) que só aparecem no chão, sem feixe desenhado.
// O grupo fica na CENA (não dentro do módulo) e apagar é intensidade 0: mudar o número de luzes recompila shaders.
const rad = (g) => (g * Math.PI) / 180;
const COR = 0xdcebff;
const INCLINA = rad(35), VT_CHEIO = 30; // o foco da frente se inclina até 35° na direção do voo (cheio a 30 m/s)
const LADO = rad(55);

function foco(alcance, abertura) {
  const pivo = new THREE.Group(); // rotation.z = ângulo a partir de "para baixo" (positivo = direita)
  const luz = new THREE.SpotLight(COR, 0, alcance, abertura, 0.6, DECAIMENTO);
  luz.position.set(0, 0, 0);
  luz.target.position.set(0, -1, 0);
  pivo.add(luz, luz.target);
  return { pivo, luz };
}

export function createLanterna() {
  const group = new THREE.Group();
  const frente = foco(700, rad(24)), esq = foco(900, rad(30)), dir = foco(900, rad(30)); // os lados batem em diagonal
  esq.pivo.rotation.z = -LADO;
  dir.pivo.rotation.z = LADO;
  const focos = [frente, esq, dir];
  for (const f of focos) { f.pivo.position.set(0, -0.8, 0.6); group.add(f.pivo); }
  return {
    group,
    // vt = velocidade na tangente local (m/s, positivo = direita); alt = altitude sobre o chão (m)
    update(acesa, vt, alt) {
      frente.pivo.rotation.z = Math.max(-1, Math.min(1, vt / VT_CHEIO)) * INCLINA;
      for (const f of focos) f.luz.intensity = acesa ? intensidadeDoFoco(alt, Math.cos(f.pivo.rotation.z)) : 0;
    },
  };
}
