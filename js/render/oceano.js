import * as THREE from 'three';
import { terrainHeightAt, platformY } from '../terrain.js';
import { raioDe, bodyOf } from '../bodies.js';
import { fendaZ } from '../europa.js';
import { lerFenda, lancamento, tempoDeVoo, NASCE_ATE, VAO } from '../som-oceano.js';
import { blocosDeGelo } from './blocos-gelo.js';

// Espetáculo da missão "O som do oceano", no referencial da pista: instrumento cravado no gelo, fenda que se abre
// em pedaços, gêiseres de água que congela e o rompimento do vale. Só desenho: relevo e física do módulo não mudam.
// O que aparece vem de cenaDoGelo (js/som-oceano.js).
const NUNCA = 1e9;
const INSTRUMENTO_Z = -5.5; // atrás do módulo, ainda sobre a pista

export function createOceano(level, tier) {
  const group = new THREE.Group();
  const R = raioDe(level), py = platformY(level);
  // altura do chão em (u, z) no referencial plano da pista, com a curva do corpo
  const chao = (u, z) => terrainHeightAt(level, level.platform.angle + u / R, z / R) - py - (u * u + z * z) / (2 * R);

  // ---- instrumento (formas simples até o modelo 3D chegar; elas ficam se ele falhar) ----
  const instrumento = new THREE.Group();
  const corpo = new THREE.Group();
  const ouro = new THREE.MeshStandardMaterial({ color: 0xc89b3c, roughness: 0.45, metalness: 0.7 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, roughness: 0.5, metalness: 0.6 });
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), ouro);
  caixa.position.y = 0.9;
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.03, 1, 8), metal);
  haste.position.y = 0.3;
  corpo.add(caixa, haste);
  for (let k = 0; k < 3; k++) {
    const perna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6), metal);
    const a = (k / 3) * 2 * Math.PI;
    perna.position.set(0.45 * Math.cos(a), 0.45, 0.45 * Math.sin(a));
    perna.rotation.set(0.5 * Math.sin(a), 0, -0.5 * Math.cos(a));
    corpo.add(perna);
  }
  const luzMat = new THREE.MeshStandardMaterial({ color: 0x06222a, emissive: 0x4fe6ff, emissiveIntensity: 1 });
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), luzMat);
  luz.position.y = 1.75;
  const braco = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), metal); // do módulo ao aparelho, enquanto crava
  instrumento.add(corpo, luz);
  (async () => { // modelo da Tripo: 2,2 m de altura, apoiado no gelo
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { scene } = await new GLTFLoader().loadAsync('assets/modelos/SM_Sismografo.gltf');
    scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    const alto = new THREE.Box3().setFromObject(scene, true).getSize(new THREE.Vector3()).y;
    scene.scale.multiplyScalar(2.2 / alto);
    const caixaModelo = new THREE.Box3().setFromObject(scene, true);
    scene.position.y -= caixaModelo.min.y;
    luz.position.set(0, 1.05, caixaModelo.max.z * 0.7); // lâmpada na frente da caixa
    instrumento.add(scene);
    corpo.visible = false;
  })().catch((e) => console.warn('Modelo SM_Sismografo não carregou.', e));
  instrumento.visible = braco.visible = false;
  group.add(instrumento, braco);

  // ---- fenda (pedaços de gelo que se soltam) e gêiseres ----
  const fraco = !tier.shadows;
  const alto = perfilDaFenda(chao);
  const jatos = createGeiseres(alto, bodyOf(level).g, tier);
  let descartada = false; // a fase pode ser trocada antes de o modelo chegar
  jatos.pontos.geometry.addEventListener('dispose', () => { descartada = true; });
  const fenda = createFenda(alto, bodyOf(level).g, fraco, () => descartada);
  group.add(fenda.grupo, jatos.pontos);

  let relogio = -1, inicioJatos = NUNCA, rompeuEm = NUNCA, uInstrumento = null;

  // estado = cenaDoGelo(...) + { uModulo }; dt = 0 com o jogo parado; calmo = "menos movimento"
  group.userData.cena = (estado, dt, calmo) => {
    // instrumento: sai de junto do módulo e desce até o gelo
    instrumento.visible = estado.instrumento > 0;
    braco.visible = instrumento.visible && estado.instrumento < 1;
    if (!instrumento.visible) uInstrumento = null;
    else {
      uInstrumento ??= estado.uModulo + (estado.uModulo > 3 ? -3.5 : 3.5);
      const cai = estado.instrumento ** 2, y = chao(uInstrumento, INSTRUMENTO_Z) + 2.2 * (1 - cai);
      instrumento.position.set(uInstrumento, y, INSTRUMENTO_Z * estado.instrumento);
      if (braco.visible) {
        const de = new THREE.Vector3(estado.uModulo, 1.8, 0), ate = instrumento.position.clone().add(new THREE.Vector3(0, 1, 0));
        braco.position.copy(de).add(ate).multiplyScalar(0.5);
        braco.scale.y = de.distanceTo(ate);
        braco.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ate.sub(de).normalize());
      }
      luzMat.emissiveIntensity = 0.6 + 4 * estado.pulso;
    }
    // fenda: o relógio só anda com ela aberta; fechada (nova partida) volta ao começo
    if (estado.abertura === 0) { relogio = -1; inicioJatos = rompeuEm = NUNCA; }
    else relogio = Math.max(0, relogio) + dt;
    if (estado.jatos) inicioJatos = Math.min(inicioJatos, relogio);
    if (estado.rompeu) rompeuEm = Math.min(rompeuEm, relogio);
    fenda.atualizar(relogio, rompeuEm, estado.abertura, calmo ? 0 : estado.pulso, calmo);
    jatos.atualizar(relogio, inicioJatos, calmo ? NUNCA : rompeuEm, calmo);
  };

  return group;
}

// Altura em que a fenda é desenhada, em (u, d = m do meio dela). No meio sobe até as beiradas: a câmera olha rasante
// e a depressão do relevo ficaria escondida. Tabela de 1 em 1 m, para não consultar o relevo a cada vértice.
function perfilDaFenda(chao) {
  const U = 34, D = 14, tab = new Float32Array((2 * U + 1) * (2 * D + 1));
  for (let i = -U; i <= U; i++) {
    const z0 = fendaZ(i), borda = Math.max(chao(i, z0 - 4), chao(i, z0 + 4));
    for (let k = -D; k <= D; k++) {
      const y = chao(i, z0 + k), t = Math.min(1, Math.max(0, (7 - Math.abs(k)) / 3));
      tab[(i + U) * (2 * D + 1) + k + D] = y + Math.max(0, borda - y) * t;
    }
  }
  return (u, d) => {
    const a = Math.min(2 * U - 1e-3, Math.max(0, u + U)), b = Math.min(2 * D - 1e-3, Math.max(0, d + D));
    const i = a | 0, k = b | 0, fa = a - i, fb = b - k, em = (x, y) => tab[x * (2 * D + 1) + y];
    return (em(i, k) * (1 - fb) + em(i, k + 1) * fb) * (1 - fa) + (em(i + 1, k) * (1 - fb) + em(i + 1, k + 1) * fb) * fa;
  };
}

const sorte = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };

// Pedaços do modelo "Bomb Crack Ground Line" (paulyang, CC BY 4.0). Os arremessados voam em parábola (sem ar) e
// ficam caídos; os outros são placas que se afastam e tombam. Tudo no shader: um desenho para os pedaços, um para o vão.
// shortcut: os pedaços recebem sombra mas não fazem; para fazerem, falta um customDepthMaterial com o mesmo movimento.
function createFenda(alto, g, fraco, foiDescartada) {
  const grupo = new THREE.Group();
  const u = { uT: { value: -1 }, uRompeu: { value: NUNCA }, uG: { value: g }, uAbertura: { value: 0 }, uPulso: { value: 0 }, uCalmo: { value: 0 } };
  // mesmo gelo dos blocos do terreno (foto, listras e brilho por dentro), mais o movimento no shader
  const mover = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `attribute vec3 aCentro; attribute vec4 aVoo, aGiro; attribute vec2 aTipo;
uniform float uT, uRompeu, uG, uCalmo;
vec3 girar(vec3 v, float a) { return v * cos(a) + cross(aGiro.xyz, v) * sin(a) + aGiro.xyz * dot(aGiro.xyz, v) * (1.0 - cos(a)); }
` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `float tau = uT - min(aTipo.x, uRompeu);
float anda = aTipo.y > 0.5 ? clamp(tau, 0.0, aVoo.w) : smoothstep(0.0, aVoo.w, tau);
vec3 objectNormal = girar(normal, aGiro.w * anda);
#ifdef USE_TANGENT
vec3 objectTangent = vec3(tangent.xyz);
#endif`)
      .replace('#include <begin_vertex>', `vec3 transformed = aCentro + girar(position, aGiro.w * anda) + aVoo.xyz * anda;
if (aTipo.y > 0.5) transformed.y -= 0.5 * uG * anda * anda;
if (uT < 0.0 || tau < 0.0 || uCalmo * aTipo.y > 0.5) transformed = vec3(0.0, -500.0, 0.0);`);
  };

  const vao = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `attribute vec2 aDist; uniform float uT, uRompeu; varying vec3 vInfo;
void main() { vInfo = vec3(aDist.x, position.x, uT < 0.0 ? -1.0 : uT - min(aDist.y, uRompeu));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uAbertura, uPulso; varying vec3 vInfo;
float acaso(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float quebrado(float x) { float i = floor(x); return mix(acaso(i), acaso(i + 1.0), x - i) - 0.5; } // linha em zigue-zague irregular
void main() {
  if (vInfo.z < 0.0) discard;
  float u = vInfo.y, meio = 1.6 * quebrado(u * 0.45) + 0.7 * quebrado(u * 1.4 + 7.0) + 0.3 * quebrado(u * 4.0);
  float ponta = (1.0 - smoothstep(14.0, 27.0, abs(u))) * smoothstep(0.0, 2.5, vInfo.z);
  float largo = (0.5 + 3.2 * uAbertura) * ponta * (1.0 + 0.8 * quebrado(u * 0.9 + 3.0));
  float d = abs(vInfo.x - meio);
  float dentro = 1.0 - smoothstep(largo - 0.12, largo + 0.12, d);
  float beira = (1.0 - smoothstep(largo, largo + 1.2, d)) * ponta * (1.0 - dentro); // gelo moído na borda
  float fundo = exp(-d * d / (0.1 + 0.35 * largo * largo));
  vec3 cor = mix(vec3(0.003, 0.012, 0.035), vec3(0.015, 0.2, 0.55), fundo * fundo) + vec3(0.12, 0.45, 0.75) * pow(fundo, 8.0) * (0.7 + 0.6 * uPulso);
  gl_FragColor = vec4(mix(vec3(0.16, 0.26, 0.36), cor, dentro), max(dentro, beira * 0.55));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });

  (async () => {
    const r = await fetch('assets/modelos/SM_Fenda.bin');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const gelo = (await blocosDeGelo(1))[0].mat;
    gelo.onBeforeCompile = mover;
    gelo.customProgramCacheKey = () => 'fenda';
    gelo.emissive.set(0x10161c);
    const m = lerFenda(await r.arrayBuffer()), nv = m.ids.length;
    const n = fraco ? Math.ceil(m.n / 2) : m.n; // as peças vêm das maiores para as menores
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), cor = new Float32Array(nv * 3);
    const centro = new Float32Array(nv * 3), voo = new Float32Array(nv * 4), giro = new Float32Array(nv * 4), tipo = new Float32Array(nv * 2);
    const pecas = [];
    for (let i = 0; i < m.n; i++) {
      const [x, y, z, nasce, dx, dy, dz, longe] = m.tabela.subarray(i * 8, i * 8 + 8);
      const wz = fendaZ(x) + z, y0 = alto(x, z) + y * 0.6 + 0.15, quando = nasce * NASCE_ATE;
      let v, gira;
      if (longe) {
        v = lancamento(g, [x, y0, z], [dx, dy, dz], sorte(i, 1), (a, b) => alto(a, b) + 0.15);
        gira = (sorte(i, 2) - 0.5) * 2.4; // rad/s
      } else {
        const lado = z < 0 ? -1 : 1;
        // a placa se afasta o bastante para deixar o vão livre no meio
        v = [0, 0.1 + 0.4 * sorte(i, 3), lado * Math.max(0.6 + 1.6 * sorte(i, 4), VAO + 1.5 * sorte(i, 4) - Math.abs(z)), 3 + 3 * sorte(i, 5)];
        gira = -lado * (0.1 + 0.3 * sorte(i, 6)) * (lado > 0 ? 0.4 : 1); // rad: a de trás levanta mais, a da frente não tapa o vão
      }
      const eixo = new THREE.Vector3(longe ? sorte(i, 7) - 0.5 : 1, longe ? sorte(i, 8) - 0.5 : 0, longe ? sorte(i, 9) - 0.5 : 0).normalize();
      pecas.push({ centro: [x, y0, wz], voo: v, giro: [eixo.x, eixo.y, eixo.z, gira], tipo: [quando, longe], z, y });
    }
    for (let k = 0; k < nv; k++) {
      const i = m.ids[k], p = pecas[i], cima = m.nor[k * 4 + 3] > 0;
      const lx = m.pos[k * 3] / 1000, ly = m.pos[k * 3 + 1] / 1000, lz = m.pos[k * 3 + 2] / 1000;
      pos.set([lx, ly, lz], k * 3);
      nor.set([m.nor[k * 4] / 127, m.nor[k * 4 + 1] / 127, m.nor[k * 4 + 2] / 127], k * 3);
      uv.set([(p.centro[0] + lx + ly * 0.6) * 0.3, (p.centro[2] + lz + ly * 0.6) * 0.3], k * 2);
      // topo como o chão (alguns trazem a faixa avermelhada); quebra azulada; cada peça com o seu tom
      const tom = 0.82 + 0.36 * sorte(i, 10), rubro = sorte(i, 11) < 0.18;
      cor.set((cima ? rubro ? [1, 0.72, 0.6] : [1.12, 1.05, 0.95] : [0.85, 0.98, 1.12]).map((c) => c * tom), k * 3);
      centro.set(p.centro, k * 3); voo.set(p.voo, k * 4); giro.set(p.giro, k * 4); tipo.set(p.tipo, k * 2);
    }
    const geo = new THREE.BufferGeometry();
    for (const [nome, a, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3], ['aCentro', centro, 3], ['aVoo', voo, 4], ['aGiro', giro, 4], ['aTipo', tipo, 2]]) geo.setAttribute(nome, new THREE.BufferAttribute(a, t));
    geo.setIndex(new THREE.BufferAttribute(m.idx.filter((k) => m.ids[k] < n), 1));
    const pedacos = new THREE.Mesh(geo, gelo);
    pedacos.receiveShadow = true;

    // o vão: faixa contínua ao longo da fenda; cada trecho se abre quando o primeiro pedaço dali se solta
    const COLUNAS = 112, LINHAS = 14, U0 = -28, passo = 56 / COLUNAS, primeiro = new Array(COLUNAS + 1).fill(NASCE_ATE);
    for (const p of pecas) {
      const col = Math.round((p.centro[0] - U0) / passo);
      for (let c = Math.max(0, col - 5); c <= Math.min(COLUNAS, col + 5); c++) if (Math.abs(p.z) < 3) primeiro[c] = Math.min(primeiro[c], p.tipo[0]);
    }
    const vPos = [], vDist = [], vIdx = [];
    for (let c = 0; c <= COLUNAS; c++) {
      for (let l = 0; l <= LINHAS; l++) {
        const x = U0 + c * passo, d = l - LINHAS / 2;
        vPos.push(x, alto(x, d) + 0.12, fendaZ(x) + d);
        vDist.push(d, primeiro[c]);
        if (c < COLUNAS && l < LINHAS) { const k = c * (LINHAS + 1) + l, q = k + LINHAS + 1; vIdx.push(k, k + 1, q, q, k + 1, q + 1); }
      }
    }
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
    vGeo.setAttribute('aDist', new THREE.Float32BufferAttribute(vDist, 2));
    vGeo.setIndex(vIdx);
    const buraco = new THREE.Mesh(vGeo, vao);
    pedacos.frustumCulled = buraco.frustumCulled = false; // o shader move os vértices
    if (foiDescartada()) { geo.dispose(); vGeo.dispose(); gelo.map.dispose(); gelo.normalMap.dispose(); gelo.dispose(); vao.dispose(); return; }
    grupo.add(buraco, pedacos);
  })().catch((e) => console.warn('Modelo SM_Fenda não carregou.', e));

  return {
    grupo,
    atualizar(t, rompeu, abertura, pulso, calmo) {
      u.uCalmo.value = calmo ? 1 : 0; // "menos movimento": só as placas se afastam, nada é arremessado
      u.uT.value = t; u.uRompeu.value = rompeu; u.uAbertura.value = abertura; u.uPulso.value = pulso;
    },
  };
}

// Gêiseres: água que sai da fenda, congela e cai em parábolas (sem ar, como em Europa). Três camadas por jato:
// miolo (riscos rápidos), névoa (flocos grandes e fracos) e cristais (pontos que brilham); mais o estouro do rompimento.
// Cada partícula é uma conta no shader: nada é calculado no processador por quadro.
function createGeiseres(alto, g, { dust, bloom }) {
  const total = dust * 8, FONTES = [[4, 1], [-11, 0.62], [15, 0.72]]; // [u, força]
  const origem = new Float32Array(total * 3), vel = new Float32Array(total * 3), dado = new Float32Array(total * 4);
  const rnd = (a, b) => a + Math.random() * (b - a);
  // camada: [fração, velocidade de subida mín., máx., abertura lateral, tamanho (m)]
  const CAMADAS = [[0.42, 9, 12.5, 0.45, 0.8], [0.12, 5, 11, 1.1, 4.5], [0.28, 7, 12.5, 1.5, 0.28], [0.18, 12, 19, 2.2, 1.3]];
  for (let i = 0; i < total; i++) {
    let c = 0, s = Math.random();
    while (c < 3 && s > CAMADAS[c][0]) s -= CAMADAS[c++][0];
    const [, v0, v1, lado, tam] = CAMADAS[c];
    const sorteada = Math.random(), [u, forca] = FONTES[sorteada < 0.5 ? 0 : sorteada < 0.74 ? 1 : 2];
    const x = u + rnd(-0.8, 0.8), z = fendaZ(x) + rnd(-0.5, 0.5), vy = rnd(v0, v1) * Math.sqrt(forca);
    const a = rnd(0, 2 * Math.PI), r = lado * Math.sqrt(Math.random());
    origem.set([x, alto(x, 0) + 0.5, z], i * 3);
    vel.set([r * Math.cos(a), vy, r * Math.sin(a)], i * 3);
    const vida = (2 * vy) / g; // sobe e volta à fenda
    dado.set([c === 3 ? rnd(0, 0.8) : rnd(0, vida), vida, c, tam * rnd(0.7, 1.3)], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(origem, 3));
  geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  geo.setAttribute('aDado', new THREE.BufferAttribute(dado, 4));
  const u = { uT: { value: -1 }, uInicio: { value: NUNCA }, uRompeu: { value: NUNCA }, uG: { value: g }, uTela: { value: new THREE.Vector2(1, 1) }, uBrilho: { value: bloom ? 0.75 : 1 } };
  const pontos = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aVel; attribute vec4 aDado; uniform float uT, uInicio, uRompeu, uG; uniform vec2 uTela;
varying vec4 vCor; varying vec3 vForma;
void main() {
  float tipo = aDado.z, vida = aDado.y, idade = -1.0, nasceu = 0.0;
  if (tipo > 2.5) idade = uT - uRompeu - aDado.x;
  else if (uT - uInicio - aDado.x > 0.0) { idade = mod(uT - uInicio - aDado.x, vida); nasceu = uT - idade - uInicio; }
  float forca = tipo > 2.5 ? 1.0 : 0.35 + 0.65 * smoothstep(0.0, 7.0, nasceu); // o jato começa baixo e ganha pressão
  vec3 v = aVel * forca;
  float voa = 2.0 * v.y / uG;
  if (idade < 0.0 || idade > voa) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec3 p = position + v * idade; p.y -= 0.5 * uG * idade * idade;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec4 adiante = projectionMatrix * modelViewMatrix * vec4(p + vec3(v.x, v.y - uG * idade, v.z) * 0.05, 1.0);
  vec2 dir = (adiante.xy / adiante.w - gl_Position.xy / gl_Position.w) * uTela;
  float vel = length(vec3(v.x, v.y - uG * idade, v.z));
  float estica = tipo < 0.5 ? 1.0 + min(2.5, vel * 0.22) : 1.0;
  float k = idade / voa, tam = aDado.w * (tipo > 0.5 && tipo < 1.5 ? 0.5 + 1.8 * k : 1.0);
  gl_PointSize = min(160.0, tam * estica * projectionMatrix[1][1] * uTela.y * 0.5 / -mv.z);
  vForma = vec3(normalize(dir + vec2(0.0, 1e-5)), estica);
  float some = smoothstep(0.0, 0.03, k) * (1.0 - smoothstep(0.65, 1.0, k));
  float alfa = tipo < 0.5 ? 0.5 : tipo < 1.5 ? 0.1 : tipo < 2.5 ? 0.9 : 0.35;
  float brilho = tipo > 1.5 && tipo < 2.5 ? 0.7 + 0.6 * step(0.8, fract(aDado.x * 7.3 + uT * 0.7)) : 1.0;
  vec3 cor = mix(vec3(0.95, 0.98, 1.0), vec3(0.62, 0.76, 0.9), k);
  cor = mix(vec3(0.12, 0.55, 1.0), cor, smoothstep(0.0, 9.0, p.y - position.y)); // a luz do fundo tinge a boca do jato
  vCor = vec4(cor * brilho, alfa * some);
}`,
    fragmentShader: `uniform float uBrilho; varying vec4 vCor; varying vec3 vForma;
void main() {
  vec2 c = (gl_PointCoord - 0.5) * 2.0; c.y = -c.y;
  vec2 q = vec2((c.x * vForma.y - c.y * vForma.x) * vForma.z, c.x * vForma.x + c.y * vForma.y); // risco na direção do voo
  float a = 1.0 - smoothstep(0.1, 1.0, length(q));
  if (a <= 0.0) discard;
  gl_FragColor = vec4(vCor.rgb * uBrilho, vCor.a * a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  pontos.frustumCulled = false;
  pontos.onBeforeRender = (renderer) => renderer.getDrawingBufferSize(u.uTela.value);
  return {
    pontos,
    atualizar(t, inicio, rompeu, calmo) {
      u.uT.value = t; u.uInicio.value = inicio; u.uRompeu.value = rompeu;
      geo.setDrawRange(0, calmo ? Math.round(total / 3) : total); // as camadas são sorteadas: um terço mantém a mistura
    },
  };
}
