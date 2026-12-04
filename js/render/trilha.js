import * as THREE from 'three';
import { pontosDaTrilha, BITOLA, LARGURA_PNEU } from './tycho-ajuste.js';

// Marcas de pneu coladas no chão. A textura multiplica a cor do solo (cinza 0,5 = sem mudança),
// por isso acompanha qualquer tom e luz do chão. Foto: moon_track_03, do Poly Haven (CC0).
const COMPRIMENTO = LARGURA_PNEU * 7.33; // m cobertos por uma repetição da foto (proporção do recorte)
const COLUNAS = [[0, 0], [0.12, 1], [0.5, 1], [0.88, 1], [1, 0]]; // [posição na largura, força]: bordas suaves

// chao(x, z) = ponto do chão no referencial da pista.
export function criarTrilha(chao) {
  const pontos = pontosDaTrilha(0.5), total = pontos.at(-1).s;
  const pos = [], uv = [], forca = [], idx = [];
  for (const lado of [-1, 1]) {
    const base = pos.length / 3;
    pontos.forEach((p) => {
      for (const [c, f] of COLUNAS) {
        const d = lado * BITOLA / 2 + (c - 0.5) * LARGURA_PNEU; // positivo = à direita de quem anda
        const v = chao(p.x - p.dz * d, p.z + p.dx * d);
        pos.push(v.x, v.y + 0.07, v.z);
        uv.push(c, p.s / COMPRIMENTO);
        forca.push(f * Math.min(1, p.s / 20)); // some no começo, ao longe
      }
    });
    for (let i = 0; i < pontos.length - 1 && total; i++) {
      for (let k = 0; k < COLUNAS.length - 1; k++) {
        const a = base + i * COLUNAS.length + k, b = a + 1, c = a + COLUNAS.length, e = c + 1;
        idx.push(a, b, c, b, e, c);
      }
    }
  }
  // no shader: o solo pisado fica mais escuro (0,33) e as ranhuras ganham contraste, para se verem do alto
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('forca', new THREE.Float32BufferAttribute(forca, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { foto: { value: null } },
    vertexShader: 'attribute float forca; varying vec2 vUv; varying float vForca; void main() { vUv = uv; vForca = forca; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D foto; varying vec2 vUv; varying float vForca; void main() { vec3 marca = (texture2D(foto, vUv).rgb - 0.42) * 1.6 + 0.33; gl_FragColor = vec4(mix(vec3(0.5), marca, vForca), 1.0); }',
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, // 2 × foto × solo
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false; // sem a foto, a faixa escureceria o chão
  const foto = new THREE.TextureLoader().load('assets/texturas/lua_trilha.jpg', () => { mesh.visible = true; }, undefined,
    (e) => console.warn('Marca de pneu não carregou.', e));
  foto.wrapT = THREE.RepeatWrapping;
  foto.anisotropy = 8;
  mat.uniforms.foto.value = foto;
  mat.addEventListener('dispose', () => foto.dispose()); // fica nos uniforms, fora do alcance de disposeGroup
  return mesh;
}
