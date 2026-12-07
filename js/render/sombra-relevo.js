import * as THREE from 'three';
import { solNoRelevo, suavizarColuna, orcamentoDoQuadro } from '../sombra-relevo.js';
import { direcaoDoSol } from '../sombra-rocha.js';
import { modificadoresDe } from '../missions.js';
import { wrapAngle } from '../terrain.js';
import { raioDe } from '../bodies.js';

// Sombra do relevo no chão: um valor por vértice (1 = ao Sol), calculado aos poucos, em colunas da malha, começando
// pela pista e pela área à frente do módulo. Só a luz direcional é multiplicada por ele.
const ADIANTE = 3; // s: o centro da área calculada vai à frente do módulo

const DEPOIS = 'getDirectionalLightInfo( directionalLight, directLight );';
const trechos = THREE.ShaderChunk;
const instalado = trechos.lights_fragment_begin.includes(DEPOIS) && THREE.ShaderLib.physical.vertexShader.includes('#include <begin_vertex>');
if (instalado) {
  const sh = THREE.ShaderLib.physical;
  sh.vertexShader = `#ifdef SOMBRA_RELEVO\nattribute float sombraRelevo;\nvarying float vSombraRelevo;\n#endif\n${sh.vertexShader}`;
  trechos.begin_vertex = `${trechos.begin_vertex}\n#ifdef SOMBRA_RELEVO\nvSombraRelevo = sombraRelevo;\n#endif`;
  trechos.lights_pars_begin = `#ifdef SOMBRA_RELEVO\nvarying float vSombraRelevo;\n#endif\n${trechos.lights_pars_begin}`;
  trechos.lights_fragment_begin = trechos.lights_fragment_begin.replace(DEPOIS, `${DEPOIS}\n#ifdef SOMBRA_RELEVO\ndirectLight.color *= vSombraRelevo;\n#endif`);
} else console.warn('Sombra do relevo não instalada: o shader do three.js mudou.');

// geo = malha do chão (colunas us ao longo do voo, linhas zs); material = o dela. null se a fase não tem Sol.
export function createSombraRelevo(level, geo, us, zs, material) {
  if (new URLSearchParams(globalThis.location?.search ?? '').has('semsombrarelevo')) return null; // só diagnóstico (tools/medir-quadros.mjs)
  if (!instalado || modificadoresDe(level).includes('noite')) return null;
  const R = raioDe(level), volta = 2 * Math.PI * R, cols = us.length, linhas = zs.length;
  const p = geo.attributes.position.array, sol = direcaoDoSol(level);
  const alturas = new Float32Array(cols * linhas);
  let hMax = -Infinity;
  for (let k = 0; k < alturas.length; k++) {
    alturas[k] = Math.hypot(p[3 * k], p[3 * k + 1], p[3 * k + 2]) - R;
    if (alturas[k] > hMax) hMax = alturas[k];
  }
  const casa = (eixo, v) => { let a = 0, b = eixo.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (eixo[c] <= v) a = c; else b = c; } return a; };
  const entre = (v) => Math.min(1, Math.max(0, v));
  const alturaEm = (theta, phi) => { // altura do chão desenhado (interpolada na grade da malha)
    const u = R * wrapAngle(theta - level.platform.angle), z = R * phi;
    const i = casa(us, u), j = casa(zs, z), k = j * cols + i;
    const fu = entre((u - us[i]) / (us[i + 1] - us[i])), fz = entre((z - zs[j]) / (zs[j + 1] - zs[j]));
    return (alturas[k] * (1 - fu) + alturas[k + 1] * fu) * (1 - fz) + (alturas[k + cols] * (1 - fu) + alturas[k + cols + 1] * fu) * fz;
  };

  const valores = new Float32Array(cols * linhas).fill(1), cru = valores.slice(); // valores = cru suavizado, o que se desenha
  const atributo = new THREE.BufferAttribute(valores, 1);
  geo.setAttribute('sombraRelevo', atributo);
  material.defines.SOMBRA_RELEVO = '';
  const falta = new Set(us.keys());
  const estadoDaConta = geo.userData.relevo = { falta: falta.size };
  const longe = (a, b) => Math.abs(((a - b) / volta + 1.5) % 1 - 0.5) * volta; // distância dando a volta

  const calcular = (i, j) => {
    const k = j * cols + i, x = p[3 * k], y = p[3 * k + 1], z = p[3 * k + 2], f = 1 + 0.3 / (R + alturas[k]); // 0,3 m acima do chão
    cru[k] = solNoRelevo([x * f, y * f, z * f], sol, R, alturaEm, hMax);
  };
  const proxima = (frente) => { // a coluna por fazer mais perto da pista ou da área à frente do módulo
    let melhor = -1, d = Infinity;
    for (const i of falta) {
      const di = Math.min(longe(us[i], 0), longe(us[i], frente));
      if (di < d) { d = di; melhor = i; }
    }
    return melhor;
  };
  let coluna = -1, linha = 0; // a coluna pode ficar pela metade de um quadro para o outro
  let antes = null; // tempo do quadro anterior (s)

  return {
    tick(t, estado) {
      if (!falta.size || !estado) return;
      const orcamento = orcamentoDoQuadro(antes === null ? 1000 / 60 : (t - antes) * 1000);
      antes = t;
      const th = Math.atan2(estado.x, estado.y);
      const frente = R * wrapAngle(th - level.platform.angle) + ADIANTE * (estado.vx * Math.cos(th) - estado.vy * Math.sin(th));
      const inicio = performance.now(), feitas = new Set();
      do {
        if (coluna < 0) { coluna = proxima(frente); linha = 0; }
        for (const fim = Math.min(linhas, linha + 8); linha < fim; linha++) calcular(coluna, linha);
        if (linha < linhas) continue;
        falta.delete(coluna);
        for (const i of [coluna - 1, coluna, coluna + 1]) if (i >= 0 && i < cols) { suavizarColuna(cru, valores, cols, linhas, i); feitas.add(i); }
        coluna = -1;
      } while (falta.size && performance.now() - inicio < orcamento);
      if (!feitas.size) return;
      // reenvia à placa de vídeo só os trechos que mudaram (colunas vizinhas juntas)
      const mudou = [...feitas].sort((a, b) => a - b);
      for (let a = 0, b = 1; b <= mudou.length; b++) {
        if (mudou[b] === mudou[b - 1] + 1) continue;
        for (let j = 0; j < linhas; j++) atributo.addUpdateRange(j * cols + mudou[a], b - a);
        a = b;
      }
      atributo.needsUpdate = true;
      estadoDaConta.falta = falta.size;
    },
  };
}
