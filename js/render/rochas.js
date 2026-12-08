import * as THREE from 'three';
import { sombraDaRocha } from '../sombra-rocha.js';

// Rochas instanciadas, no tom do solo: base um pouco mais escura, topo um pouco mais claro e uma sombra
// desenhada no chão (vale a qualquer distância, ao contrário do mapa de sombra, que só cobre perto do módulo).

export function materialSombra() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,0.85)');
  r.addColorStop(0.55, 'rgba(0,0,0,0.6)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}

// Cópia da geometria com degradê vertical em cor de vértice.
function sombrear(geo) {
  const g = geo.clone();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox, p = g.attributes.position;
  const cor = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - min.y) / (max.y - min.y);
    cor.fill(0.6 + 0.65 * t * t, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  return g;
}

// pedras: [{ x, z, tam, giro }]; chao(x, z) = ponto do chão no referencial do grupo; cima(ponto) = vertical do lugar;
// sol = direção do Sol no mesmo referencial, ou null (fase noturna).
export function criarSombras(pedras, chao, cima, sol, mat = materialSombra()) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const inst = new THREE.InstancedMesh(geo, mat, pedras.length);
  const o = new THREE.Object3D(), x = new THREE.Vector3(), z = new THREE.Vector3(), base = new THREE.Matrix4();
  // normal do chão em (px, pz), medida na largura da rocha
  const normal = (px, pz, d) => {
    const tx = chao(px + d, pz).sub(chao(px - d, pz)), tz = chao(px, pz + d).sub(chao(px, pz - d));
    return tz.cross(tx).normalize();
  };
  pedras.forEach((p, i) => {
    // do lado oposto ao Sol daquele lugar, conforme a inclinação do chão (js/sombra-rocha.js)
    const d = p.tam / 2;
    const { lado, comp, larg, desvio } = sombraDaRocha(cima(chao(p.x, p.z)).toArray(), sol, normal(p.x, p.z, d).toArray());
    const [lx, , lz] = lado ?? [1, 0, 0];
    const sx = p.x + lx * desvio * p.tam, sz = p.z + lz * desvio * p.tam;
    const n = normal(sx, sz, d); // a sombra deita na inclinação das paredes
    o.position.copy(chao(sx, sz)).addScaledVector(n, 0.2 + 0.03 * p.tam); // folga: o chão sob blocos grandes não é plano
    x.fromArray(lado ?? [1, 0, 0]).addScaledVector(n, -x.dot(n)).normalize(); // comprimento da mancha, deitado no chão
    o.quaternion.setFromRotationMatrix(base.makeBasis(x, n, z.crossVectors(x, n)));
    o.scale.set(p.tam * comp, 1, p.tam * larg);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  });
  inst.computeBoundingSphere();
  return inst;
}

const malhaDe = (modelo) => modelo.getObjectByProperty('isMesh', true);

// Forma bem simples (80 triângulos) para as rochas distantes: bola facetada e irregular.
function formaDistante(detalhe = 1) { // 0: só 20 triângulos, para o pedrisco
  const g = new THREE.IcosahedronGeometry(0.5, detalhe), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); // o fator depende só da posição: vértices repetidos continuam juntos
    v.multiplyScalar(1 + 0.28 * Math.sin(v.x * 17 + v.y * 31 + v.z * 13));
    p.setXYZ(i, v.x, v.y * 0.75, v.z);
  }
  g.computeVertexNormals();
  return sombrear(g);
}

// Cada fonte tem sua escala e origem: maior dimensão = 1, centrada, com um quarto da altura enterrado.
function normalizar(modelo) {
  modelo.updateMatrixWorld(true);
  const malha = malhaDe(modelo), g = malha.geometry.clone().applyMatrix4(malha.matrixWorld);
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()), t = g.boundingBox.getSize(new THREE.Vector3());
  const s = 1 / Math.max(t.x, t.y, t.z), h = t.y * s;
  return g.translate(-c.x, -c.y, -c.z).scale(s, s, s).translate(0, h / 4 - 0.18, 0); // 0.18: o quanto criarRochas levanta
}

// modelo: cena do GLTF de uma rocha. leve (opcional): a versão simplificada, que usa o mesmo material.
export function prepararRocha(modelo, leve) {
  const mat = malhaDe(modelo).material.clone();
  mat.vertexColors = true;
  mat.color.setRGB(2.3, 2.2, 2.05); // as fotos das rochas são ~2,5x mais escuras que a do solo: isto iguala o tom
  return { mat, geo: sombrear(normalizar(modelo)), leve: leve && sombrear(normalizar(leve)), distante: leve && formaDistante(), miuda: leve && formaDistante(0) };
}

// para = { geo, mat }; cima(ponto) (opcional): vertical do lugar, para quem está longe da pista numa esfera.
export function criarRochas({ geo, mat }, pedras, chao, cima) {
  const inst = new THREE.InstancedMesh(geo, mat, pedras.length);
  inst.receiveShadow = true; // sem projetar no mapa de sombra: custaria o dobro; a sombra é a desenhada
  const o = new THREE.Object3D(), eixo = new THREE.Vector3(0, 1, 0), giro = new THREE.Quaternion(), tom = new THREE.Color();
  pedras.forEach((p, i) => {
    o.position.copy(chao(p.x, p.z));
    const n = cima ? cima(o.position) : eixo;
    o.position.addScaledVector(n, 0.18 * p.tam + (p.sobe ?? 0)); // parte de baixo enterrada (sobe: blocos empilhados)
    o.quaternion.setFromUnitVectors(eixo, n).multiply(giro.setFromAxisAngle(eixo, p.giro));
    if (p.inclina) o.rotateX(p.inclina); // lascas de gelo tombadas
    o.scale.setScalar(p.tam);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
    if (p.tom) inst.setColorAt(i, tom.setScalar(p.tom));
  });
  inst.computeBoundingSphere();
  return inst;
}
