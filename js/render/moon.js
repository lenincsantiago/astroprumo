import * as THREE from 'three';
import { createBase } from './base.js';
import { createFarol } from './farol.js';
import { createTycho } from './tycho.js';
import { createRochasLua } from './rochas-lua.js';
import { materialSoloLua, materialSoloMarte, materialGeloEuropa, materialSoloBennu } from './solo-lua.js';
import { areiaEm, lavaEm } from '../marte.js';
import { giroMapa } from './mapa-lua.js';
import { makeMapaEuropa } from './mapa-europa.js';
import { repartirIndices, normaisEmPassos } from '../pedacos.js';
import { objetivoDe } from '../missions.js';
import { wrapAngle, FUNDO, terrainHeightAt, platformY, colunasMalha, linhasMalha, bigCraters, temBase, PAD_HALF_DEPTH, BASE_ZONE } from '../terrain.js';
import { raioDe, bodyOf, semChao } from '../bodies.js';
import { faixaEm, paredeEm } from '../europa.js';
import { createOceano } from './oceano.js';
import { createBroca } from './broca.js';
import { createSombraRelevo } from './sombra-relevo.js';

// Textura procedural do terreno dos outros mundos, no tom de cada um (corTerreno RGB): ruído e crateras pequenas;
// em Bennu, pedregulhos. Europa fica sem crateras: as rachaduras vêm de makeRachaduras.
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
  const crateras = mundo === 'europa' ? 0 : mundo === 'bennu' ? 20 : 46; // Europa quase não tem crateras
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

// Máscara das rachaduras finas de Europa: linhas brancas esfumadas sobre preto; o material as tinge nas fotos de gelo.
function makeRachaduras(size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), rnd = sorteio(4211);
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    let x = rnd() * size, y = rnd() * size, a = rnd() * Math.PI * 2;
    const pontos = [[x, y]];
    for (let j = 0; j < 18; j++) { a += (rnd() - 0.5) * 0.55; x += Math.cos(a) * 28; y += Math.sin(a) * 28; pontos.push([x, y]); }
    const largura = 2 + rnd() ** 2 * 12;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { // repete nas bordas: ladrilho sem emenda
      g.beginPath();
      for (const [px, py] of pontos) g.lineTo(px + dx, py + dy);
      g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = largura * 3; g.stroke(); // halo
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = largura; g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Por vértice: x = quanto é marrom (cristas), y = paredão de placa.
function* marcarGelo(geo, level) {
  const p = geo.attributes.position, v = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const theta = Math.atan2(x, y), phi = Math.asin(z / Math.hypot(x, y, z));
    v[i * 2] = faixaEm(level, theta, phi);
    v[i * 2 + 1] = paredeEm(level, theta, phi);
    if (i % 4000 === 3999) yield;
  }
  geo.setAttribute('gelo2', new THREE.BufferAttribute(v, 2));
}

// Por vértice em Marte: x = rocha exposta (onde o chão é íngreme), y = areia das dunas, z = lava escura.
function* marcarMarte(geo, level) {
  const p = geo.attributes.position, n = geo.attributes.normal, v = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y, z);
    const theta = Math.atan2(x, y), phi = Math.asin(z / r);
    const ingreme = 1 - (x * n.getX(i) + y * n.getY(i) + z * n.getZ(i)) / r; // 0 = plano
    v[i * 3] = Math.min(1, Math.max(0, (ingreme - 0.03) / 0.16));
    v[i * 3 + 1] = areiaEm(level, theta, phi);
    v[i * 3 + 2] = lavaEm(level, theta, phi);
    if (i % 4000 === 3999) yield;
  }
  geo.setAttribute('marte2', new THREE.BufferAttribute(v, 3));
}

// O chão vai em pedaços (faixas de colunas), e o que está fora da tela ou atrás do horizonte não é desenhado.
// Os pedaços dividem os mesmos vértices (as normais já calculadas não deixam emenda); cada um tem seu índice.
// Em faixas de colunas (n) e de linhas (m): faixas só de colunas são compridas de polo a polo e quase nunca saem do quadro.
// Marte tem o triplo da volta da Lua; Lua e Europa também ganham, porque a malha inteira era desenhada sempre.
function* emPedacos(malha, cols, n = 64, m = 1) {
  const geo = malha.geometry, p = geo.attributes.position;
  const grupo = new THREE.Group(), ponto = new THREE.Vector3(), caixa = new THREE.Box3();
  for (const meu of repartirIndices(geo.index.array, cols, n, m)) {
    const g = new THREE.BufferGeometry();
    for (const [nome, a] of Object.entries(geo.attributes)) g.setAttribute(nome, a);
    g.setIndex(new THREE.BufferAttribute(meu, 1));
    caixa.makeEmpty();
    for (const i of meu) caixa.expandByPoint(ponto.fromBufferAttribute(p, i));
    g.boundingSphere = caixa.getBoundingSphere(new THREE.Sphere()); // a automática usaria todos os vértices do planeta
    const m = new THREE.Mesh(g, malha.material);
    m.receiveShadow = true;
    grupo.add(m);
    yield;
  }
  return grupo;
}

// Sorteio com semente fixa: a Lua é a mesma em toda partida.
function sorteio(semente) {
  let a = semente;
  return () => { a = (a * 48271) % 2147483647; return a / 2147483647; };
}

// Manchas grandes (mares e áreas claras) como cor por vértice: soma de ondas na posição 3D, sem emenda nem repetição.
function* pintarManchas(geo) {
  const rnd = sorteio(977);
  const ondas = Array.from({ length: 14 }, (_, i) => {
    const f = (2 * Math.PI) / (i < 7 ? 220 + rnd() * 500 : 45 + rnd() * 130);
    const u = rnd() * 2 - 1, t = rnd() * 2 * Math.PI, s = Math.sqrt(1 - u * u);
    return [f * s * Math.cos(t), f * s * Math.sin(t), f * u, rnd() * 2 * Math.PI];
  });
  const p = geo.attributes.position, cor = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let v = 0;
    for (const [a, b, c, fase] of ondas) v += Math.sin(a * p.getX(i) + b * p.getY(i) + c * p.getZ(i) + fase);
    cor.fill(Math.min(1.18, Math.max(0.68, 0.95 + v * 0.065)), i * 3, i * 3 + 3);
    if (i % 5000 === 4999) yield;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
}

// Cratera grande: parede mais escura no meio e borda clara, para o relevo aparecer mesmo com o Sol de frente.
function* pintarDegraus(geo, level) {
  const p = geo.attributes.position, cor = geo.attributes.color, R = raioDe(level);
  const { pico } = level.terrain;
  for (let i = 0; pico && i < p.count; i++) { // pico central claro (rocha exposta): sem isso ele parecia uma sombra
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = Math.hypot(R * wrapAngle(Math.atan2(x, y) - pico.angle), R * Math.asin(z / Math.hypot(x, y, z)) - pico.z) / pico.r;
    if (d < 1) { const k = 1 + 0.45 * (1 - d * d); cor.setXYZ(i, cor.getX(i) * k, cor.getY(i) * k, cor.getZ(i) * k); }
  }
  for (const c of level.terrain.craters.filter((x) => x.degraus)) {
    for (let i = 0; i < p.count; i++) {
      if (i % 10000 === 9999) yield;
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const d = Math.hypot(R * wrapAngle(Math.atan2(x, y) - c.angle), R * Math.asin(z / Math.hypot(x, y, z))) / c.r;
      if (d <= FUNDO || d >= 1.25) continue;
      const t = (d - FUNDO) / (1 - FUNDO); // 0 no pé da parede, 1 na borda
      const k = d < 1 ? 1 - 0.28 * Math.sin(Math.PI * t) + 0.28 * t ** 4 : 1 + 0.28 * (1.25 - d) / 0.25;
      cor.setXYZ(i, cor.getX(i) * k, cor.getY(i) * k, cor.getZ(i) * k);
    }
  }
}

// Crateras grandes ao fundo: borda clara e interior escuro, para aparecerem de longe mesmo com o Sol de frente.
function* pintarBordas(geo, level) {
  const p = geo.attributes.position, cor = geo.attributes.color, R = raioDe(level);
  for (const c of bigCraters(level)) {
    for (let i = 0; i < p.count; i++) {
      if (i % 10000 === 9999) yield;
      const z = p.getZ(i);
      if (Math.abs(z - R * Math.sin(c.phi)) > 1.4 * c.r) continue;
      const x = p.getX(i), y = p.getY(i);
      const d = Math.hypot(R * wrapAngle(Math.atan2(x, y) - c.angle), R * (Math.asin(z / Math.hypot(x, y, z)) - c.phi)) / c.r;
      const k = 1 + 0.65 * Math.max(0, 1 - Math.abs(d - 1) / 0.3) - 0.35 * Math.max(0, 1 - d / 0.9);
      if (k !== 1) cor.setXYZ(i, cor.getX(i) * k, cor.getY(i) * k, cor.getZ(i) * k);
    }
  }
}

// Esfera da Lua. Colunas = ao longo do plano de jogo, começando na pista (a emenda fica no lado oposto da Lua);
// linhas = latitude, com o centro na base. Posição = (R + h)·direção.
function eixosDaMalha(level, tier) {
  const half = Math.PI * raioDe(level);
  return {
    us: colunasMalha(level, tier.moonCap.lon), // metros ao longo da superfície, a partir da pista
    zs: linhasMalha(level, tier), // metros em z (latitude)
  };
}

// Altura do chão que se VÊ (interpolada nos triângulos da malha): longe da pista ela difere da fórmula,
// e um objeto posto pela fórmula flutuaria ou afundaria.
function alturaDesenhada(level, tier) {
  const { us, zs } = eixosDaMalha(level, tier), R = raioDe(level), cache = new Map();
  const h = (i, j) => { const k = j * us.length + i; let v = cache.get(k); if (v === undefined) cache.set(k, v = terrainHeightAt(level, level.platform.angle + us[i] / R, zs[j] / R)); return v; };
  const casa = (eixo, v) => { let a = 0, b = eixo.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (eixo[c] <= v) a = c; else b = c; } return a; };
  return (u, z) => {
    const i = casa(us, u), j = casa(zs, z);
    const fu = (u - us[i]) / (us[i + 1] - us[i]), fz = (z - zs[j]) / (zs[j + 1] - zs[j]);
    return fu + fz <= 1 // mesma diagonal dos triângulos de buildMoonGeometry
      ? h(i, j) + (h(i + 1, j) - h(i, j)) * fu + (h(i, j + 1) - h(i, j)) * fz
      : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - fu) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - fz);
  };
}

function* buildMoonGeometry(level, tier, azulejo) {
  const R = raioDe(level);
  const half = Math.PI * R;
  const { us, zs } = eixosDaMalha(level, tier);
  const cols = us.length, rows = zs.length;
  const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2);
  const py = platformY(level), hw = level.platform.halfWidth, M = 3; // M = folga (m) em volta da pista/base: a malha não pode passar acima da pista
  const tiles = Math.round((2 * Math.PI * R) / azulejo); // repetições inteiras da textura ao redor: sem costura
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
      uv[k * 2 + 1] = zs[j] / azulejo;
    }
    yield;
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
  yield;
  geo.setAttribute('normal', new THREE.BufferAttribute(yield* normaisEmPassos(pos, idx), 3));
  yield;
  return geo;
}

// Pista de pouso: foto (Poly Haven, CC0) de cor e relevo por mundo; faixa e luzes de borda mudam de cor também.
const ESTILO_PISTA = {
  lua: { tex: 'lua', faixa: 0xffd23f, luz: 0x2dff9a },
  marte: { tex: 'marte', faixa: 0xff8a2b, luz: 0xff5a1f },
  europa: { tex: 'europa', faixa: 0xdff2ff, luz: 0x6fd8ff },
};
const METROS_POR_REPETICAO = 8; // tamanho (m) de cada repetição da foto sobre a pista
function materialPista(estilo, largura, profundidade) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a94a4, roughness: 0.7, metalness: 0.2 }); // cor de reserva até a foto chegar
  const loader = new THREE.TextureLoader();
  const carregar = (arquivo, srgb) => loader.load(`assets/texturas/pista_${estilo.tex}_${arquivo}.jpg`, (t) => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(largura / METROS_POR_REPETICAO, profundidade / METROS_POR_REPETICAO);
    t.anisotropy = 4;
    mat.needsUpdate = true;
  });
  mat.map = carregar('diff', true);
  mat.normalMap = carregar('nor_gl', false);
  mat.color.set(0xffffff);
  return mat;
}

// Lua + pista de pouso (e, depois, a base). O Group (descartar com disposeGroup) sai em passos: cada `yield` é um ponto onde a cena
// pode devolver a vez ao navegador, para a tela não congelar enquanto o terreno é construído (js/render/scene.js).
export function* montarLua(level, tier) {
  const group = new THREE.Group();
  if (semChao(level)) return group; // espaço profundo: sem Lua, sem chão, sem pista

  const corpo = bodyOf(level);
  const lua = corpo.id === 'lua';
  const tex = lua ? null : makeMoonTexture(corpo.corTerreno, corpo.id);
  const geo = yield* buildMoonGeometry(level, tier, lua ? 90 : 40); // tamanho (m) de cada repetição da textura
  if (lua) { yield* pintarManchas(geo); yield* pintarDegraus(geo, level); yield* pintarBordas(geo, level); }
  if (corpo.id === 'europa') yield* marcarGelo(geo, level);
  if (corpo.id === 'bennu') yield* pintarManchas(geo); // manchas claras e escuras: a foto repetida não marca
  const mesh = new THREE.Mesh(geo, lua ? materialSoloLua(corpo.corTerreno, !tier.shadows, giroMapa(level)) : corpo.id === 'europa' ? materialGeloEuropa(tex, makeRachaduras(), giroMapa(level), makeMapaEuropa()) : corpo.id === 'marte' ? materialSoloMarte(tex, giroMapa(level), raioDe(level)) : materialSoloBennu(tex));
  mesh.receiveShadow = true;
  if (lua) mesh.material.defines = { ...mesh.material.defines, LUAR_TERRA: '' }; // a Terra ilumina o chão da Lua à noite
  const desenhada = alturaDesenhada(level, tier), raio = raioDe(level);
  group.userData.alturaEm = (theta, phi) => desenhada(raio * wrapAngle(theta - level.platform.angle), raio * phi); // o chão que se vê
  const { us, zs } = eixosDaMalha(level, tier);
  const relevo = createSombraRelevo(level, geo, us, zs, mesh.material); // antes de emPedacos, que reparte os atributos
  if (corpo.id === 'marte') yield* marcarMarte(geo, level);
  group.add(yield* emPedacos(mesh, colunasMalha(level, tier.moonCap.lon).length, corpo.id === 'marte' ? 64 : corpo.id === 'bennu' ? 8 : 32, corpo.id === 'bennu' ? 4 : 8));

  // Referencial local da pista: x = tangente, y = para cima, z = para fora do plano.
  const { angle, halfWidth } = level.platform;
  const py = platformY(level);
  const frame = new THREE.Group();
  const R = raioDe(level);
  frame.position.set((R + py) * Math.sin(angle), (R + py) * Math.cos(angle), 0);
  frame.rotation.z = -angle;
  group.add(frame);
  const ticks = []; // chamados pela cena a cada quadro, com o tempo e o estado do módulo
  group.userData.tick = (t, estado) => { for (const f of ticks) f(t, estado); };
  if (relevo) ticks.push(relevo.tick);
  yield;
  const rochas = createRochasLua(level, tier, alturaDesenhada(level, tier)); // em Europa, lascas de gelo
  frame.add(rochas);
  ticks.push(rochas.userData.tick);

  if (objetivoDe(level).tipo === 'escuta') { // instrumento, fenda e jatos (a pista e o resto vêm abaixo)
    const oceano = createOceano(level, tier);
    frame.add(oceano);
    group.userData.cena = oceano.userData.cena;
  }
  if (level.terrain.vulcao) { // Monte Olimpo: a broca de coleta
    const broca = createBroca(level);
    frame.add(broca);
    group.userData.cena = broca.userData.cena;
  }

  if (objetivoDe(level).tipo === 'farol') { // resgate: sem pista nem base, só o farol e o módulo caído
    const farol = createFarol(R, objetivoDe(level).raio);
    frame.add(farol);
    ticks.push(farol.userData.tick);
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

  const estilo = ESTILO_PISTA[corpo.id] ?? ESTILO_PISTA.lua;
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2, 0.8, PAD_HALF_DEPTH * 2),
    materialPista(estilo, halfWidth * 2, PAD_HALF_DEPTH * 2),
  );
  pad.position.set(0, -0.4 + 0.02, 0);
  pad.receiveShadow = true;
  frame.add(pad);

  // Faixa central e luzes de borda (emissivas: aparecem no bloom)
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 - 1, 0.02, 0.5),
    new THREE.MeshBasicMaterial({ color: estilo.faixa }),
  );
  stripe.position.set(0, 0.04, 0);
  frame.add(stripe);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x113322, emissive: estilo.luz, emissiveIntensity: 2.5 });
  for (const s of [-1, 1]) {
    for (const z of [-(PAD_HALF_DEPTH - 1), PAD_HALF_DEPTH - 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), lightMat);
      l.position.set(s * halfWidth, 0.3, z);
      frame.add(l);
    }
  }
  if (level.platform.semBase) { // cratera Tycho: no lugar da base, rover, destroços e rochas
    const cenario = createTycho(level, alturaDesenhada(level, tier));
    frame.add(cenario);
    ticks.push(cenario.userData.tick);
    return group;
  }
  if (corpo.id !== 'lua') return group; // só a Lua tem a base (Marte e Europa: apenas a pista)
  const base = createBase(R);
  frame.add(base);
  ticks.push(base.userData.tick); // luz da antena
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
