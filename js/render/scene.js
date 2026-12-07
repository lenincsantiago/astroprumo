import * as THREE from 'three';
import { gravityAt } from '../physics.js';
import { raioDe, bodyOf, semChao } from '../bodies.js';
import { terrainHeightAt, groundRadius } from '../terrain.js';
import { localFrame, altitude as altitudeOf } from '../orbit.js';
import { modificadoresDe, orientarTerra, orientarJupiter } from '../missions.js';
import { alvoEstado } from '../docking.js';
import { createEstacao } from './estacao.js';
import { createDeposito } from './deposito.js';
import { montarLua, disposeGroup } from './moon.js';
import { createSky } from './sky.js';
import { orientarCeu } from '../ceu.js';
import { createLanderModel } from './lander.js';
import { createLanterna } from './lanterna.js';
import { lanternaLigada } from '../lanterna.js';
import { ParticlePool } from './particles.js';
import { createCameraRig } from './camera.js';
import { tierSettings, nextLowerTier } from './quality.js';
import { definirPlaneta } from './sombra-planeta.js';
import { solNoPonto } from '../sombra-planeta.js';
import { luzPosicao, VERMELHA, VERDE, BRANCA } from './posicao.js';
import { createSombraModulo } from './sombra-modulo.js';
import { definirPreenchimento } from './luz-preenchimento.js';
import { direcaoDoSol } from '../sombra-rocha.js';
import { exposicaoDe, brilhoEstrelasDe } from '../sol.js';
import { solNoRelevo } from '../sombra-relevo.js';

// Monta a cena 3D inteira. tierKey: 'high' | 'medium' | 'low' (pode baixar ao vivo com downgrade()).
export async function createScene(canvas, level, tierKey, { reducedMotion = false } = {}) {
  let tier = tierSettings(tierKey, reducedMotion);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tierKey !== 'low', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier.pixelRatio));
  renderer.info.autoReset = false; // vários passes por quadro (bloom): somamos e zeramos 1x por quadro
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = tier.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000004);
  scene.fog = new THREE.Fog(0x000004, 600, 3500); // leve escurecimento ao longe (a Lua é uma esfera: não há borda a esconder)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 6000);
  let currentLevel = null;
  const rig = createCameraRig(camera, { reducedMotion, heightAt: (th, ph) => terrainHeightAt(currentLevel, th, ph), raio: () => raioDe(currentLevel) });

  // Sol duro, fixo no mundo por fase; a área da sombra real fica sobre a pista ou segue a sombra do módulo.
  const sunDir = new THREE.Vector3(0, 1, 0);
  const sun = new THREE.DirectionalLight(0xfff4e6, 3.4);
  sun.castShadow = tier.shadows;
  sun.shadow.mapSize.set(tier.shadowMap, tier.shadowMap);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const sombraModulo = createSombraModulo(sun);
  scene.add(sombraModulo.mancha);
  const hemi = new THREE.HemisphereLight(0x3a4a78, 0x1a1816, 0.7); // "céu" = para cima local (muda ao dar a volta na Lua)
  scene.add(hemi);

  const sky = createSky(tier, 'terra');
  scene.add(sky.group);

  const lander = createLanderModel({ reducedMotion });
  scene.add(lander.group);
  lander.usarModelo(); // sem await: o jogo abre já e o modelo entra quando chegar

  const lanterna = createLanterna();
  scene.add(lanterna.group);
  const posicao = new THREE.Group(); // luzes de posição do módulo (só na acoplagem)
  posicao.add(luzPosicao(VERMELHA, -1.8, 0.8, 1), luzPosicao(VERDE, 1.8, 0.8, 1), luzPosicao(BRANCA, 0, -1.2, 1.8));
  posicao.visible = false;
  scene.add(posicao);
  let acesa = false;

  const dust = new ParticlePool(tier.dust, { size: 1.1, opacity: 0.55 });
  const boom = new ParticlePool(tier.explosion, { size: 1.6 });
  const rcs = new ParticlePool(Math.max(60, Math.round(tier.dust / 6)), { size: 0.45, opacity: 0.9 }); // jatos de giro
  scene.add(dust.points, boom.points, rcs.points);
  const engineLight = new THREE.PointLight(0xff9a50, 0, 70, 2); // clarão do motor no chão
  scene.add(engineLight);
  const flash = new THREE.PointLight(0xffaa55, 0, 260, 2);
  scene.add(flash);

  // Bússola: linha discreta e tracejada do módulo até o objetivo (pista, farol, local de amostra ou porta do alvo).
  // Não depende do motor nem da trajetória: só aponta o caminho.
  const guiaGeo = new THREE.BufferGeometry();
  guiaGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const guia = new THREE.Line(guiaGeo, new THREE.LineDashedMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.28, dashSize: 4, gapSize: 12, depthTest: false, fog: false }));
  guia.frustumCulled = false;
  guia.renderOrder = 10;
  guia.visible = false;
  scene.add(guia);

  let moon = null;
  let estadoCena = null; // último estado do espetáculo da missão de escuta
  let alvoObj = null; // estação ou depósito da missão de acoplagem (posição e giro vêm de alvoEstado a cada quadro)
  let exposicao = null; // regulagem da câmera (js/sol.js), aproximada aos poucos
  let sunBase = 3.4; // Sol do mundo atual (3,4 × solFator)
  let dustRgb = [0.55, 0.53, 0.5]; // cor da poeira do mundo atual
  let time = 0;
  let dustCarry = 0;

  // Limpa efeitos (poeira, explosão) e mostra o módulo de novo; o terreno continua.
  function reset() {
    dust.clear(); boom.clear(); rcs.clear(); engineLight.intensity = 0;
    guia.visible = false;
    exposicao = null; // recomeçar (também com R) volta já regulado para o Sol do começo
    lander.group.visible = true;
    acesa = false;
    lanterna.update(false, 0, 0);
    flash.intensity = 0;
    rig.reset();
  }

  // Constrói o terreno em fatias de ~12 ms por quadro (de uma vez eram 2 a 3 s de tela parada).
  // A promessa vale true quando o chão da fase está pronto, false se a fase mudou no meio.
  let obra = Promise.resolve(true), vez = 0;
  function construir(lv) {
    const minha = ++vez, passos = montarLua(lv, tier);
    return new Promise((ok, erro) => {
      const fatia = () => {
        if (minha !== vez) { ok(false); return; }
        try {
          const t0 = performance.now(); let r;
          do r = passos.next(); while (!r.done && performance.now() - t0 < 12);
          if (!r.done) { requestAnimationFrame(fatia); return; }
          // shaders compilados antes de o chão entrar na cena: senão o primeiro quadro com ele para a tela
          renderer.compileAsync(r.value, camera, scene).catch(() => {}).then(() => {
            if (minha !== vez) { disposeGroup(r.value); ok(false); return; }
            moon = r.value;
            scene.add(moon);
            ok(true);
          });
        } catch (e) { erro(e); }
      };
      requestAnimationFrame(fatia);
    });
  }

  function setLevel(lv) {
    definirPlaneta(semChao(lv) ? 0 : raioDe(lv)); // no lado da noite o planeta tapa o Sol
    definirPreenchimento(lv); // luz de dia ou de noite conforme o lugar
    sky.setJupiter(orientarJupiter(lv), lv.luas);
    sky.setTerra(orientarTerra(lv)); // também ao reiniciar: o giro lento não se acumula
    if (lv !== currentLevel) {
      sunDir.fromArray(direcaoDoSol(lv)).normalize();
      const corpo = bodyOf(lv);
      // Visual do mundo: céu, neblina de poeira (Marte), cor e força do Sol, cor da poeira e o corpo no céu.
      scene.background = new THREE.Color(corpo.ceu.fundo);
      scene.fog = corpo.ceu.neblina ? new THREE.Fog(corpo.ceu.neblina, 400, 4200) : corpo.id === 'lua' || corpo.id === 'europa' ? new THREE.Fog(corpo.ceu.fundo, 1e5, 2e5) // Lua e Europa: sem ar, o longe fica nítido (o objeto continua, para não recompilar os shaders)
        : new THREE.Fog(corpo.ceu.fundo, 600, 3500);
      sunBase = 3.4 * corpo.solFator;
      sun.color.set(corpo.id === 'marte' ? 0xffe8cc : corpo.id === 'europa' ? 0xeaf2ff : 0xfff4e6);
      dustRgb = corpo.corPoeira;
      sky.setCorpo(corpo.corpoNoCeu);
      sky.setSol(sunDir, corpo.solGraus);
      // Céu real girado pelo eixo do corpo; Marte tem céu próprio (js/render/ceu-marte.js).
      sky.setCeu(orientarCeu(lv)); sky.setMundo(lv);
      const noite = modificadoresDe(lv).includes('noite');
      // noite: sem Sol, só uma luz fraca de fundo (Terra/estrelas), para a Lua não sumir do céu; o resto é lanterna e farol
      sun.intensity = sunBase;
      sun.visible = !noite; hemi.intensity = noite ? 0.3 : 0.7;
      if (moon) { scene.remove(moon); disposeGroup(moon); moon = null; }
      currentLevel = lv;
      obra = construir(lv);
      if (alvoObj) { scene.remove(alvoObj); disposeGroup(alvoObj); alvoObj = null; }
      if (lv.alvo) {
        alvoObj = lv.alvo.tipo === 'estacao' ? createEstacao(lv.alvo.rs) : createDeposito(lv.alvo.rs);
        // Linha de aproximação: tracejado verde saindo da porta (40 m) no eixo dela; gira junto com o alvo.
        const rs = lv.alvo.rs ?? (lv.alvo.tipo === 'estacao' ? 6 : 4), dir = lv.alvo.tipo === 'estacao' ? [-1, 0] : [0, 1];
        const corredor = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(dir[0] * rs, dir[1] * rs, 0), new THREE.Vector3(dir[0] * (rs + 40), dir[1] * (rs + 40), 0)]),
          new THREE.LineDashedMaterial({ color: 0x6fffb0, transparent: true, opacity: 0.8, dashSize: 1, gapSize: 1, depthTest: false, fog: false, toneMapped: false }),
        );
        corredor.computeLineDistances();
        corredor.renderOrder = 10;
        alvoObj.add(corredor);
        alvoObj.userData.corredor = corredor;
        scene.add(alvoObj);
      }
    }
    reset();
    return obra;
  }

  // Composer só com bloom ligado (carregado sob demanda: aparelhos fracos não baixam isso).
  let composer = null;
  if (tier.bloom) {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
    ]);
    // Alvo com MSAA: o composer não herda o antialias do canvas.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.3, 1.0));
    composer.addPass(new OutputPass());
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  const pronto = setLevel(level);
  resize();
  await pronto;

  // Compila os shaders antes do primeiro quadro (a chama fica invisível, então precisa ser forçada).
  lander.flame.mesh.visible = true;
  await renderer.compileAsync(scene, camera);
  lander.flame.mesh.visible = false;

  // Baixa um nível de qualidade (pixel ratio, sombra, bloom, poeira). Retorna o novo nível ou null.
  // Os shaders do nível novo são compilados antes e a troca só vem 1 s depois, para o jogo não engasgar nela.
  let trocando = false;
  function downgrade() {
    const next = nextLowerTier(tierKey);
    if (!next || trocando) return null;
    trocando = true;
    renderer.compile(scene, camera); // só dispara a compilação (sem composer: é como o nível novo desenha)
    setTimeout(() => {
      trocando = false;
      tierKey = next;
      tier = tierSettings(next, reducedMotion);
      const pr = Math.min(window.devicePixelRatio, tier.pixelRatio);
      renderer.setPixelRatio(pr);
      sky.setPixelRatio(pr);
      composer?.setPixelRatio(pr);
      // Sem desligar castShadow: isso recompila todos os shaders (~0,5 s parado). Só para de redesenhar a sombra e a esconde.
      if (!tier.shadows) { sun.shadow.autoUpdate = false; sun.shadow.intensity = 0; }
      resize();
    }, 1000);
    return next;
  }

  const rnd = (a, b) => a + Math.random() * (b - a);

  // 0..1: quanto o chão em theta (no plano do voo) recebe o Sol, contando o relevo.
  function solSobreOChao(lv, theta) {
    const R = raioDe(lv), altura = (t, f) => terrainHeightAt(lv, t, f), r = R + altura(theta, 0) + 0.3;
    return solNoRelevo([r * Math.sin(theta), r * Math.cos(theta), 0], sunDir.toArray(), R, altura, 200);
  }

  return {
    renderer, camera, scene, downgrade, setLevel, resize,
    get lanternaAcesa() { return acesa; },
    get level() { return currentLevel; },
    get tierKey() { return tierKey; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs?.length ?? 0 }),
    // Lê o estado da física e atualiza tudo que se vê. frameDt = tempo real do quadro.
    // rotate = -1|0|1: a tecla de giro apertada (para os jatos de giro).
    // manual = escolha do jogador para a lanterna (null = automática).
    update(state, frameDt, rotate = 0, showTrail = true, simTime = 0, manual = null) {
      time += frameDt;
      moon?.userData.tick?.(time, state);
      const lv = currentLevel;
      lander.group.position.set(state.x, state.y, 0);
      lander.group.rotation.z = -state.angle; // ângulo positivo = direita (horário)
      lander.flame.update(lander.group.visible ? state.throttleApplied : 0, time);

      const fr = localFrame(state);
      const altitude = altitudeOf(state, lv);
      hemi.position.set(fr.up.x, fr.up.y, 0);

      const sol = fr.up.x * sunDir.x + fr.up.y * sunDir.y;
      const al = lv.alvo ? alvoEstado(lv, simTime) : null;
      // na acoplagem em órbita o que decide é o módulo ter Sol; o farol mira o alvo
      const moduloAoSol = al && !semChao(lv) ? solNoPonto([state.x, state.y, 0], sunDir.toArray(), raioDe(lv)) : undefined;
      // perto do chão, um morro na frente do Sol também escurece o lugar
      const relevo = !al && !semChao(lv) && sol > 0 && altitude < 60 ? solSobreOChao(lv, fr.theta) : 1;
      acesa = lanternaLigada(acesa, { sol, noite: modificadoresDe(lv).includes('noite'), semChao: semChao(lv), manual, moduloAoSol, relevo });
      const alvoExp = lv.sol && !semChao(lv) ? exposicaoDe(sol) : 1; // órbitas: como antes
      exposicao = exposicao === null ? alvoExp : exposicao + (alvoExp - exposicao) * Math.min(1, frameDt * 1.5);
      renderer.toneMappingExposure = exposicao;
      lanterna.group.position.copy(lander.group.position);
      lanterna.group.rotation.z = lander.group.rotation.z;
      lanterna.update(acesa && lander.group.visible, fr.vt, altitude, al ? Math.max(0, Math.hypot(state.x - al.x, state.y - al.y) - 3) : null, moduloAoSol ?? 1); // espaço profundo: sempre ao Sol // some junto com o módulo na explosão
      posicao.position.copy(lander.group.position);
      posicao.rotation.z = lander.group.rotation.z;
      posicao.visible = al !== null && lander.group.visible;

      // Poeira: sai do solo abaixo do motor quando perto dele. Velocidades em (tangente, para cima) -> (x, y).
      const reach = 22;
      if (lander.group.visible && state.throttleApplied > 0.05 && altitude < reach) {
        dustCarry += frameDt * state.throttleApplied * (1 - altitude / reach) * tier.dust * 0.5;
        const gr = groundRadius(lv, fr.theta) + 0.3;
        while (dustCarry >= 1) {
          dustCarry -= 1;
          const side = Math.random() < 0.5 ? -1 : 1;
          const sp = rnd(6, 22) * (1 - altitude / (reach * 1.3));
          const along = rnd(-1, 1), vt = side * sp, vu = rnd(0.5, 3);
          dust.emit(
            fr.up.x * gr + fr.tan.x * along, fr.up.y * gr + fr.tan.y * along, rnd(-1.5, 1.5),
            fr.tan.x * vt + fr.up.x * vu, fr.tan.y * vt + fr.up.y * vu, rnd(-5, 5),
            rnd(1.2, 2.6), ...dustRgb,
          );
        }
      }
      // Jatos de giro: o de cima sopra contra o sentido do giro e o de baixo a favor (puffs brancos curtos).
      if (rotate !== 0 && lander.group.visible && state.status === 'flying') {
        const ca = Math.cos(state.angle), sa = Math.sin(state.angle); // eixo x local do módulo no mundo = (ca, -sa)
        for (const [lx, ly, dir] of [[-rotate * 1.3, 1.3, -rotate], [rotate * 1.3, -0.4, rotate]]) {
          const px = state.x + lx * ca + ly * sa, py = state.y - lx * sa + ly * ca;
          rcs.emit(px, py, rnd(-0.3, 0.3), state.vx + dir * ca * 9, state.vy - dir * sa * 9, rnd(-1, 1), rnd(0.15, 0.32), 0.9, 0.92, 1);
        }
      }
      rcs.update(frameDt, 0, 0, 1.5);
      // Clarão do motor sobre o solo: forte perto dele, fraco no alto.
      const glow = lander.group.visible ? state.throttleApplied * (altitude < 40 ? 1 : 0.35) : 0;
      engineLight.intensity = 900 * glow;
      engineLight.position.set(state.x - Math.sin(state.angle) * 3, state.y - Math.cos(state.angle) * 3, 1);
      const g = gravityAt(fr.r, lv);
      const gx = -g * fr.up.x, gy = -g * fr.up.y;
      dust.update(frameDt, gx * 0.6, gy * 0.6, 0.9);
      boom.update(frameDt, gx, gy, 0.15);
      flash.intensity *= Math.exp(-5 * frameDt);

      // Bússola: só voando, e some perto do objetivo (menos de 40 m), onde os marcos da pista/farol já guiam.
      let alvoX, alvoY;
      if (al) { alvoX = al.portX; alvoY = al.portY; }
      else { const th = lv.platform.angle, rr = raioDe(lv) + terrainHeightAt(lv, th); alvoX = rr * Math.sin(th); alvoY = rr * Math.cos(th); }
      guia.visible = showTrail && state.status === 'flying' && lander.group.visible && Math.hypot(alvoX - state.x, alvoY - state.y) > 40;
      if (guia.visible) {
        const g = guiaGeo.attributes.position.array;
        g[0] = state.x; g[1] = state.y; g[2] = 0; g[3] = alvoX; g[4] = alvoY; g[5] = 0;
        guiaGeo.attributes.position.needsUpdate = true;
        guia.computeLineDistances();
      }

      sombraModulo.update(lv, state, sunDir, altitude, tier.shadows, lander.group.visible, moon?.userData.alturaEm);
      let ex = null;
      if (alvoObj) { // alvo no instante da simulação: posição, giro e luzes
        const a = al;
        alvoObj.position.set(a.x, a.y, 0);
        alvoObj.rotation.z = -a.ang;
        alvoObj.userData.tick?.(time);
        alvoObj.userData.corredor.visible = state.status === 'flying'; // acoplado: a linha some
        ex = { alcance: Math.hypot(state.x - a.x, state.y - a.y), alvo: { x: a.x, y: a.y }, livre: semChao(lv) };
      }
      rig.update(state.x, state.y, altitude, frameDt, ex);
      sky.update(camera.position, frameDt, altitude, ['lua', 'europa'].includes(bodyOf(lv).id) ? brilhoEstrelasDe(sol) : undefined);
    },
    // Espetáculo da missão de escuta (js/render/oceano.js); dt = 0 com o jogo parado.
    cena(estado, dt) { estadoCena = estado; moon?.userData.cena?.(estado, dt, reducedMotion); },
    get estadoCena() { return estadoCena; },
    tremor(quanto) { rig.shake(quanto); }, // gelo se mexendo (a câmera ignora com "menos movimento")
    // Toque suave/duro no chão: nuvem de poeira em volta dos pés (a câmera não treme).
    touch(state) {
      const fr = localFrame(state), gr = groundRadius(currentLevel, fr.theta) + 0.3;
      const speed = Math.min(2.5, Math.abs(fr.vr));
      for (let i = 0; i < tier.dust * 0.3; i++) {
        const dir = Math.random() < 0.5 ? -1 : 1, sp = rnd(1.5, 4 + speed * 3), up = rnd(0.2, 1.5);
        dust.emit(
          fr.up.x * gr + fr.tan.x * dir * rnd(0.5, 2), fr.up.y * gr + fr.tan.y * dir * rnd(0.5, 2), rnd(-1.5, 1.5),
          fr.tan.x * dir * sp + fr.up.x * up, fr.tan.y * dir * sp + fr.up.y * up, rnd(-sp, sp),
          rnd(1.5, 3), ...dustRgb,
        );
      }
    },
    explode(state) {
      lander.group.visible = false;
      const n = boom.count, fr = localFrame(state);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = rnd(3, 28);
        const vt = Math.cos(a) * s, vu = Math.abs(Math.sin(a)) * s * 0.8 + rnd(0, 8);
        const hot = Math.random();
        boom.emit(state.x, state.y, 0, fr.tan.x * vt + fr.up.x * vu, fr.tan.y * vt + fr.up.y * vu, rnd(-14, 14), rnd(1.2, 3.2), 1, 0.35 + 0.55 * hot, 0.08 + 0.5 * hot * hot);
      }
      flash.position.set(state.x + fr.up.x * 3, state.y + fr.up.y * 3, 6);
      flash.intensity = reducedMotion ? 1200 : 4000; // clarão menor para quem pediu menos movimento
      rig.shake(2.2);
    },
    render() { renderer.info.reset(); composer && tier.bloom ? composer.render() : renderer.render(scene, camera); },
  };
}
