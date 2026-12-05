import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASE_ZONE } from '../terrain.js';
import { AJUSTE_BASE } from './base-ajuste.js';

// Base espacial pequena, no referencial local da pista (x = tangente, y = para cima, z = para fora do plano).
// Ocupa BASE_ZONE (atrás da pista). Retorna um Group; group.userData.tick(tempo) pisca a luz da antena.
export function createBase(raio = 2000) {
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.5, metalness: 0.3 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x8d96a3, roughness: 0.6, metalness: 0.5 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x1b2a55, roughness: 0.3, metalness: 0.7 });
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x332a1a, emissive: 0xffd9a0, emissiveIntensity: 1.6 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x102030, emissive: 0x6fd6ff, emissiveIntensity: 2.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x300808, emissive: 0xff2a2a, emissiveIntensity: 3 });

  // Modelo externo de assets/modelos; se não carregar, ficam as formas básicas.
  async function carregar(nome, usar) {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const { scene } = await new GLTFLoader().loadAsync(`assets/modelos/${nome}.gltf`);
      scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      usar(scene);
    } catch (e) {
      console.warn(`Modelo ${nome} não carregou; usando o simples.`, e);
    }
  }

  // Tira as formas de reserva e libera a memória de vídeo delas (o material é compartilhado: fica).
  const descartar = (...objs) => { for (const o of objs) o.traverse((n) => n.geometry?.dispose()); group.remove(...objs); };

  const add = (geo, mat, x, y, z, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y - (x * x + z * z) / (2 * raio), z); // a Lua é curva: o chão cai (x²+z²)/2R longe da pista
    if (rot) m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Três habitats deitados (ao longo de x) ligados por tubos, com janelas acesas. As formas básicas são a reserva do
  // modelo externo, que as substitui quando carrega.
  const { escala, y: yHab, giroY, xs, z: zMod } = AJUSTE_BASE.habitat;
  const cascos = [], janelas = [];
  for (const x of xs) {
    cascos.push(add(new THREE.CylinderGeometry(4, 4, 12, 20), hull, x, 4, zMod, [0, 0, Math.PI / 2]));
    for (const dx of [-3, 0, 3]) janelas.push(add(new THREE.BoxGeometry(1.4, 0.9, 0.2), windowMat, x + dx, 5.2, zMod + 3.9));
  }
  for (const x of [-9, 9]) {
    add(new THREE.CylinderGeometry(1.1, 1.1, 6, 12), trim, x, 3.2, zMod, [0, 0, Math.PI / 2]);
    for (const dx of [-1.4, 1.4]) add(new THREE.TorusGeometry(1.2, 0.18, 8, 20), hull, x + dx, 3.2, zMod, [0, Math.PI / 2, 0]);
  }
  carregar('SM_Habitat', (modelo) => {
    for (const x of xs) {
      const h = modelo.clone();
      h.scale.set(...escala);
      h.rotation.y = giroY;
      h.position.set(x, yHab - (x * x + zMod * zMod) / (2 * raio), zMod);
      group.add(h);
    }
    descartar(...cascos);
    // janelas passam para a superfície do casco novo (mais estreito)
    for (const j of janelas) { j.position.y -= 0.9; j.position.z = zMod + 2.95; }
  });

  // Cúpula de controle atrás dos módulos, ligada por um tubo (mesma troca: forma básica até o modelo carregar).
  const cup = AJUSTE_BASE.cupula;
  const cupula = add(new THREE.SphereGeometry(7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hull, 0, 0, cup.z);
  add(new THREE.CylinderGeometry(1.1, 1.1, 17, 12), trim, 0, 2.6, -41.5, [Math.PI / 2, 0, 0]);
  for (const z of [-35, -47]) add(new THREE.TorusGeometry(1.2, 0.18, 8, 20), hull, 0, 2.6, z);
  const janelaCupula = add(new THREE.BoxGeometry(5, 1.4, 0.2), windowMat, 0, 3.4, -47.1);
  carregar('SM_Cupula', (modelo) => {
    modelo.scale.set(...cup.escala);
    modelo.rotation.y = cup.giroY;
    modelo.position.set(0, cup.y - (cup.z * cup.z) / (2 * raio), cup.z);
    group.add(modelo);
    descartar(cupula, janelaCupula);
    // duas janelas acesas na faixa de janelas do modelo, uma de cada lado do tubo
    for (const a of [-0.45, 0.45]) add(new THREE.BoxGeometry(1.3, 0.8, 0.2), windowMat, 4.75 * Math.sin(a), 2.7, cup.z + 4.75 * Math.cos(a), [0, a, 0]);
  });

  // Painéis solares inclinados em duas fileiras: moldura, divisões, mastro com sapata e travessa.
  const pn = AJUSTE_BASE.painel;
  let inicio = group.children.length;
  // Move as peças criadas desde `inicio` para um grupo próprio, que sai inteiro quando o modelo carrega.
  const separar = () => new THREE.Group().add(...group.children.slice(inicio));
  for (const z of pn.zs) {
    for (const x of pn.xs) {
      const placa = add(new THREE.BoxGeometry(11, 0.16, 3.4), panel, x, 2.4, z, [0.5, 0, 0]);
      const filete = (w, d, px, pz) => {
        const f = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), trim);
        f.position.set(px, 0.12, pz);
        placa.add(f);
      };
      for (const pz of [-1.7, 0, 1.7]) filete(11.2, pz ? 0.16 : 0.06, 0, pz); // bordas e divisão ao meio
      for (let i = 0; i <= 6; i++) filete(i % 6 ? 0.06 : 0.16, 3.4, -5.5 + i * (11 / 6), 0);
      add(new THREE.CylinderGeometry(0.2, 0.25, 2.3, 8), trim, x, 1.15, z);
      add(new THREE.CylinderGeometry(0.7, 0.8, 0.2, 12), trim, x, 0.1, z);
      add(new THREE.CylinderGeometry(0.12, 0.12, 8, 6), trim, x, 2.15, z, [0, 0, Math.PI / 2]);
    }
  }

  const reservaPaineis = separar();

  // Antena: torre em treliça (três pernas com travessas), prato com alimentador e luz vermelha piscante.
  const an = AJUSTE_BASE.antena;
  const ax = an.x, az = an.z;
  inicio = group.children.length;
  const barra = (a, b, r) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const m = add(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 6), trim, ...va.clone().add(vb).multiplyScalar(0.5).toArray());
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  };
  const canto = (i, h) => { const r = 1.6 - h * 0.075, t = (i * 2 * Math.PI) / 3; return [ax + r * Math.cos(t), h, az + r * Math.sin(t)]; };
  for (let i = 0; i < 3; i++) {
    barra(canto(i, 0), canto(i, 18), 0.14);
    for (let h = 0; h < 18; h += 3) { barra(canto(i, h), canto(i + 1, h + 3), 0.06); barra(canto(i, h + 3), canto(i + 1, h + 3), 0.06); }
  }
  const prato = add(new THREE.SphereGeometry(2.6, 24, 8, 0, Math.PI * 2, 0, Math.PI / 3), hull, ax, 12, az + 2.4, [-Math.PI / 2, 0, 0]);
  prato.material = hull.clone();
  prato.material.side = THREE.DoubleSide;
  barra([ax, 12, az], [ax, 12, az + 2.2], 0.12);
  barra([ax, 12, az], [ax, 12, az + 1.6], 0.2);
  const reservaAntena = separar();
  const red = add(new THREE.SphereGeometry(0.45, 10, 8), redMat, ax, 18.4, az);

  // Balizas azuis nos cantos da área da base (aparecem no bloom e deixam achar a base no escuro).
  const { halfWidth, zMin, zMax } = BASE_ZONE;
  for (const x of [-halfWidth + 2, halfWidth - 2]) {
    for (const z of [zMax - 3, zMin + 3]) add(new THREE.BoxGeometry(0.7, 1.6, 0.7), beaconMat, x, 0.8, z);
  }

  // Treliça, molduras e mastros são muitas peças paradas: uma malha por material, para não pesar no celular.
  for (const alvo of [reservaPaineis, reservaAntena, group]) {
    alvo.updateMatrixWorld(true);
    for (const mat of [trim, panel]) {
      const pecas = [];
      alvo.traverse((o) => { if (o.material === mat) pecas.push(o); });
      if (!pecas.length) continue;
      const junta = new THREE.Mesh(mergeGeometries(pecas.map((o) => o.geometry.applyMatrix4(o.matrixWorld))), mat);
      junta.castShadow = junta.receiveShadow = true;
      for (const o of pecas) o.removeFromParent();
      alvo.add(junta);
    }
  }
  group.add(reservaPaineis, reservaAntena);

  // Painéis e antena: mesma troca da forma básica pelo modelo externo.
  const colocar = (modelo, { escala, y, giroY }, x, z) => {
    modelo.scale.set(...escala);
    modelo.rotation.y = giroY;
    modelo.position.set(x, y - (x * x + z * z) / (2 * raio), z);
    group.add(modelo);
  };
  carregar('SM_Painel', (modelo) => {
    for (const x of pn.xs) for (const z of pn.zs) colocar(modelo.clone(), pn, x, z);
    descartar(reservaPaineis);
  });
  carregar('SM_Antena', (modelo) => {
    colocar(modelo, an, an.x, an.z);
    descartar(reservaAntena);
    // luz vermelha na ponta do mastro do modelo, que não fica bem no centro do arquivo
    red.position.set(an.x - 0.29, 18.2 - (an.x * an.x + an.z * an.z) / (2 * raio), an.z - 0.27);
  });

  group.userData.tick = (t) => { red.visible = Math.sin(t * 4) > -0.3; };
  return group;
}
