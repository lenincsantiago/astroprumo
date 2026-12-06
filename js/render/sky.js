import * as THREE from 'three';
import { TERRA_RAIO } from '../missions.js';

const SOL_DIST = 2900; // m da câmera: logo antes das estrelas

// Textura procedural da Terra: oceano, continentes e nuvens.
function makeEarthTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size / 2;
  const g = c.getContext('2d');
  g.fillStyle = '#1d4f9c';
  g.fillRect(0, 0, c.width, c.height);
  const blob = (color, n, rMin, rMax) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const x = Math.random() * c.width, y = c.height * (0.15 + Math.random() * 0.7), r = rMin + Math.random() * (rMax - rMin);
      g.beginPath();
      g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.6), Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  };
  blob('#3f7d3a', 26, 14, 46);
  blob('#8a7a45', 12, 8, 26);
  blob('rgba(255,255,255,0.5)', 60, 8, 34);
  g.fillStyle = '#eef3f8'; // gelo nos polos
  g.fillRect(0, 0, c.width, 10);
  g.fillRect(0, c.height - 10, c.width, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Júpiter: esfera grande de bandas (laranja, creme e marrom), com a Grande Mancha Vermelha.
function makeJupiterTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size / 2;
  const g = c.getContext('2d');
  const cores = ['#d9b38c', '#b98a5e', '#e8d3b0', '#a8734a', '#d9a273', '#c79a6e', '#ead9bd', '#b27c52'];
  const h = c.height / cores.length;
  cores.forEach((cor, i) => { g.fillStyle = cor; g.fillRect(0, i * h, c.width, h + 1); });
  for (let i = 0; i < 260; i++) { // turbulência entre as bandas
    g.fillStyle = `rgba(${150 + Math.random() * 90},${110 + Math.random() * 70},${70 + Math.random() * 50},0.18)`;
    g.beginPath(); g.ellipse(Math.random() * c.width, Math.random() * c.height, 10 + Math.random() * 50, 1 + Math.random() * 4, 0, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(176,72,40,0.85)'; // Grande Mancha Vermelha
  g.beginPath(); g.ellipse(c.width * 0.62, c.height * 0.62, 38, 20, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Estrelas e, conforme o mundo, a Terra, Júpiter ou nada (corpoNoCeu). O grupo segue a câmera (update): "no infinito".
export function createSky(tier, corpoNoCeu = 'terra') {
  const group = new THREE.Group();

  const n = tier.stars;
  const p = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    p.set([s * Math.cos(a) * 3000, u * 3000, s * Math.sin(a) * 3000], i * 3);
    const b = 0.5 + Math.random() * 0.5;
    col.set([b, b, b * (0.9 + Math.random() * 0.1)], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false }));
  stars.frustumCulled = false;
  group.add(stars);

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(TERRA_RAIO, 48, 24),
    new THREE.MeshStandardMaterial({ map: makeEarthTexture(), roughness: 1, emissive: 0x0a2040, emissiveIntensity: 0.6, fog: false }),
  );
  new THREE.TextureLoader().load('assets/terra.jpg', (foto) => { // sem a foto, fica a pintura procedural
    foto.colorSpace = THREE.SRGBColorSpace;
    const m = earth.material;
    m.map = m.emissiveMap = foto;
    m.emissive.set(0xffffff);
    m.emissiveIntensity = 0.55; // brilho próprio: a Terra aparece também na missão noturna
    m.needsUpdate = true;
  });
  group.add(earth);

  const jupiter = new THREE.Mesh(
    new THREE.SphereGeometry(700, 64, 32),
    new THREE.MeshStandardMaterial({ map: makeJupiterTexture(), roughness: 1, emissive: 0x3a2412, emissiveIntensity: 0.55, fog: false }),
  );
  jupiter.position.set(-900, 700, -2400); // enorme no céu de Europa (~25° de diâmetro)
  jupiter.rotation.set(0.2, 0.5, 0.05);
  group.add(jupiter);
  for (const corpo of [earth, jupiter]) corpo.material.defines.SEM_SOMBRA_PLANETA = ''; // estão no céu: o planeta do chão não os tapa
  earth.visible = corpoNoCeu === 'terra';
  jupiter.visible = corpoNoCeu === 'jupiter';

  // Disco do Sol, na direção real dele, no tamanho visto de cada mundo. Forte o bastante para o brilho (bloom) da
  // qualidade alta; o planeta e o relevo o escondem pelo teste de profundidade.
  const disco = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.7, 5.2), toneMapped: false, fog: false }));
  group.add(disco);

  return {
    group,
    // direcao = vetor unitário do Sol; graus = diâmetro aparente.
    setSol(direcao, graus) {
      disco.position.copy(direcao).multiplyScalar(SOL_DIST);
      disco.scale.setScalar(SOL_DIST * Math.tan((graus * Math.PI) / 360));
    },
    update(cameraPosition, dt) {
      group.position.copy(cameraPosition);
      earth.rotateY(dt * 7.27e-5); // rotação real: uma volta em 24 h
      jupiter.rotation.y += dt * 0.02;
    },
    // Posição e face da Terra na fase (js/missions.js orientarTerra); null = fase sem Terra.
    setTerra(o) {
      if (!o) return;
      earth.position.fromArray(o.pos);
      const eixos = [o.eixoX, o.eixoY, o.eixoZ].map((e) => new THREE.Vector3().fromArray(e));
      earth.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...eixos));
    },
    // Troca o corpo visível no céu quando a fase muda de mundo.
    setCorpo(corpo) { earth.visible = corpo === 'terra'; jupiter.visible = corpo === 'jupiter'; },
  };
}
