import * as THREE from 'three';
import { createBase } from './base.js';
import { createFarol } from './farol.js';
import { objetivoDe } from '../missions.js';
import { terrainHeightAt, platformY, meshAxis, temBase, PAD_HALF_DEPTH, BASE_ZONE } from '../terrain.js';
import { raioDe, bodyOf, semChao } from '../bodies.js';

// Textura procedural do terreno, no tom do mundo (corTerreno RGB): ruído, crateras pequenas e, em Europa,
// rachaduras de gelo; em Bennu, pedregulhos.
function makeMoonTexture(corTerreno = [140, 138, 134], mundo = 'lua', size = 512) {
  const [R0, G0, B0] = corTerreno;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${R0},${G0},${B0})`;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 14000; i++) {
    const k = 0.65 + Math.random() * 0.6; // variação de brilho em torno da cor do mundo
    g.fillStyle = `rgba(${Math.min(255, R0 * k)},${Math.min(255, G0 * k)},${Math.min(255, B0 * k)},${0.06 + Math.random() * 0.14})`;
    const r = 0.6 + Math.random() * 2.4;
    g.fillRect(Math.random() * size, Math.random() * size, r, r);
  }
  const crateras = mundo === 'europa' ? 14 : mundo === 'bennu' ? 20 : 46; // o gelo tem poucas crateras
  for (let i = 0; i < crateras; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 6 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r);
    gr.addColorStop(0, 'rgba(40,40,42,0.28)');
    gr.addColorStop(0.78, 'rgba(60,60,62,0.12)');
    gr.addColorStop(0.9, 'rgba(235,235,230,0.22)');
    gr.addColorStop(1, 'rgba(235,235,230,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  if (mundo === 'europa') { // lineae: rachaduras longas, marrom-avermelhadas, sobre o gelo claro
    g.strokeStyle = 'rgba(120,80,60,0.55)'; g.lineWidth = 1.6;
    for (let i = 0; i < 26; i++) {
      let x = Math.random() * size, y = Math.random() * size, a = Math.random() * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 12; j++) { a += (Math.random() - 0.5) * 0.5; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); }
      g.stroke();
    }
  }
  if (mundo === 'bennu') { // pedregulhos escuros e claros espalhados
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * size, y = Math.random() * size, r = 1.5 + Math.random() * 6;
      g.fillStyle = Math.random() < 0.7 ? 'rgba(25,25,26,0.55)' : 'rgba(120,118,114,0.45)';
      g.beginPath(); g.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Esfera da Lua. Colunas = ao longo do plano de jogo, começando na pista (a emenda fica no lado oposto da Lua);
// linhas = latitude, com o centro na base. Posição = (R + h)·direção.
function buildMoonGeometry(level, tier) {
  const R = raioDe(level);
  const half = Math.PI * R;
  const us = meshAxis(0, -half, half, 1.5, tier.moonCap.lon, 45); // metros ao longo da superfície, a partir da pista
  const zs = meshAxis(-30, -half / 2, half / 2, 2.5, tier.moonCap.lat, 60, { from: 700, cap: tier.moonCap.latFar }); // metros em z (latitude)
  const cols = us.length, rows = zs.length;
  const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2);
  const py = platformY(level), hw = level.platform.halfWidth, M = 3; // M = folga (m) em volta da pista/base: a malha não pode passar acima da pista
  const tiles = Math.round((2 * Math.PI * R) / 40); // repetições inteiras da textura ao redor: sem costura
  for (let j = 0, k = 0; j < rows; j++) {
    const phi = zs[j] / R, cp = Math.cos(phi), sp = Math.sin(phi);
    for (let i = 0; i < cols; i++, k++) {
      const theta = level.platform.angle + us[i] / R;
      let h = terrainHeightAt(level, theta, phi);
      // Perto da pista e da base o relevo é "capado" na altura da pista: os triângulos da malha não furam a pista.
      const nearPad = Math.abs(us[i]) <= hw + M && Math.abs(zs[j]) <= PAD_HALF_DEPTH + M;
      const nearBase = temBase(level) && Math.abs(us[i]) <= BASE_ZONE.halfWidth + M && zs[j] >= BASE_ZONE.zMin - M && zs[j] <= BASE_ZONE.zMax + M;
      if (nearPad || nearBase) h = Math.min(h, py);
      const rad = R + h;
      pos[k * 3] = rad * Math.sin(theta) * cp;
      pos[k * 3 + 1] = rad * Math.cos(theta) * cp;
      pos[k * 3 + 2] = rad * sp;
      uv[k * 2] = ((us[i] + half) / (2 * half)) * tiles;
      uv[k * 2 + 1] = zs[j] / 40;
    }
  }
  // Muitos vértices (> 65 535): índices de 32 bits, senão o desenho quebra.
  const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
  for (let j = 0, q = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx.set([a, c, b, b, c, d], q); // sentido anti-horário visto de fora
      q += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

// Lua + pista de pouso (e, depois, a base). Retorna um Group (descartar com disposeGroup).
export function createMoon(level, tier) {
  const group = new THREE.Group();
  if (semChao(level)) return group; // espaço profundo: sem Lua, sem chão, sem pista

  const corpo = bodyOf(level);
  const tex = makeMoonTexture(corpo.corTerreno, corpo.id);
  const mesh = new THREE.Mesh(buildMoonGeometry(level, tier), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 }));
  mesh.receiveShadow = true;
  group.add(mesh);

  // Referencial local da pista: x = tangente, y = para cima, z = para fora do plano.
  const { angle, halfWidth } = level.platform;
  const py = platformY(level);
  const frame = new THREE.Group();
  const R = raioDe(level);
  frame.position.set((R + py) * Math.sin(angle), (R + py) * Math.cos(angle), 0);
  frame.rotation.z = -angle;
  group.add(frame);

  if (objetivoDe(level).tipo === 'farol') { // resgate: sem pista nem base, só o farol e o módulo caído
    const farol = createFarol(R, objetivoDe(level).raio);
    frame.add(farol);
    group.userData.tick = farol.userData.tick;
    return group;
  }

  if (objetivoDe(level).tipo === 'amostra') { // coleta em Bennu: sem pista nem base, só o anel do local de amostragem
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(halfWidth - 0.5, halfWidth, 48),
      new THREE.MeshStandardMaterial({ color: 0x3a1a08, emissive: 0xff8a3d, emissiveIntensity: 2.2, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    frame.add(ring);
    return group;
  }

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2, 0.8, PAD_HALF_DEPTH * 2),
    new THREE.MeshStandardMaterial({ color: 0x8a94a4, roughness: 0.55, metalness: 0.35 }),
  );
  pad.position.set(0, -0.4 + 0.02, 0);
  pad.receiveShadow = true;
  frame.add(pad);

  // Faixa central e luzes de borda (emissivas: aparecem no bloom)
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 - 1, 0.02, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }),
  );
  stripe.position.set(0, 0.04, 0);
  frame.add(stripe);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x113322, emissive: 0x2dff9a, emissiveIntensity: 2.5 });
  for (const s of [-1, 1]) {
    for (const z of [-(PAD_HALF_DEPTH - 1), PAD_HALF_DEPTH - 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), lightMat);
      l.position.set(s * halfWidth, 0.3, z);
      frame.add(l);
    }
  }
  if (corpo.id !== 'lua') return group; // só a Lua tem a base (Marte e Europa: apenas a pista)
  const base = createBase(R);
  frame.add(base);
  group.userData.tick = base.userData.tick; // a cena chama a cada quadro (luz da antena)
  return group;
}

export function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material ?? []].flat()) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}
