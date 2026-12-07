import * as THREE from 'three';
import { mulberry32 } from '../terrain.js';

// Lascas de gelo do terreno caótico: placa grossa de 5 a 7 lados, topo inclinado com as listras antigas da superfície.
// Maior dimensão = 1 e um quarto da altura enterrado, a mesma convenção das rochas (rochas.js). Menos de 30 triângulos.
function lasca(rnd) {
  const n = 5 + Math.floor(rnd() * 3), h = 0.25 + 0.3 * rnd(), achata = 0.55 + 0.45 * rnd();
  const queda = (rnd() - 0.5) * 0.4 * h, base = -h / 4 - 0.18;
  const pe = Array.from({ length: n }, (_, k) => {
    const t = ((k + 0.6 * (rnd() - 0.5)) / n) * 2 * Math.PI;
    return [0.5 * Math.cos(t), -0.5 * achata * Math.sin(t)];
  });
  const topo = pe.map(([x, z]) => [x * 0.82, base + h + 2 * queda * x + 0.12 * h * (rnd() - 0.5), z * 0.82]);
  const pos = [], uv = [], cor = [];
  const ponto = (p, u, v, c) => { pos.push(...p); uv.push(u, v); cor.push(...c); };
  const NEVE = [1, 1, 1], PAREDE = [0.74, 0.85, 0.96], PE = [0.5, 0.57, 0.66]; // paredão: gelo azulado
  const planar = (p) => ponto(p, p[0] + 0.5, p[2] + 0.5, NEVE);
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, a = [pe[k][0], base, pe[k][1]], b = [pe[j][0], base, pe[j][1]];
    planar([0, base + h, 0]); planar(topo[k]); planar(topo[j]);
    for (const [p, u, v, c] of [[a, 0, 0, PE], [b, 1, 0, PE], [topo[j], 1, h, PAREDE], [a, 0, 0, PE], [topo[j], 1, h, PAREDE], [topo[k], 0, h, PAREDE]]) ponto(p, k / n + u / n, v, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.computeVertexNormals(); // sem índice: faces planas, quinas vivas
  return g;
}

// A foto das placas com listras avermelhadas paralelas por cima (as cristas antigas, levadas junto pelo bloco).
function pintar(foto) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'), rnd = mulberry32(515);
  g.drawImage(foto, 0, 0, 512, 512);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = 'rgb(255, 252, 240)';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 14 + rnd() * 40) {
    g.fillStyle = `rgba(150, 90, 60, ${0.15 + 0.5 * rnd()})`;
    g.fillRect(0, y, 512, 3 + 9 * rnd() ** 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export async function blocosDeGelo(quantos) {
  const loader = new THREE.TextureLoader();
  const [foto, relevo] = await Promise.all(['europa_longe_diff', 'europa_nor_gl'].map((n) => loader.loadAsync(`assets/texturas/${n}.jpg`)));
  const mat = new THREE.MeshStandardMaterial({ map: pintar(foto.image), normalMap: relevo, vertexColors: true, roughness: 0.85, metalness: 0 });
  mat.color.setRGB(1.9, 1.85, 1.75); // a foto tem média ~0,45 em linear: iguala o tom do chão
  mat.emissive.set(0x0b121b); // gelo espalha a luz por dentro: o lado na sombra não fica preto
  foto.dispose();
  const rnd = mulberry32(2024);
  return Array.from({ length: quantos }, () => { const geo = lasca(rnd); return { mat, geo, leve: geo, distante: geo }; });
}
