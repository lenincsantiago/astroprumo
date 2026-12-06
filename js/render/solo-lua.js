import * as THREE from 'three';

// Solo da Lua fotografado: moon_02, do Poly Haven (CC0), cor e relevo em assets/texturas/.
// uv: 1 unidade = 90 m. As fotos são lidas em dois tamanhos sobrepostos (um ladrilho a cada 12 m e outro a cada
// 90 m) para a repetição não marcar; na qualidade baixa (umaEscala), um tamanho só, a cada 30 m.
// giro: orientação do mapa da NASA (js/render/mapa-lua.js), que de longe dá as manchas claras e escuras.
export function materialSoloLua(corTerreno, umaEscala, giro) {
  // enquanto as fotos não chegam (ou se falharem), a Lua fica lisa, na cor dela
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...corTerreno.map((v) => v / 255), THREE.SRGBColorSpace), roughness: 1, metalness: 0, vertexColors: true });
  // Escala grande (90 m): uma segunda foto (rock_boulder_dry) tira a repetição da primeira. A cor dela só entra como razão
  // entre o ponto e a média da foto (para não mudar o brilho do solo); o relevo dela entra no lugar do segundo tamanho do relevo.
  const placa = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
  const longe = { longeCor: { value: placa(128, 128, 128) }, longeRelevo: { value: placa(128, 128, 255) } };
  const amostra = umaEscala
    ? `vec4 solo(sampler2D t, vec2 uv) { return texture2D(t, uv * 3.0); }
vec4 soloRelevo(sampler2D t, vec2 uv) { return texture2D(t, uv * 3.0); }
float razaoLonge(vec2 uv) { return 1.0; }`
    : `uniform sampler2D longeCor;
uniform sampler2D longeRelevo;
vec4 solo(sampler2D t, vec2 uv) { return mix(texture2D(t, uv * 7.5), texture2D(t, uv + 0.37), 0.5); }
vec4 soloRelevo(sampler2D t, vec2 uv) { return mix(texture2D(t, uv * 7.5), texture2D(longeRelevo, uv + 0.61), 0.5); }
float razaoLonge(vec2 uv) { vec3 p = vec3(0.3, 0.59, 0.11); return clamp(dot(texture2D(longeCor, uv + 0.61).rgb, p) / dot(texture2D(longeCor, uv + 0.61, 16.0).rgb, p), 0.6, 1.5); }`;
  const forcaMapa = { value: 0 }; // 0 até o mapa chegar: sem ele o solo fica só com a foto de perto
  const mapa = new THREE.TextureLoader().load('assets/texturas/lua_nasa.jpg', () => { forcaMapa.value = 1; }, undefined,
    (e) => console.warn('Mapa da Lua não carregou.', e));
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.generateMipmaps = false; // com mipmaps, a emenda de longitude vira um risco
  mapa.minFilter = THREE.LinearFilter;
  mat.addEventListener('dispose', () => mapa.dispose()); // fica nos uniforms, fora do alcance de disposeGroup

  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, longe, { mapaLua: { value: mapa }, forcaMapa, giroMapa: { value: new THREE.Matrix3().set(...giro) } });
    sh.vertexShader = `varying vec3 vPosLua;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPosLua = position;')}`;
    sh.fragmentShader = `uniform sampler2D mapaLua;\nuniform float forcaMapa;\nuniform mat3 giroMapa;\nvarying vec3 vPosLua;\n${amostra}\n${sh.fragmentShader}`
      .replace('#include <map_fragment>', `${THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'solo( map, vMapUv )')}
#ifdef USE_MAP
  diffuseColor.rgb *= razaoLonge(vMapUv);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.8); // a foto puxa para o marrom
#endif
  {
    vec3 r = giroMapa * normalize(vPosLua);
    vec2 g = vec2(atan(r.y, r.x) / 6.2831853 + 0.5, asin(clamp(r.z, -1.0, 1.0)) / 3.1415927 + 0.5);
    float v = dot(texture2D(mapaLua, g).rgb, vec3(0.3, 0.59, 0.11)) / 0.495; // 0,495 = brilho médio do mapa (linear)
    float longe = smoothstep(35.0, 160.0, length(vViewPosition)); // some perto do chão
    diffuseColor.rgb *= mix(1.0, clamp(v, 0.45, 1.9), forcaMapa * longe);
  }`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'soloRelevo( normalMap, vNormalMapUv )'));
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
  if (!umaEscala) {
    Promise.all(['lua_longe_diff', 'lua_longe_nor_gl'].map((n) => loader.loadAsync(`assets/texturas/${n}.jpg`))).then(([cor, relevo]) => {
      for (const t of [cor, relevo]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
      cor.colorSpace = THREE.SRGBColorSpace;
      longe.longeCor.value.dispose(); longe.longeRelevo.value.dispose();
      longe.longeCor.value = cor; longe.longeRelevo.value = relevo;
      mat.addEventListener('dispose', () => { cor.dispose(); relevo.dispose(); });
    }, (e) => console.warn('Segunda foto do solo da Lua não carregou.', e));
  }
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

// Solo de Bennu: Rocks Ground 09 do Poly Haven (CC0), já acinzentada e escurecida (~4% de albedo). uv: 1 unidade = 40 m,
// foto a cada 40/REPETE m. Até a foto chegar (ou se falhar) fica a textura pintada por código.
const REPETE_BENNU = 3;
export function materialSoloBennu(textura) {
  const mat = new THREE.MeshStandardMaterial({ map: textura, roughness: 1, metalness: 0 });
  const loader = new THREE.TextureLoader();
  Promise.all(['bennu_diff', 'bennu_nor_gl'].map((n) => loader.loadAsync(`assets/texturas/${n}.jpg`))).then(([cor, relevo]) => {
    for (const t of [cor, relevo]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(REPETE_BENNU, REPETE_BENNU); }
    cor.colorSpace = THREE.SRGBColorSpace;
    mat.map = cor;
    mat.normalMap = relevo;
    mat.needsUpdate = true;
    mat.addEventListener('dispose', () => { cor.dispose(); relevo.dispose(); });
  }, (e) => console.warn('Textura do solo de Bennu não carregou.', e));
  return mat;
}

// Solo de Marte: fotos do Poly Haven (CC0). uv: 1 unidade = 40 m. De perto, Red Laterite Soil Stones a cada 5 m
// (cor e pedrinhas); a cada 80 m, Dirt Aerial 03, só manchas claras e escuras, para a repetição não marcar.
// De longe, a cor vem do mapa real (Viking, NASA/JPL/USGS), alinhado por giro (js/render/mapa-lua.js).
export function materialSoloMarte(textura, giro, raio) {
  const mat = new THREE.MeshStandardMaterial({ map: textura, roughness: 1, metalness: 0 });
  const lisa = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
  const uniforms = { solo: { value: lisa() }, soloLonge: { value: lisa() }, relevoLonge: { value: lisa() }, rochaCor: { value: lisa() }, rochaRelevo: { value: lisa() }, dunaRelevo: { value: lisa() }, lavaCor: { value: lisa() }, lavaRelevo: { value: lisa() } };
  const temFoto = { value: 0 }; // 0 até as fotos chegarem (ou se falharem): fica a textura pintada por código
  const temMapa = { value: 0 }; // 0 até o mapa chegar: sem ele ficam só as fotos de perto
  const mapa = new THREE.TextureLoader().load('assets/texturas/marte_nasa.jpg', () => { temMapa.value = 1; }, undefined,
    (e) => console.warn('Mapa de Marte não carregou.', e));
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.generateMipmaps = false; // com mipmaps, a emenda de longitude vira um risco
  mapa.minFilter = THREE.LinearFilter;
  mat.addEventListener('dispose', () => { mapa.dispose(); Object.values(uniforms).forEach((u) => u.value.dispose()); }); // ficam fora do alcance de disposeGroup
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { temFoto, temMapa, raioMarte: { value: raio }, mapaMarte: { value: mapa }, giroMapa: { value: new THREE.Matrix3().set(...giro) } });
    sh.vertexShader = `attribute vec3 marte2;\nvarying vec3 vMarte2;\nvarying vec3 vPosMarte;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPosMarte = position;\n  vMarte2 = marte2;')}`;
    sh.fragmentShader = `uniform sampler2D mapaMarte;\nuniform float temMapa;\nuniform mat3 giroMapa;\nvarying vec3 vPosMarte;\nuniform sampler2D solo;\nuniform sampler2D soloLonge;\nuniform sampler2D relevoLonge;\nuniform float temFoto;
uniform sampler2D rochaCor;\nuniform sampler2D rochaRelevo;\nuniform sampler2D dunaRelevo;\nuniform sampler2D lavaCor;\nuniform sampler2D lavaRelevo;\nuniform float raioMarte;\nvarying vec3 vMarte2;
// nos paredões a foto é projetada pela altura, para não esticar (u e z somados: serve a paredões virados para os dois lados)
vec2 uvRocha(vec2 uv) { return vec2((uv.x + uv.y) * 4.0, (length(vPosMarte) - raioMarte) / 10.0 + uv.y * 2.0); }
vec4 relevoMarte(sampler2D t, vec2 uv) {
  vec3 n = mix(texture2D(t, uv * 8.0).xyz, texture2D(dunaRelevo, uv * 6.0).xyz, vMarte2.y);
  n = mix(n, texture2D(rochaRelevo, uvRocha(uv)).xyz, vMarte2.x);
  n = mix(n, texture2D(lavaRelevo, uv * 6.0).xyz, vMarte2.z); // lava: basalto rachado
  return vec4(normalize(n + texture2D(relevoLonge, uv * 0.5).xyz - 1.0) * 0.5 + 0.5, 1.0);
}
${sh.fragmentShader}`
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 p = vec3(0.3, 0.59, 0.11);
    float longe = dot(texture2D(soloLonge, vMapUv * 0.5).rgb, p) / dot(texture2D(soloLonge, vMapUv * 0.5, 16.0).rgb, p); // 16: a média da foto
    vec3 foto = texture2D(solo, vMapUv * 8.0).rgb * vec3(2.4, 2.1, 1.6); // a laterita é escura: clareada para o laranja de Marte
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * foto * clamp(longe, 0.65, 1.35), temFoto);
    vec3 r = giroMapa * normalize(vPosMarte);
    vec3 real = texture2D(mapaMarte, vec2(atan(r.y, r.x) / 6.2831853 + 0.5, asin(clamp(r.z, -1.0, 1.0)) / 3.1415927 + 0.5)).rgb;
    // o mosaico é apagado e azulado nas sombras: o brilho dele escolhe a cor, do marrom ao laranja vivo (valores lineares)
    float v = dot(real, p);
    vec3 laranja = mix(mix(vec3(0.10, 0.035, 0.021), vec3(0.36, 0.095, 0.028), smoothstep(0.02, 0.12, v)), vec3(0.75, 0.23, 0.062), smoothstep(0.12, 0.30, v));
    real = mix(laranja, real, 0.2);
    float grao = mix(1.0, clamp(dot(foto, p) / dot(texture2D(solo, vMapUv * 8.0, 16.0).rgb * vec3(2.4, 2.1, 1.6), p), 0.6, 1.4), temFoto * (1.0 - vMarte2.x)); // no paredão o grão do chão ficaria esticado
    float longeCam = smoothstep(35.0, 160.0, length(vViewPosition));
    // perto: pedrinhas na cor do lugar; longe: o mapa, com um resto das manchas de 80 m
    diffuseColor.rgb = mix(diffuseColor.rgb, real * mix(grao, clamp(longe, 0.85, 1.15), longeCam), temMapa * mix(0.6, 1.0, max(longeCam, vMarte2.x)));
    float pedra = dot(texture2D(rochaCor, uvRocha(vMapUv)).rgb, p) / dot(texture2D(rochaCor, uvRocha(vMapUv), 16.0).rgb, p);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * clamp(pedra, 0.4, 1.8) * vec3(0.78, 0.72, 0.7), vMarte2.x); // rocha: mais escura e menos vermelha
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.16, 1.07, 0.86), vMarte2.y); // areia: mais clara e amarelada
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(vec3(1.0), vec3(0.42, 0.4, 0.42), vMarte2.z), texture2D(lavaCor, vMapUv * 6.0).rgb * 1.8, vMarte2.z * temFoto); // lava: basalto escuro (dark_rock), 1 ladrilho a cada ~7 m
  }`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'relevoMarte( normalMap, vNormalMapUv )'));
  };
  const loader = new THREE.TextureLoader();
  Promise.all(['marte_diff', 'marte_nor_gl', 'marte_longe_diff', 'marte_longe_nor_gl', 'marte_rocha_diff', 'marte_rocha_nor_gl', 'marte_duna_nor_gl', 'marte_lava_diff', 'marte_lava_nor_gl'].map((n) => loader.loadAsync(`assets/texturas/${n}.jpg`))).then((fotos) => {
    for (const t of fotos) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    const [perto, relevo, longe, relevoLonge, rocha, rochaRelevo, duna, lava, lavaRelevo] = fotos;
    perto.colorSpace = longe.colorSpace = rocha.colorSpace = lava.colorSpace = THREE.SRGBColorSpace;
    for (const [nome, foto] of [['solo', perto], ['soloLonge', longe], ['relevoLonge', relevoLonge], ['rochaCor', rocha], ['rochaRelevo', rochaRelevo], ['dunaRelevo', duna], ['lavaCor', lava], ['lavaRelevo', lavaRelevo]]) { uniforms[nome].value.dispose(); uniforms[nome].value = foto; }
    mat.normalMap = relevo;
    mat.normalScale.set(1.5, 1.5);
    temFoto.value = 1;
    mat.needsUpdate = true;
  }, (e) => console.warn('Textura do solo de Marte não carregou.', e));
  return mat;
}
