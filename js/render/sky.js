import * as THREE from 'three';
import { TERRA_RAIO, JUPITER_RAIO } from '../missions.js';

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
  group.add(ceu);
  const vis = { value: 1 }; // 0 = escondido (dia com atmosfera), 1 = visível
  const COR_ESTRELA = [[-0.3, 0.62, 0.72, 1], [0, 0.8, 0.86, 1], [0.6, 1, 0.96, 0.88], [1, 1, 0.82, 0.62], [1.6, 1, 0.65, 0.4]]; // índice de cor B−V → RGB
  const corDe = (ci) => {
    const t = COR_ESTRELA; let i = 0;
    while (i < t.length - 2 && ci > t[i + 1][0]) i++;
    const f = Math.min(1, Math.max(0, (ci - t[i][0]) / (t[i + 1][0] - t[i][0])));
    return [1, 2, 3].map((k) => t[i][k] + (t[i + 1][k] - t[i][k]) * f);
  };
  const estrelas = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    uniforms: { uVis: vis, uPx: { value: tier.pixelRatio } },
    vertexShader: 'attribute float aTam; attribute vec3 aCor; uniform float uPx; varying vec3 vCor; void main() { vCor = aCor; gl_PointSize = aTam * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vCor; uniform float uVis; void main() { float a = smoothstep(1.0, 0.2, length(gl_PointCoord - 0.5) * 2.0) * uVis; gl_FragColor = vec4(vCor, a);\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  estrelas.frustumCulled = false;
  ceu.add(estrelas);
  fetch('assets/ceu/estrelas.json').then((r) => r.json()).then((lista) => {
    const n = Math.min(tier.stars, lista.length); // ordenadas da mais brilhante: as fracas saem primeiro
    const pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), tam = new Float32Array(n), c = new THREE.Color();
    lista.slice(0, n).forEach(([ra, dec, mag, ci], i) => {
      pos.set([Math.cos(dec) * Math.cos(ra) * 3000, Math.cos(dec) * Math.sin(ra) * 3000, Math.sin(dec) * 3000], i * 3);
      const brilho = Math.min(1, Math.max(0.25, 0.25 + (0.75 * (6 - mag)) / 6.5));
      const [r, g, b] = corDe(ci);
      c.setRGB(r * brilho, g * brilho, b * brilho, THREE.SRGBColorSpace);
      cor.set([c.r, c.g, c.b], i * 3);
      tam[i] = Math.min(4.5, Math.max(1.3, 1 + (6 - mag) * 0.32));
    });
    const g = estrelas.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCor', new THREE.BufferAttribute(cor, 3));
    g.setAttribute('aTam', new THREE.BufferAttribute(tam, 1));
  }).catch(() => {}); // sem o catálogo, fica só o fundo preto

  // Via Láctea: imagem em coordenadas galácticas (centro da galáxia no meio, l cresce para a esquerda), lida pela direção equatorial.
  const viaLactea = new THREE.Mesh(new THREE.SphereGeometry(2990, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uMapa: { value: null }, uVis: vis },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform sampler2D uMapa; uniform float uVis;
      void main() {
        vec3 d = normalize(vDir);
        vec3 g = vec3(dot(vec3(-0.0548755604, -0.8734370902, -0.4838350155), d), dot(vec3(0.4941094279, -0.4448296300, 0.7469822445), d), dot(vec3(-0.8676661490, -0.1980763734, 0.4559837762), d));
        vec2 uv = vec2(0.5 - atan(g.y, g.x) / 6.2831853, 0.5 + asin(clamp(g.z, -1.0, 1.0)) / 3.1415927);
        gl_FragColor = vec4(texture2D(uMapa, uv).rgb * 1.0 * uVis, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
  }));
  viaLactea.visible = false; // até a imagem chegar
  viaLactea.renderOrder = -10;
  viaLactea.frustumCulled = false;
  new THREE.TextureLoader().load('assets/ceu/via-lactea.jpg', (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    viaLactea.material.uniforms.uMapa.value = t; viaLactea.visible = true;
  });
  ceu.add(viaLactea);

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
  let jupiterGiro = 0;
  const jupiterEixo = new THREE.Quaternion();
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
    // Gira o céu real (js/ceu.js orientarCeu: matriz 3x3 por linhas) e fixa se está visível (0..1; atmosfera de dia esconde).
    setCeu(m, visibilidade = 1) {
      ceu.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(...m[0], 0, ...m[1], 0, ...m[2], 0, 0, 0, 0, 1));
      vis.value = visibilidade;
    },
    setSol(direcao, graus) {
      disco.position.copy(direcao).multiplyScalar(SOL_DIST);
      disco.scale.setScalar(SOL_DIST * Math.tan((graus * Math.PI) / 360));
    },
    update(cameraPosition, dt) {
      group.position.copy(cameraPosition);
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
    setJupiter(o) {
      if (!o) return;
      jupiter.position.fromArray(o.pos);
      jupiter.scale.setScalar(o.escala);
      jupiterEixo.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().fromArray(o.eixo));
    },
    // Troca o corpo visível no céu quando a fase muda de mundo.
    setCorpo(corpo) { earth.visible = corpo === 'terra'; jupiter.visible = corpo === 'jupiter'; },
  };
}
