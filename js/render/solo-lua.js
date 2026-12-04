import * as THREE from 'three';

// Solo da Lua fotografado: moon_02, do Poly Haven (CC0), cor e relevo em assets/texturas/.
// uv: 1 unidade = 90 m. As fotos são lidas em dois tamanhos sobrepostos (um ladrilho a cada 12 m e outro a cada
// 90 m) para a repetição não marcar; na qualidade baixa (umaEscala), um tamanho só, a cada 30 m.
// giro: orientação do mapa da NASA (js/render/mapa-lua.js), que de longe dá as manchas claras e escuras.
export function materialSoloLua(corTerreno, umaEscala, giro) {
  // enquanto as fotos não chegam (ou se falharem), a Lua fica lisa, na cor dela
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...corTerreno.map((v) => v / 255), THREE.SRGBColorSpace), roughness: 1, metalness: 0, vertexColors: true });
  const amostra = umaEscala
    ? 'vec4 solo(sampler2D t, vec2 uv) { return texture2D(t, uv * 3.0); }'
    : 'vec4 solo(sampler2D t, vec2 uv) { return mix(texture2D(t, uv * 7.5), texture2D(t, uv + 0.37), 0.5); }';
  const forcaMapa = { value: 0 }; // 0 até o mapa chegar: sem ele o solo fica só com a foto de perto
  const mapa = new THREE.TextureLoader().load('assets/texturas/lua_nasa.jpg', () => { forcaMapa.value = 1; }, undefined,
    (e) => console.warn('Mapa da Lua não carregou.', e));
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.generateMipmaps = false; // com mipmaps, a emenda de longitude vira um risco
  mapa.minFilter = THREE.LinearFilter;
  mat.addEventListener('dispose', () => mapa.dispose()); // fica nos uniforms, fora do alcance de disposeGroup

  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { mapaLua: { value: mapa }, forcaMapa, giroMapa: { value: new THREE.Matrix3().set(...giro) } });
    sh.vertexShader = `varying vec3 vPosLua;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPosLua = position;')}`;
    sh.fragmentShader = `uniform sampler2D mapaLua;\nuniform float forcaMapa;\nuniform mat3 giroMapa;\nvarying vec3 vPosLua;\n${amostra}\n${sh.fragmentShader}`
      .replace('#include <map_fragment>', `${THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'solo( map, vMapUv )')}
#ifdef USE_MAP
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.8); // a foto puxa para o marrom
#endif
  {
    vec3 r = giroMapa * normalize(vPosLua);
    vec2 g = vec2(atan(r.y, r.x) / 6.2831853 + 0.5, asin(clamp(r.z, -1.0, 1.0)) / 3.1415927 + 0.5);
    float v = dot(texture2D(mapaLua, g).rgb, vec3(0.3, 0.59, 0.11)) / 0.495; // 0,495 = brilho médio do mapa (linear)
    float longe = smoothstep(35.0, 160.0, length(vViewPosition)); // some perto do chão
    diffuseColor.rgb *= mix(1.0, clamp(v, 0.45, 1.9), forcaMapa * longe);
  }`)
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
