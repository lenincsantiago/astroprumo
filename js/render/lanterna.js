import * as THREE from 'three';

// Lanterna do módulo: três focos (frente, esquerda, direita) com feixes visíveis. No vácuo o feixe não apareceria:
// é licença artística, para dar para ver a lanterna longe do chão.
// O grupo fica na CENA (não dentro do módulo) e apagar é intensidade 0: mudar o número de luzes recompila shaders.
const rad = (g) => (g * Math.PI) / 180;
const COR = 0xdcebff;
const INCLINA = rad(35), VT_CHEIO = 30; // o foco da frente se inclina até 35° na direção do voo (cheio a 30 m/s)
const FEIXE = 24; // comprimento (m) do feixe desenhado

function foco(intensidade, alcance, abertura) {
  const pivo = new THREE.Group(); // rotation.z = ângulo a partir de "para baixo" (positivo = direita)
  const luz = new THREE.SpotLight(COR, 0, alcance, abertura, 0.6, 1.4);
  luz.position.set(0, 0, 0);
  luz.target.position.set(0, -1, 0);
  const geo = new THREE.ConeGeometry(Math.tan(abertura) * FEIXE * 0.6, FEIXE, 24, 1, true);
  geo.translate(0, -FEIXE / 2, 0); // ponta na origem, abrindo para baixo
  const pos = geo.attributes.position, cor = new Float32Array(pos.count * 3);
  const base = new THREE.Color(COR);
  for (let i = 0; i < pos.count; i++) { // forte na ponta, some na boca (mistura aditiva: preto = nada)
    const k = pos.getY(i) > -1 ? 1 : 0;
    cor.set([base.r * k, base.g * k, base.b * k], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  const feixe = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  feixe.visible = false;
  pivo.add(luz, luz.target, feixe);
  return { pivo, luz, feixe, intensidade };
}

export function createLanterna() {
  const group = new THREE.Group();
  const frente = foco(700, 160, rad(24)), esq = foco(350, 110, rad(30)), dir = foco(350, 110, rad(30));
  esq.pivo.rotation.z = -rad(55);
  dir.pivo.rotation.z = rad(55);
  const focos = [frente, esq, dir];
  for (const f of focos) { f.pivo.position.set(0, -0.8, 0.6); group.add(f.pivo); }
  return {
    group,
    focos,
    // vt = velocidade na tangente local (m/s, positivo = direita)
    update(acesa, vt) {
      frente.pivo.rotation.z = Math.max(-1, Math.min(1, vt / VT_CHEIO)) * INCLINA;
      for (const f of focos) { f.luz.intensity = acesa ? f.intensidade : 0; f.feixe.visible = acesa; }
    },
  };
}
