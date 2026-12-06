import * as THREE from 'three';
import { PENUMBRA } from '../sombra-planeta.js';

// O planeta bloqueia o Sol: a conta de js/sombra-planeta.js, em GLSL, dentro da luz direcional do three.js.
// Importar este módulo já instala o trecho (tem de ser antes de os shaders serem compilados).

const raio = new Float32Array(1); // lista: a cópia de uniforms do three mantém a mesma para todos os materiais
export const definirPlaneta = (r) => { raio[0] = r; }; // 0 desliga (espaço profundo)

const DEPOIS = 'getDirectionalLightInfo( directionalLight, directLight );';
const conta = `
#ifndef SEM_SOMBRA_PLANETA
if ( raioSombra[0] > 0.0 ) {
  vec3 doCentro = geometryPosition - viewMatrix[3].xyz; // o centro do planeta é a origem do mundo
  float b = dot( doCentro, directLight.direction );
  if ( b < 0.0 ) {
    float dist = length( doCentro ), r = min( raioSombra[0], dist );
    directLight.color *= smoothstep( r - raioSombra[0] * ${PENUMBRA}, r, sqrt( max( 0.0, dist * dist - b * b ) ) );
  }
}
#endif`;

const trechos = THREE.ShaderChunk;
if (trechos.lights_fragment_begin.includes(DEPOIS)) {
  THREE.ShaderLib.physical.uniforms.raioSombra = { value: raio }; // MeshStandardMaterial usa o shader "physical"
  trechos.lights_pars_begin = `uniform float raioSombra[1];\n${trechos.lights_pars_begin}`;
  trechos.lights_fragment_begin = trechos.lights_fragment_begin.replace(DEPOIS, DEPOIS + conta);
} else console.warn('Sombra do planeta não instalada: o shader do three.js mudou.');
