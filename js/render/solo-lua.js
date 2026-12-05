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

// Gelo de Europa: fotos de neve do Poly Haven (CC0) sobre a cor pintada por código. uv: 1 unidade = 40 m.
// De perto, snow_02 a cada 5 m; de longe, snow_field_aerial a cada 80 m. O marrom (cristas, por vértice em gelo2;
// rachaduras finas, na máscara) tinge o gelo antes do detalhe das fotos: o grão aparece dentro dele e quebra as bordas.
export function materialGeloEuropa(textura, rachaduras) {
  const mat = new THREE.MeshStandardMaterial({ map: textura, roughness: 1, metalness: 0 });
  const lisa = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  // até as fotos chegarem (ou se falharem), provisórias lisas: sem grão, mas com o marrom
  const uniforms = { gelo: { value: lisa(188, 188, 188) }, geloLonge: { value: lisa(188, 188, 188) }, relevoLonge: { value: lisa(128, 128, 255) }, rachaduras: { value: rachaduras } };
  mat.addEventListener('dispose', () => Object.values(uniforms).forEach((u) => u.value.dispose())); // ficam fora do alcance de disposeGroup
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = `attribute vec2 gelo2;\nvarying vec2 vGelo2;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGelo2 = gelo2;')}`;
    // claro(): brilho da foto dividido pela média dela (o último mipmap), para só o desenho entrar, sem mudar o tom
    sh.fragmentShader = `uniform sampler2D gelo;\nuniform sampler2D geloLonge;\nuniform sampler2D relevoLonge;\nuniform sampler2D rachaduras;\nvarying vec2 vGelo2;
float claro(sampler2D t, vec2 uv) { vec3 p = vec3(0.3, 0.59, 0.11); return dot(texture2D(t, uv).rgb, p) / dot(texture2D(t, uv, 16.0).rgb, p); }
vec4 relevoGelo(sampler2D t, vec2 uv) { return vec4(normalize(texture2D(t, uv * 8.0).xyz + texture2D(relevoLonge, uv * 0.5).xyz - 1.0) * 0.5 + 0.5, 1.0); }
${sh.fragmentShader}`
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    float longe = claro(geloLonge, vMapUv * 0.5);
    float risco = texture2D(rachaduras, vMapUv * 0.5).r;
    float m = clamp(max(vGelo2.x, 0.8 * risco) * mix(0.4, 1.6, smoothstep(0.85, 1.15, longe)), 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.188, 0.078, 0.045), 0.75 * m); // rgb(120, 80, 60) em linear
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, 1.22, 1.35), vGelo2.y); // paredão: gelo azulado
    diffuseColor.rgb *= claro(gelo, vMapUv * 8.0) * mix(1.0, clamp(longe, 0.6, 1.25), 0.6);
  }`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'relevoGelo( normalMap, vNormalMapUv )'));
  };
  const loader = new THREE.TextureLoader();
  Promise.all(['europa_diff', 'europa_nor_gl', 'europa_longe_diff', 'europa_longe_nor_gl'].map((n) => loader.loadAsync(`assets/texturas/${n}.jpg`))).then((fotos) => {
    for (const t of fotos) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    const [perto, relevo, longe, relevoLonge] = fotos;
    perto.colorSpace = longe.colorSpace = THREE.SRGBColorSpace;
    for (const [nome, foto] of [['gelo', perto], ['geloLonge', longe], ['relevoLonge', relevoLonge]]) { uniforms[nome].value.dispose(); uniforms[nome].value = foto; }
    mat.normalMap = relevo;
    mat.needsUpdate = true;
  }, (e) => console.warn('Textura do gelo de Europa não carregou.', e));
  return mat;
}
