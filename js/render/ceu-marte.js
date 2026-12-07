// Céu de Marte (js/ceu.js tem os dados e a matemática): domo cor de caramelo que escurece com a altitude (o ar do jogo),
// brilho de poeira em volta do Sol, Fobos e Deimos na posição real vista do chão, e a Terra como estrela azul.
import * as THREE from 'three';
import { bodyOf, densidade } from '../bodies.js';
import { direcaoDoSol } from '../sombra-rocha.js';
import { poloDoMundo } from '../missions.js';
import { orientarCeu, aplicar, solEq, luaVista, LUAS_MARTE } from '../ceu.js';

const DIST = 2900; // m da câmera, como o Sol
const TERRA_ELONGACAO = 30; // graus a leste do Sol na eclíptica (de Marte a Terra fica sempre a menos de 47°)
const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };

export function createCeuMarte(px) { // px: { value } pixels da tela por pixel CSS, compartilhado com sky.js
  const group = new THREE.Group();
  group.visible = false;
  const u = {
    uSol: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) },
    uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uAr: { value: 1 }, uDia: { value: 1 },
  };
  const domo = new THREE.Mesh(new THREE.SphereGeometry(2980, 32, 16), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', // xyww: só os pixels sem chão
    fragmentShader: `varying vec3 vDir; uniform vec3 uSol, uUp, uHor, uZen; uniform float uAr, uDia;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(uHor, uZen, pow(smoothstep(-0.05, 0.95, dot(d, uUp)), 0.6));
        float mu = max(dot(d, uSol), 0.0), azul = 1.0 - smoothstep(0.03, 0.2, dot(uSol, uUp)); // Sol baixo: halo azulado, como nas fotos dos rovers
        c += mix(vec3(0.55, 0.40, 0.28), vec3(0.20, 0.36, 0.65), azul) * (pow(mu, 24.0) * 0.6 + pow(mu, 300.0) * 1.5);
        gl_FragColor = vec4(c * uDia, uAr);
        #include <colorspace_fragment>
        vec2 p = gl_FragCoord.xy; // ruído de ±1 nível de tela, depois da conversão de cor: sem faixas no degradê
        gl_FragColor.rgb += (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(p, vec2(39.3468, 11.135))) * 24634.6345) - 1.0) / 255.0;
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
  }));
  domo.renderOrder = -9; // primeiro dos transparentes: por cima da Via Láctea, por baixo das estrelas
  domo.frustumCulled = false;
  group.add(domo);

  // Pontos: 0 Fobos, 1 Deimos, 2 Terra. aDia = 1 nos que somem com o céu claro (a Terra); as luas aparecem também de dia.
  const pos = new Float32Array(9), g = new THREE.BufferGeometry(), vis = { value: 1 };
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aTam', new THREE.BufferAttribute(new Float32Array([4.5, 2.4, 4]), 1));
  g.setAttribute('aDia', new THREE.BufferAttribute(new Float32Array([0, 0, 1]), 1));
  const cor = new THREE.Color();
  g.setAttribute('aCor', new THREE.BufferAttribute(new Float32Array([[1, 0.95, 0.9], [0.95, 0.92, 0.88], [0.75, 0.88, 1]].flatMap((c) => { cor.setRGB(...c, THREE.SRGBColorSpace); return [cor.r, cor.g, cor.b]; })), 3));
  const pontos = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uVis: vis, uPx: px },
    vertexShader: 'attribute float aTam, aDia; attribute vec3 aCor; uniform float uPx, uVis; varying vec3 vCor; varying float vA; void main() { vCor = aCor; vA = mix(1.0, uVis, aDia); gl_PointSize = aTam * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vCor; varying float vA; void main() { gl_FragColor = vec4(vCor, smoothstep(1.0, 0.2, length(gl_PointCoord - 0.5) * 2.0) * vA);\n#include <colorspace_fragment>\n}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  pontos.frustumCulled = false;
  group.add(pontos);

  let level = null, polo = null, solMundo = null, terra = null, t = 0;
  return {
    group,
    // Liga ao mundo da fase (só Marte mostra este céu).
    ligar(lv) {
      level = lv.corpo === 'marte' ? lv : null;
      group.visible = level !== null;
      if (!level) return;
      const c = bodyOf(level).ceu;
      u.uHor.value.set(c.neblina); u.uZen.value.set(c.zenite);
      solMundo = direcaoDoSol(level); polo = poloDoMundo(level);
      u.uSol.value.fromArray(solMundo);
      terra = aplicar(orientarCeu(level), solEq((level.solLong ?? 0) + TERRA_ELONGACAO));
      const dia = Math.min(1, Math.max(0, (Math.sin(((level.sol?.altura ?? 0) * Math.PI) / 180) + 0.1) / 0.2)); // Sol de −5,7° a +5,7°: escurece no crepúsculo
      u.uDia.value = dia;
      t = 0;
    },
    // Devolve a visibilidade das estrelas (0 = céu claro de dia, 1 = céu preto).
    update(cameraPosition, dt, altitude) {
      if (!level) return 1;
      t += dt;
      const up = unit([cameraPosition.x, cameraPosition.y, 0]);
      u.uUp.value.fromArray(up);
      u.uAr.value = (densidade(level, altitude) / bodyOf(level).atmosfera.rho0) ** 1.4; // 1 no chão, ~0 no espaço (a 250 m, na órbita do jogo, quase preto)
      const fases = level.luas ?? {};
      ['fobos', 'deimos'].forEach((nome, i) => {
        const { dir } = luaVista(polo, solMundo, LUAS_MARTE[nome], fases[nome] ?? 0, t, up);
        pos.set(dir.map((c) => c * DIST), i * 3);
      });
      pos.set(terra.map((c) => c * DIST), 6);
      g.attributes.position.needsUpdate = true;
      vis.value = 1 - u.uAr.value * u.uDia.value;
      return vis.value;
    },
  };
}
