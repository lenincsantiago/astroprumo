import * as THREE from 'three';

// Luzes de posição das missões de acoplagem: pontos que se veem no escuro e não clareiam nada (não são luzes da cena).
export const VERMELHA = 0xff3b30, VERDE = 0x30ff6a, BRANCA = 0xffffff;

export function luzPosicao(cor, x = 0, y = 0, z = 0) {
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: cor, toneMapped: false, fog: false }));
  luz.position.set(x, y, z);
  return luz;
}

// O ponto do modelo que vai mais longe no eixo ('x', 'y' ou 'z') e sentido (1 ou −1): onde a luz de ponta se apoia.
export function pontaDe(modelo, eixo, sentido) {
  const ponta = new THREE.Vector3(), v = new THREE.Vector3();
  let maior = -Infinity;
  modelo.updateMatrixWorld(true);
  modelo.traverse((o) => {
    const p = o.isMesh && o.geometry.attributes.position;
    for (let i = 0; p && i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v[eixo] * sentido > maior) { maior = v[eixo] * sentido; ponta.copy(v); }
    }
  });
  return ponta;
}
