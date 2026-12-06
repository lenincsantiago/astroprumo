import * as THREE from 'three';
import { pontoDaSombra, focoDaSombra, areaDaSombra, forcaDaMancha } from '../sombra-area.js';
import { terrainHeightAt, platformY } from '../terrain.js';
import { raioDe, semChao } from '../bodies.js';
import { modificadoresDe } from '../missions.js';
import { materialSombra } from './rochas.js';

const Z_PISTA = -20; // m: a área da pista fica um pouco para trás, onde estão a base, o rover e os instrumentos
const LUZ = 200; // m do centro da área até a luz
const LARGURA = 8; // m: largura da mancha do módulo

// Área da sombra real (câmera de sombra do Sol) e, sem ela (qualidade baixa), a mancha desenhada sob o módulo.
export function createSombraModulo(sun) {
  const mancha = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), materialSombra());
  mancha.visible = false;
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), base = new THREE.Matrix4();
  let meio = 45;

  const enquadrar = (cx, cy, cz, lado, s) => {
    sun.position.set(cx + s.x * LUZ, cy + s.y * LUZ, cz + s.z * LUZ);
    sun.target.position.set(cx, cy, cz);
    if (Math.abs(lado - meio) < 0.05) return;
    meio = lado;
    Object.assign(sun.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado });
    sun.shadow.camera.updateProjectionMatrix();
  };

  return {
    mancha,
    // alturaEm(theta, phi) = chão desenhado; comSombraReal = a qualidade atual tem mapa de sombra.
    update(level, state, sunDir, altitude, comSombraReal, visivel, alturaEm) {
      mancha.visible = false;
      if (semChao(level) || level.alvo) return enquadrar(state.x, state.y, 0, 45, sunDir); // órbita e espaço: segue o módulo
      const R = raioDe(level), chao = alturaEm ?? ((th, ph) => terrainHeightAt(level, th, ph));
      const sombra = pontoDaSombra([state.x, state.y, 0], sunDir.toArray(), R, chao);
      const r = R + platformY(level), a = level.platform.angle;
      const area = areaDaSombra(focoDaSombra(sombra), [r * Math.sin(a), r * Math.cos(a), Z_PISTA]);
      enquadrar(...area.centro, area.meio, sunDir);
      if (comSombraReal || !visivel || modificadoresDe(level).includes('noite')) return;

      const [px, py, pz] = sombra.p, l = Math.hypot(px, py, pz);
      const th = Math.atan2(px, py), ph = Math.asin(pz / l);
      y.set(px / l, py / l, pz / l);
      const forca = forcaDaMancha(altitude, y.dot(sunDir), sombra.t);
      if (forca <= 0) return;
      // normal do chão, para a mancha deitar na inclinação
      const em = (t, f) => { const q = R + chao(t, f); return new THREE.Vector3(q * Math.sin(t) * Math.cos(f), q * Math.cos(t) * Math.cos(f), q * Math.sin(f)); };
      const d = LARGURA / 2 / R;
      const tx = em(th + d, ph).sub(em(th - d, ph)), tz = em(th, ph + d).sub(em(th, ph - d));
      y.crossVectors(tx, tz).normalize();
      if (y.x * px + y.y * py + y.z * pz < 0) y.negate();
      x.copy(sunDir).multiplyScalar(-1).addScaledVector(y, sunDir.dot(y)).normalize(); // alongada para longe do Sol
      mancha.position.copy(em(th, ph)).addScaledVector(y, 0.3);
      mancha.quaternion.setFromRotationMatrix(base.makeBasis(x, y, z.crossVectors(x, y)));
      mancha.scale.set(LARGURA * 1.4, 1, LARGURA);
      mancha.material.opacity = forca;
      mancha.visible = true;
    },
  };
}
