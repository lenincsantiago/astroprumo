import * as THREE from 'three';
import { platformY, wrapAngle } from '../terrain.js';
import { raioDe } from '../bodies.js';
import { solDaPista } from '../sombra-rocha.js';
import { rochasDaLua, fatiaDaRocha, FATIAS_ROCHA, NOMES_ROCHA } from './rochas-ajuste.js';
import { criarRochas, criarSombras, materialSombra, prepararRocha } from './rochas.js';
import { blocosDeGelo } from './blocos-gelo.js';

const ALCANCE = 900; // m ao longo do voo, para cada lado do módulo (o horizonte em órbita fica a ~1 km)
const GRANDE = 6; // m: a partir daqui a rocha usa o modelo completo; abaixo, a versão leve

const formaDe = (p) => (p.longe ? 'distante' : p.tam >= GRANDE ? 'geo' : 'leve');

// Rochas espalhadas pela Lua, no referencial da pista. altura(u, z) = altura do chão desenhado.
export function createRochasLua(level, tier, altura) {
  const group = new THREE.Group();
  const R = raioDe(level), py = platformY(level), centro = new THREE.Vector3(0, -(R + py), 0);
  const chao = (u, z) => {
    const t = u / R, phi = z / R, r = R + altura(u, z);
    return new THREE.Vector3(r * Math.sin(t) * Math.cos(phi), r * Math.cos(t) * Math.cos(phi) - (R + py), r * Math.sin(phi));
  };
  const cima = (p) => p.clone().sub(centro).normalize();
  let pedras = rochasDaLua(level).map((p) => ({ ...p, x: p.u }));
  if (!tier.shadows) pedras = pedras.filter((p, i) => (p.tam >= GRANDE && !p.longe) || i % 2); // qualidade baixa: metade das pequenas e distantes

  const fatias = Array.from({ length: FATIAS_ROCHA }, () => ({ grupo: new THREE.Group(), pedras: [] }));
  for (const p of pedras) fatias[fatiaDaRocha(p.u, 2 * Math.PI * R)].pedras.push(p);
  const sombra = materialSombra(), sol = solDaPista(level);
  let modelos = null;
  // Cada fatia é montada na primeira vez que aparece (espalha o custo ao longo do voo).
  const montar = (f) => {
    f.montada = true;
    if (!f.pedras.length) return;
    f.grupo.add(criarSombras(f.pedras, chao, cima, sol, sombra));
    modelos.forEach((m, qual) => {
      for (const forma of ['geo', 'leve']) {
        const lista = f.pedras.filter((p) => p.modelo === qual && formaDe(p) === forma);
        if (lista.length) f.grupo.add(criarRochas({ mat: m.mat, geo: m[forma] }, lista, chao, cima));
      }
    });
    // as distantes têm todas a mesma forma: uma só chamada de desenho
    const longe = f.pedras.filter((p) => p.longe);
    if (longe.length) f.grupo.add(criarRochas({ mat: modelos[0].mat, geo: modelos[0].distante }, longe, chao, cima));
  };

  (async () => {
    try {
      if (level.terrain.gelo) { modelos = await blocosDeGelo(NOMES_ROCHA.length); return; } // feitos por código, sem GLTF
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const ler = async (n) => (await new GLTFLoader().loadAsync(`assets/modelos/${n}.gltf`)).scene;
      modelos = await Promise.all(NOMES_ROCHA.map(async (n) => prepararRocha(await ler(n), await ler(`${n}_leve`))));
      if (level.terrain.marte) for (const m of modelos) m.mat.color.multiply(new THREE.Color().setRGB(0.85, 0.66, 0.5)); // basalto empoeirado
      if (level.corpo === 'bennu') for (const m of modelos) m.mat.color.multiplyScalar(0.22); // carvão: ~4% de albedo
    } catch (e) {
      console.warn('Modelo das rochas não carregou.', e); // só cenário: o jogo segue sem elas
    }
  })();

  for (const f of fatias) group.add(f.grupo);
  group.userData.tick = (t, estado) => {
    if (!modelos || !estado) return;
    const u = R * wrapAngle(Math.atan2(estado.x, estado.y) - level.platform.angle);
    const volta = 2 * Math.PI * R, largura = volta / FATIAS_ROCHA;
    fatias.forEach((f, i) => {
      const meio = (i + 0.5) * largura - volta / 2;
      const d = Math.abs(((meio - u) / volta + 1.5) % 1 - 0.5) * volta;
      f.grupo.visible = d < ALCANCE + largura / 2;
      if (f.grupo.visible && !f.montada) montar(f);
    });
  };
  return group;
}
