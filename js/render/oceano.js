import * as THREE from 'three';
import { terrainHeightAt, platformY } from '../terrain.js';
import { raioDe, bodyOf } from '../bodies.js';
import { fendaZ } from '../europa.js';
import { ParticlePool } from './particles.js';

// Espetáculo da missão "O som do oceano", no referencial da pista: instrumento cravado no gelo, fenda que se abre
// com brilho, lascas, jatos de cristais e o rompimento do vale. Só desenho: relevo e física não mudam.
// O que aparece vem de cenaDoGelo (js/som-oceano.js).
const MEIO = 25; // m: a fenda vai de −25 a +25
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

  // ---- fenda: faixa que segue fendaZ, com o fundo aceso; a largura acompanha a abertura ----
  const N = 100;
  // vertical: cortina de luz que sobe da fenda (a câmera olha rasante: só a faixa no chão quase não se vê)
  const faixa = (cor, opacidade, alto, vertical = false) => {
    const pos = new Float32Array((N + 1) * 6), idx = [];
    for (let i = 0; i < N; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opacidade, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.userData.abrir = (largura) => {
      for (let i = 0; i <= N; i++) {
        // na altura das beiradas, não no fundo da depressão: lá a borda da frente a escondia
        const u = -MEIO + (2 * MEIO * i) / N, z = fendaZ(u), y = Math.max(chao(u, z - 4), chao(u, z + 4), chao(u, z)) + alto;
        const meia = (largura / 2) * Math.sqrt(Math.max(0, 1 - (u / MEIO) ** 2)) * (1 + 0.35 * Math.sin(u * 1.7) * Math.sin(u * 0.6)); // bordas quebradas
        pos.set(vertical ? [u, y, z, u, y + meia, z] : [u, y, z - meia, u, y, z + meia], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    };
    group.add(mesh);
    return mesh;
  };
  const rasgo = faixa(0x06121f, 0.95, 0.2), brilho = faixa(0x1f8fe0, 0.9, 0.26), clarao = faixa(0x2a8fff, 0.35, 0.26, true);
  clarao.material.blending = THREE.AdditiveBlending;

  // ---- lascas e jatos ----
  const fraco = !tier.shadows;
  const nLascas = fraco ? 16 : 42;
  const matLasca = new THREE.MeshStandardMaterial({ color: 0xdfe9f4, roughness: 0.6, flatShading: true });
  const lascas = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.55), matLasca, nLascas);
  const fotoGelo = new THREE.TextureLoader(); // gelo do chão (snow_02, Poly Haven): as lascas são pedaços dele
  const pegar = (nome, srgb) => fotoGelo.load(`assets/texturas/${nome}.jpg`, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; matLasca.needsUpdate = true; });
  matLasca.map = pegar('europa_diff', true);
  matLasca.normalMap = pegar('europa_nor_gl', false);
  lascas.frustumCulled = false;
  lascas.visible = false;
  group.add(lascas);
  const jatos = new ParticlePool(Math.round(tier.dust * 0.8), { size: 0.9, opacity: 0.7 });
  group.add(jatos.points);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const boneco = new THREE.Object3D();
  let relogio = 0, estourou = false, uInstrumento = null, resto = 0;

  const emitir = (n, forca) => {
    for (let i = 0; i < n; i++) {
      const u = rnd(-MEIO, MEIO) * 0.85, z = fendaZ(u);
      jatos.emit(u, chao(u, z) + 0.4, z + rnd(-1, 1), rnd(-1.5, 1.5), rnd(4, 11) * forca, rnd(-1.5, 1.5), rnd(1, 2.4), 0.55, 0.8, 1);
    }
  };

  // estado = cenaDoGelo(...) + { uModulo }; dt = 0 com o jogo parado; calmo = "menos movimento"
  group.userData.cena = (estado, dt, calmo) => {
    relogio += dt;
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
    // fenda
    rasgo.visible = brilho.visible = clarao.visible = estado.abertura > 0;
    if (rasgo.visible) {
      const largura = 8 * estado.abertura * (estado.rompeu ? 1.8 : 1);
      rasgo.userData.abrir(largura);
      brilho.userData.abrir(largura * 0.28);
      clarao.userData.abrir(largura * 0.45);
      clarao.material.opacity = calmo ? 0.25 : 0.25 + 0.2 * estado.pulso;
      brilho.material.opacity = calmo ? 0.75 : 0.7 + 0.25 * estado.pulso;
    }
    // lascas saltando das bordas, em ciclos defasados
    lascas.visible = estado.jatos;
    lascas.count = calmo ? Math.ceil(nLascas / 3) : nLascas;
    if (lascas.visible) {
      for (let i = 0; i < lascas.count; i++) {
        const u = -MEIO * 0.9 + ((i * 17.3) % (MEIO * 1.8)), ciclo = (relogio * (0.5 + (i % 5) * 0.09) + i * 0.37) % 1;
        const lado = i % 2 ? 1 : -1, z = fendaZ(u) + lado * (1 + 3 * ciclo);
        boneco.position.set(u, chao(u, fendaZ(u)) + 0.3 + (estado.rompeu ? 14 : 5) * 4 * ciclo * (1 - ciclo) * (0.4 + (i % 7) / 10), z);
        boneco.rotation.set(relogio * 3 + i, relogio * 2 + i * 2, i);
        boneco.scale.setScalar(0.4 + (i % 4) * 0.25);
        boneco.updateMatrix();
        lascas.setMatrixAt(i, boneco.matrix);
      }
      lascas.instanceMatrix.needsUpdate = true;
    }
    // jatos contínuos e, uma vez, o estouro do rompimento
    if (estado.jatos && dt > 0) {
      resto += dt * jatos.count * 0.35 * estado.abertura * (calmo ? 1 / 3 : 1);
      emitir(Math.floor(resto), 1);
      resto %= 1;
    }
    if (estado.rompeu && !estourou) emitir(calmo ? Math.round(jatos.count / 3) : jatos.count, 2.4);
    estourou = estado.rompeu;
    if (estado.abertura === 0) jatos.clear();
    jatos.update(dt, 0, -bodyOf(level).g, 0.2);
  };

  return group;
}
