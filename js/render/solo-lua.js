import * as THREE from 'three';

// Solo da Lua fotografado: moon_02, do Poly Haven (CC0), cor e relevo em assets/texturas/.
// uv: 1 unidade = 90 m. As fotos são lidas em dois tamanhos sobrepostos (um ladrilho a cada 12 m e outro a cada
// 90 m) para a repetição não marcar; na qualidade baixa (umaEscala), um tamanho só, a cada 30 m.
export function materialSoloLua(corTerreno, umaEscala) {
  // enquanto as fotos não chegam (ou se falharem), a Lua fica lisa, na cor dela
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...corTerreno.map((v) => v / 255), THREE.SRGBColorSpace), roughness: 1, metalness: 0, vertexColors: true });
  const amostra = umaEscala
    ? 'vec4 solo(sampler2D t, vec2 uv) { return texture2D(t, uv * 3.0); }'
    : 'vec4 solo(sampler2D t, vec2 uv) { return mix(texture2D(t, uv * 7.5), texture2D(t, uv + 0.37), 0.5); }';
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = `${amostra}\n${sh.fragmentShader}`
      .replace('#include <map_fragment>', `${THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'solo( map, vMapUv )')}
#ifdef USE_MAP
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.8); // a foto puxa para o marrom
#endif`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'solo( normalMap, vNormalMapUv )'));
  };
  mat.customProgramCacheKey = () => amostra;

  const loader = new THREE.TextureLoader();
  Promise.all(['lua_diff', 'lua_nor_gl'].map((n) => loader.loadAsync(`assets/texturas/${n}.jpg`))).then(([cor, relevo]) => {
    for (const t of [cor, relevo]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    cor.colorSpace = THREE.SRGBColorSpace;
    mat.map = cor;
    mat.normalMap = relevo;
    mat.normalScale.set(2.2, 2.2);
    mat.color.setScalar(1.2);
    mat.needsUpdate = true;
  }, (e) => console.warn('Textura do solo da Lua não carregou.', e));
  return mat;
}
