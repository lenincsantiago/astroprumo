import * as THREE from 'three';
import { preenchimentoDe, luarDaTerra, CURVA_DIA, CURVA_POEIRA, POEIRA } from '../luz-preenchimento.js';

// Troca, no shader, a luz hemisférica por uma que depende da altura do Sol em cada ponto (js/luz-preenchimento.js).
// Importar este módulo já instala o trecho (antes de os shaders serem compilados). Corpos no céu (SEM_SOMBRA_PLANETA)
// e fases sem preenchimento próprio ficam com a luz hemisférica de sempre.

// listas: a cópia de uniforms do three mantém a mesma para todos os materiais
const cores = new Float32Array(12); // dia céu, dia chão, noite céu, noite chão
const modo = new Float32Array(5); // [ligado, poeira, luar da Terra r, g, b]
export function definirPreenchimento(level) {
  const p = preenchimentoDe(level);
  modo[0] = p ? 1 : 0;
  modo[1] = p?.poeira ? 1 : 0;
  modo.set(p ? luarDaTerra(level) : [0, 0, 0], 2);
  if (p) cores.set([...p.diaCeu, ...p.diaChao, ...p.noiteCeu, ...p.noiteChao]);
}

const HEMI = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
const n = (v) => v.toFixed(4);
const conta = `
#if ! defined( SEM_SOMBRA_PLANETA ) && NUM_DIR_LIGHTS > 0
if ( preenchimentoModo[0] > 0.0 ) {
  vec3 vertical = normalize( geometryPosition - viewMatrix[3].xyz ); // o centro do planeta é a origem do mundo
  float seno = dot( vertical, directionalLights[ 0 ].direction ), cima = 0.5 * dot( geometryNormal, vertical ) + 0.5;
  float dia = smoothstep( ${n(CURVA_DIA[0])}, ${n(CURVA_DIA[1])}, seno );
  irradiance += mix( mix( preenchimento[3], preenchimento[2], cima ), mix( preenchimento[1], preenchimento[0], cima ), dia );
  totalEmissiveRadiance += preenchimentoModo[1] * diffuseColor.rgb * mix( ${n(POEIRA.noite)}, ${n(POEIRA.dia)}, smoothstep( ${n(CURVA_POEIRA[0])}, ${n(CURVA_POEIRA[1])}, seno ) );
#ifdef LUAR_TERRA
  totalEmissiveRadiance += diffuseColor.rgb * vec3( preenchimentoModo[2], preenchimentoModo[3], preenchimentoModo[4] ) * ( 1.0 - dia );
#endif
} else
#endif
${HEMI}`;

const trechos = THREE.ShaderChunk;
if (trechos.lights_fragment_begin.includes(HEMI)) {
  Object.assign(THREE.ShaderLib.physical.uniforms, { preenchimento: { value: cores }, preenchimentoModo: { value: modo } });
  trechos.lights_pars_begin = `uniform vec3 preenchimento[4];\nuniform float preenchimentoModo[5];\n${trechos.lights_pars_begin}`;
  trechos.lights_fragment_begin = trechos.lights_fragment_begin.replace(HEMI, conta);
} else console.warn('Luz de preenchimento não instalada: o shader do three.js mudou.');
