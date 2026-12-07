import * as THREE from 'three';
import { TERRA_RAIO, JUPITER_RAIO } from '../missions.js';
import { createCeuMarte } from './ceu-marte.js';
import { luaDeJupiter, LUAS_JUPITER } from '../ceu.js';
import { vista, NOMES } from '../planetas.js';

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

// Estrelas e, conforme o mundo, a Terra, Júpiter ou nada (corpoNoCeu). O grupo segue a câmera (update): "no infinito".
export function createSky(tier, corpoNoCeu = 'terra') {
  const group = new THREE.Group();

  // Céu real: estrelas do catálogo HYG (js/ceu.js gira o conjunto) e a Via Láctea da ESO, ambos em coordenadas equatoriais.
  const ceu = new THREE.Group();
  const px = { value: Math.min(window.devicePixelRatio || 1, tier.pixelRatio) }; // pixels da tela por pixel CSS: o tamanho das estrelas é em pixels da tela
  group.add(ceu);
  const vis = { value: 1 }; // 0 = escondido (dia com atmosfera), 1 = visível
  const visVia = { value: 1 }; // o mesmo para a Via Láctea, que na Lua some antes das estrelas
  const COR_ESTRELA = [[-0.3, 0.62, 0.72, 1], [0, 0.8, 0.86, 1], [0.6, 1, 0.96, 0.88], [1, 1, 0.82, 0.62], [1.6, 1, 0.65, 0.4]]; // índice de cor B−V → RGB
  const corDe = (ci) => {
    const t = COR_ESTRELA; let i = 0;
    while (i < t.length - 2 && ci > t[i + 1][0]) i++;
    const f = Math.min(1, Math.max(0, (ci - t[i][0]) / (t[i + 1][0] - t[i][0])));
    return [1, 2, 3].map((k) => t[i][k] + (t[i + 1][k] - t[i][k]) * f);
  };
  // Estrela firme: núcleo de ~1 px com borda curta (não desfocada); as fortes ganham um halo pequeno. aTam em pixels da tela (mínimo 2).
  const estrelas = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: { uVis: vis, uPx: px },
    vertexShader: 'attribute float aTam; attribute vec3 aCor; uniform float uPx; varying vec3 vCor; varying float vQ; void main() { vCor = aCor; vQ = aTam < 1.5 ? 1.0 : max(2.0, aTam * uPx); gl_PointSize = vQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vCor; varying float vQ; uniform float uVis; void main() { if (vQ < 1.5) { gl_FragColor = vec4(vCor, uVis);\n#include <colorspace_fragment>\n return; } float d = length(gl_PointCoord - 0.5) * vQ; float miolo = 1.0 - smoothstep(0.6, 1.1, d); float halo = 0.22 * pow(1.0 - smoothstep(0.0, vQ * 0.4, d), 3.0); gl_FragColor = vec4(vCor, max(miolo, halo) * uVis);\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  estrelas.frustumCulled = false;
  ceu.add(estrelas);
  // Catálogo binário (assets/ceu/estrelas.bin): n (u32), depois n ascensões retas (u16), n declinações (u16), n brilhos (u8) e n cores (u8),
  // ordenado do mais brilhante: as fracas saem primeiro nas qualidades menores.
  fetch('assets/ceu/estrelas.bin').then((r) => r.arrayBuffer()).then((buf) => {
    const total = new DataView(buf).getUint32(0, true), n = Math.min(tier.stars, total);
    const ra = new Uint16Array(buf, 4, total), dec = new Uint16Array(buf, 4 + 2 * total, total), mg = new Uint8Array(buf, 4 + 4 * total, total), ci = new Uint8Array(buf, 4 + 5 * total, total);
    const pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), tam = new Float32Array(n), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (ra[i] / 65536) * Math.PI * 2, d = (dec[i] / 65535) * Math.PI - Math.PI / 2, mag = mg[i] / 20 - 2;
      pos.set([Math.cos(d) * Math.cos(a) * 3000, Math.cos(d) * Math.sin(a) * 3000, Math.sin(d) * 3000], i * 3);
      const brilho = Math.min(1, 0.08 + 0.92 * Math.max(0, (8.5 - mag) / 9.9) ** 1.6); // fluxo percebido: as de brilho 8 e 9 mal aparecem
      const [r, g, b] = corDe(ci[i] / 100 - 0.4);
      c.setRGB(r * brilho, g * brilho, b * brilho, THREE.SRGBColorSpace);
      cor.set([c.r, c.g, c.b], i * 3);
      tam[i] = mag > 6.5 ? 1 : mag > 5 ? 2 : Math.min(6, 2 + (5 - mag) * 0.6); // fracas: 1 pixel exato (firme); só as mais fortes passam de 2
    }
    const g = estrelas.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCor', new THREE.BufferAttribute(cor, 3));
    g.setAttribute('aTam', new THREE.BufferAttribute(tam, 1));
  }).catch(() => {}); // sem o catálogo, fica só o fundo preto

  // A matriz equatorial→galáctica (J2000) leva uma correção medida: a foto da ESO está ~3° fora do catálogo (mediana 3,5°); o ajuste rígido
  // sobre 33 regiões deixou 0,3° (mediana). Sem ela cada estrela da foto aparecia dobrada, uma nítida e uma borrada ao lado.
  // Planetas como pontos mais fortes que as estrelas, no mesmo referencial e shader delas (só nas fases com `data`).
  const CARA_PLANETA = { venus: [8, 1, 0.97, 0.86], terra: [5, 0.72, 0.85, 1], marte: [5.5, 1, 0.66, 0.45], jupiter: [7.5, 1, 0.94, 0.84], saturno: [5.5, 0.98, 0.9, 0.68] }; // tamanho, cor
  const matPlaneta = estrelas.material.clone();
  matPlaneta.fragmentShader = matPlaneta.fragmentShader.replace('smoothstep(0.6, 1.1, d)', 'smoothstep(1.1, 1.9, d)'); // miolo maior que o das estrelas
  matPlaneta.uniforms = estrelas.material.uniforms;
  const planetas = new THREE.Points(new THREE.BufferGeometry(), matPlaneta);
  planetas.frustumCulled = false;
  planetas.visible = false;
  planetas.name = 'planetas';
  const corP = new THREE.Color();
  planetas.geometry.setAttribute('aTam', new THREE.BufferAttribute(new Float32Array(NOMES.map((n) => CARA_PLANETA[n][0])), 1));
  planetas.geometry.setAttribute('aCor', new THREE.BufferAttribute(new Float32Array(NOMES.flatMap((n) => { corP.setRGB(...CARA_PLANETA[n].slice(1), THREE.SRGBColorSpace); return [corP.r, corP.g, corP.b]; })), 3));
  planetas.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NOMES.length * 3), 3));
  ceu.add(planetas);

  // Via Láctea: imagem em coordenadas galácticas (centro da galáxia no meio, l cresce para a esquerda), lida pela direção equatorial.
  const mapa = { value: null }; // a foto, usada pela Via Láctea e pelas estrelas da faixa
  const viaLactea = new THREE.Mesh(new THREE.SphereGeometry(2990, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uMapa: mapa, uVis: visVia },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', // xyww: no fundo da cena
    fragmentShader: `varying vec3 vDir; uniform sampler2D uMapa; uniform float uVis;
      void main() {
        vec3 d = normalize(vDir);
        vec3 g = vec3(dot(vec3(-0.0002246, -0.8907694, -0.4544556), d), dot(vec3(0.4791330, -0.3989908, 0.7818170), d), dot(vec3(-0.8777423, -0.2175691, 0.4268866), d));
        vec2 uv = vec2(0.5 - atan(g.y, g.x) / 6.2831853, 0.5 + asin(clamp(g.z, -1.0, 1.0)) / 3.1415927);
        vec3 t = texture2D(uMapa, uv).rgb; // a foto é de longa exposição: menos cor e brilho, mais perto do que o olho veria
        t = mix(vec3(dot(t, vec3(0.2126, 0.7152, 0.0722))), t, 0.5);
        gl_FragColor = vec4(t * 0.5 * uVis, 1.0);
        #include <colorspace_fragment>
        // ruído de ±1 nível de tela (depois da conversão de cor): quebra as faixas do degradê escuro de 8 bits
        vec2 p = gl_FragCoord.xy;
        gl_FragColor.rgb += (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(p, vec2(39.3468, 11.135))) * 24634.6345) - 1.0) / 255.0;
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  viaLactea.visible = false; // até a imagem chegar
  viaLactea.renderOrder = 1000; // depois do chão: só pinta os pixels que sobram (antes pintava a tela toda e o chão cobria)
  viaLactea.frustumCulled = false;
  new THREE.TextureLoader().load('assets/ceu/via-lactea.webp', (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    mapa.value = t; viaLactea.visible = true;
    estrelasDaFaixa(t.image, tier.estrelasFaixa);
  });
  // A foto (2048x1024, suavizada) só dá a luz difusa e a poeira: esticada na tela, qualquer estrela dentro dela borraria. As estrelas da
  // faixa são pontos de 1 pixel sorteados onde a foto é mais clara (mais estrelas onde a faixa brilha). O sorteio usa a soma acumulada
  // do brilho (sem rejeitar tentativas), então 250 mil estrelas saem em poucas dezenas de ms. O catálogo (mag ≤ 9) fica nas posições reais.
  async function estrelasDaFaixa(imagem, n) {
    const W = 1024, H = 512, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high'; cx.drawImage(imagem, 0, 0, W, H);
    const dados = cx.getImageData(0, 0, W, H).data, soma = new Float64Array(W * H);
    let acc = 0;
    for (let y = 0; y < H; y++) {
      const peso = Math.cos((0.5 - (y + 0.5) / H) * Math.PI); // área da célula: encolhe perto dos polos
      for (let x = 0; x < W; x++) {
        const i = y * W + x, lum = (0.2126 * dados[i * 4] + 0.7152 * dados[i * 4 + 1] + 0.0722 * dados[i * 4 + 2]) / 255;
        acc += (lum ** 1.6 + 0.002) * peso;
        soma[i] = acc;
      }
    }
    let semente = 20261206; // sempre o mesmo céu
    const rnd = () => { semente = (semente + 0x6d2b79f5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const M = [[-0.0002246, -0.8907694, -0.4544556], [0.4791330, -0.3989908, 0.7818170], [-0.8777423, -0.2175691, 0.4268866]]; // a mesma do shader
    const lut = Array.from({ length: 64 }, (_, k) => corDe(-0.05 + (k / 63) * 0.95)); // cores sem alocar uma lista por estrela
    const pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), tam = new Float32Array(n).fill(1), c = new THREE.Color();
    const lutLinear = lut.map(([r, g, b]) => { c.setRGB(r, g, b, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; });
    for (let k = 0; k < n; k++) {
      if (k % 30000 === 29999) await new Promise((ok) => setTimeout(ok)); // em fatias: o jogo não trava enquanto as estrelas nascem
      const alvo = rnd() * acc;
      let lo = 0, hi = W * H - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (soma[m] < alvo) lo = m + 1; else hi = m; }
      const col = lo % W, lin = (lo / W) | 0;
      const l = (0.5 - (col + rnd()) / W) * Math.PI * 2, b = (0.5 - (lin + rnd()) / H) * Math.PI; // dentro da célula
      const gx = Math.cos(b) * Math.cos(l), gy = Math.cos(b) * Math.sin(l), gz = Math.sin(b); // direção na foto → equatorial (rotação: inversa = transposta)
      pos[k * 3] = (M[0][0] * gx + M[1][0] * gy + M[2][0] * gz) * 3000;
      pos[k * 3 + 1] = (M[0][1] * gx + M[1][1] * gy + M[2][1] * gz) * 3000;
      pos[k * 3 + 2] = (M[0][2] * gx + M[1][2] * gy + M[2][2] * gz) * 3000;
      const r4 = rnd() ** 4, br = 0.04 + 0.2 * r4, cl = lutLinear[(rnd() * 64) | 0];
      // o brilho vai como valor de tela (sRGB): converte o fator para linear
      const f = br ** 2.2;
      cor[k * 3] = cl[0] * f; cor[k * 3 + 1] = cl[1] * f; cor[k * 3 + 2] = cl[2] * f;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aCor', new THREE.BufferAttribute(cor, 3));
    geo.setAttribute('aTam', new THREE.BufferAttribute(tam, 1));
    const pts = new THREE.Points(geo, estrelas.material);
    pts.frustumCulled = false;
    ceu.add(pts);
  }
  ceu.add(viaLactea);

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(TERRA_RAIO, 48, 24),
    new THREE.MeshStandardMaterial({ map: makeEarthTexture(), roughness: 1, emissive: 0x0a2040, emissiveIntensity: 0.1, fog: false }),
  );
  new THREE.TextureLoader().load('assets/terra.jpg', (foto) => { // sem a foto, fica a pintura procedural
    foto.colorSpace = THREE.SRGBColorSpace;
    const m = earth.material;
    m.map = m.emissiveMap = foto;
    m.emissive.set(0xffffff);
    m.color.setScalar(1.9); // a Terra é muito mais clara que o chão da Lua: o lado de dia brilha
    m.emissiveIntensity = 0.04; // brilho mínimo: o Sol faz o dia e a noite da Terra (a fase dela vista da Lua)
    m.needsUpdate = true;
  });
  group.add(earth);

  // Júpiter: mapa real da Cassini (NASA). Sem o arquivo, fica uma esfera cor de areia.
  const jupiter = new THREE.Mesh(
    new THREE.SphereGeometry(JUPITER_RAIO, 64, 32),
    new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.06, fog: false }),
  );
  new THREE.TextureLoader().load('assets/jupiter.jpg', (foto) => {
    foto.colorSpace = THREE.SRGBColorSpace;
    const m = jupiter.material;
    m.map = m.emissiveMap = foto;
    m.color.set(0xffffff);
    m.needsUpdate = true;
  });
  group.add(jupiter);
  // Io, Ganimedes e Calisto: posição pela órbita real, cor e manchas pintadas por código; o Sol da cena dá a fase. Tamanho real,
  // menos Io, aumentada para aparecer como um disco ao lado de Júpiter (escolha artística).
  const AUMENTO = { io: 3.5 };
  const CARA = { io: ['#d9c05a', '#8a5a24'], ganimedes: ['#8f867a', '#c4bdb2'], calisto: ['#5a544d', '#a8a29a'] }; // fundo, manchas
  const manchas = ([fundo, mancha]) => {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 32;
    const g = cv.getContext('2d');
    g.fillStyle = fundo; g.fillRect(0, 0, 64, 32);
    g.fillStyle = mancha;
    for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 29) % 64, 3 + ((i * 17) % 27), 1 + (i % 4), 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const luas = new THREE.Group(), bola = new THREE.SphereGeometry(1, 24, 12);
  for (const [nome, cara] of Object.entries(CARA)) {
    const m = new THREE.Mesh(bola, new THREE.MeshStandardMaterial({ map: manchas(cara), roughness: 1, fog: false }));
    m.material.defines.SEM_SOMBRA_PLANETA = '';
    m.name = nome;
    luas.add(m);
  }
  luas.visible = false;
  group.add(luas);
  let orbita = null, tLuas = 0; // direção de Júpiter, eixo dele e a fase de cada lua
  const porLuas = () => {
    for (const m of luas.children) {
      const lua = LUAS_JUPITER[m.name], r = luaDeJupiter(orbita.dir, orbita.eixo, lua, orbita.fases[m.name] ?? 0, tLuas);
      const longe = r.atras ? 3300 : 2400; // Júpiter (2800 m, raio ~360) tapa a que passa por trás
      m.position.fromArray(r.dir).multiplyScalar(longe);
      m.scale.setScalar((longe * lua.raioKm * (AUMENTO[m.name] ?? 1)) / r.dist);
    }
  };
  let jupiterGiro = 0;
  const jupiterEixo = new THREE.Quaternion();
  for (const corpo of [earth, jupiter]) corpo.material.defines.SEM_SOMBRA_PLANETA = ''; // estão no céu: o planeta do chão não os tapa
  earth.visible = corpoNoCeu === 'terra';
  jupiter.visible = corpoNoCeu === 'jupiter';

  // Disco do Sol, na direção real dele, no tamanho visto de cada mundo. Forte o bastante para o brilho (bloom) da
  // qualidade alta; o planeta e o relevo o escondem pelo teste de profundidade.
  const marte = createCeuMarte(px); // céu de caramelo, Fobos, Deimos e a Terra (só na fase de Marte)
  group.add(marte.group);

  const disco = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.7, 5.2), toneMapped: false, fog: false }));
  group.add(disco);

  return {
    group,
    // direcao = vetor unitário do Sol; graus = diâmetro aparente.
    // Gira o céu real (js/ceu.js orientarCeu: matriz 3x3 por linhas) e fixa se está visível (0..1; atmosfera de dia esconde).
    setCeu(m, visibilidade = 1) {
      ceu.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(...m[0], 0, ...m[1], 0, ...m[2], 0, 0, 0, 0, 1));
      vis.value = visibilidade;
    },
    setSol(direcao, graus) {
      disco.position.copy(direcao).multiplyScalar(SOL_DIST);
      disco.scale.setScalar(SOL_DIST * Math.tan((graus * Math.PI) / 360));
    },
    update(cameraPosition, dt, altitude = 0, brilho) {
      group.position.copy(cameraPosition);
      if (brilho !== undefined) vis.value = brilho; // Lua: o clarão do chão esconde as estrelas (js/sol.js)
      const v = marte.update(cameraPosition, dt, altitude);
      if (marte.group.visible) vis.value = v; // Marte: as estrelas aparecem quando o ar fica ralo (altitude) ou o Sol se põe
      visVia.value = brilho === undefined ? vis.value : brilho ** 3; // luz difusa: o clarão a apaga bem antes das estrelas
      if (orbita) { tLuas += dt; porLuas(); }
      earth.rotateY(dt * 7.27e-5); // rotação real: uma volta em 24 h
      jupiterGiro += dt * 1.76e-4; // rotação real: uma volta em 9,9 h
      jupiter.quaternion.copy(jupiterEixo).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), jupiterGiro));
    },
    // Posição e face da Terra na fase (js/missions.js orientarTerra); null = fase sem Terra.
    setTerra(o) {
      if (!o) return;
      earth.position.fromArray(o.pos);
      const eixos = [o.eixoX, o.eixoY, o.eixoZ].map((e) => new THREE.Vector3().fromArray(e));
      earth.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...eixos));
    },
    // Lugar e eixo de Júpiter no céu de Europa (js/missions.js orientarJupiter); null = fase sem Júpiter.
    setJupiter(o, fases) {
      orbita = o && fases ? { dir: new THREE.Vector3().fromArray(o.pos).normalize().toArray(), eixo: o.eixo, fases } : null;
      luas.visible = orbita !== null;
      tLuas = 0;
      if (orbita) porLuas();
      if (!o) return;
      jupiter.position.fromArray(o.pos);
      jupiter.scale.setScalar(o.escala);
      jupiterEixo.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().fromArray(o.eixo));
      // começa com a Grande Mancha Vermelha (a 36,5% da largura do mapa) de frente, um pouco à esquerda
      const c = jupiter.position.clone().normalize().negate().applyQuaternion(jupiterEixo.clone().invert());
      jupiterGiro = Math.atan2(c.z, -c.x) - 2 * Math.PI * 0.365 - 0.35;
    },
    // Pixels da tela por pixel CSS (muda com a qualidade): o tamanho das estrelas segue.
    setPixelRatio(p) { px.value = p; },
    // Liga o céu próprio do mundo da fase (hoje só Marte).
    setMundo(lv) {
      marte.ligar(lv);
      planetas.visible = !!lv.data;
      if (!lv.data) return;
      const p = planetas.geometry.attributes.position;
      NOMES.forEach((n, i) => p.setXYZ(i, ...vista(n, 'bennu', lv.data).dir.map((c) => c * 2999)));
      p.needsUpdate = true;
    },
    // Troca o corpo visível no céu quando a fase muda de mundo.
    setCorpo(corpo) { earth.visible = corpo === 'terra'; jupiter.visible = corpo === 'jupiter'; },
  };
}
