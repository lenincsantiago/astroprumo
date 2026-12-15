// Liga tudo: física (passo fixo), render 3D, entrada, interface, áudio e estado da campanha.
import { createFixedStepper } from './loop.js';
import { createScene } from './render/scene.js';
import { LEVELS } from './levels.js';
import { createLander, step, prepararDecolagem, circularSpeed } from './physics.js';
import { raioDe } from './bodies.js';
import { localFrame, altitude as altitudeOf, padOffset, isStranded, emOrbita, semVolta, alturaNaPista } from './orbit.js';
import { evaluateLanding, computeScore, isOutOfBounds } from './scoring.js';
import { createGame, safeStorage } from './game-state.js';
import { TIERS, detectTier, prefersReducedMotion } from './render/quality.js';
import { createFpsGovernor } from './render/fps-governor.js';
import { createInput } from './input/input.js';
import { createAudio } from './audio/engine-audio.js';
import { createHud } from './ui/hud.js';
import { createScreens } from './ui/screens.js';
import { T } from './ui/strings.pt-br.js';
import { MISSOES } from './ui/missions.pt-br.js';
import { textoResultado } from './ui/resultado.js';
import { objetivoDe, temEspera, temVolta } from './missions.js';
import { criarFuga, passoFuga, avisoMuralha, estaloEm, cenaDoGelo } from './som-oceano.js';
import { avisoOlimpo } from './marte.js';
import { wrapAngle } from './terrain.js';
import { checarAcoplagem, acoplar, relativo, assistente } from './docking.js';

export const FIXED_DT = 1 / 120;
const MAX_STEPS = 5;
const HOLD_CRASH_MS = 1900; // tempo vendo a explosão antes da tela de resultado
const HOLD_LAND_MS = 1400;

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const showDebug = params.has('debug');
const tierKey = Object.hasOwn(TIERS, params.get('q') ?? '') ? params.get('q') : detectTier();
const reducedMotion = prefersReducedMotion();

const storage = safeStorage();
const game = createGame(storage, LEVELS.length);
const audio = createAudio(storage);

let view;
try {
  view = await createScene($('game'), LEVELS[0], tierKey, { reducedMotion });
} catch (erro) {
  // WebGL indisponível (GPU desativada, navegador antigo): avisa em vez de tela preta.
  console.error(erro);
  $('carregando').remove();
  const aviso = document.createElement('p');
  aviso.className = 'aviso';
  aviso.setAttribute('role', 'alert');
  aviso.textContent = T.semWebgl;
  document.body.append(aviso);
  throw erro;
}

$('carregando').remove(); // só chega aqui com o three.js carregado e o 3D funcionando
const hud = createHud($('hud'));
// ?semgovernador (só diagnóstico: tools/): mede e captura a qualidade pedida em ?q=, sem o jogo baixá-la no meio
const governor = params.has('semgovernador') ? { sample: () => false, reset() {} } : createFpsGovernor(); // baixa a qualidade sozinho se o FPS ficar abaixo de 45
const touchEl = $('toque');
const pauseBtn = $('pausa');
const muteBtn = $('mudo');
const lanternBtn = $('lanterna');
const announceEl = $('anuncios');

// ---------- estado da partida ----------
let level = LEVELS[0];
let state = createLander(level);
let simTime = 0;
let resolved = false;
let holdUntil = 0;
let shownPhase = null;
let shownBrief = -1; // fase do briefing que está na tela
let lowFuelSaid = false, noFuelSaid = false;
let lanterna = null; // escolha do jogador (true/false); null = automática, volta a cada reinício da missão
let lanternaDita = false; // último estado mostrado no botão
let touchSeen = false;
let lastRotate = 0; // giro apertado no último passo (jatos de giro: visual e som)
let unloading = null; // descarga em andamento: { total, elapsed, r } (segundos parado antes do resultado)
let subida = null; // missão de retorno, depois da coleta: { pouso: estado no toque, r: resultado do pouso }
let fuga = null; // missão de escuta, depois que o gelo acorda: criarFuga() + proximo (s) do tremor/alarme
let avisando = false, bipeAviso = 0; // aviso de relevo na tela e o próximo bipe (s)
let estaloAntes = 0;
let motivoFim = null; // por que a missão acabou (o espetáculo do gelo precisa saber se foi o vale)
let strandedCheck = 0; // próximo instante (s) em que checa se o módulo ficou preso em órbita sem combustível
let callIdx = 0; // próximo aviso de altitude (100, 50, 25 e 10 m)
const CALLS = [100, 50, 25, 10];

function announce(text) {
  announceEl.textContent = '';
  setTimeout(() => { announceEl.textContent = text; }, 60);
}

// Rótulo do alvo no painel: Farol (resgate), Local (amostra), Base (Lua) ou Pista (outros mundos).
function rotuloAlvo() {
  const tipo = objetivoDe(level).tipo;
  return tipo === 'farol' ? T.hud.farol : tipo === 'amostra' ? T.hud.local : (level.corpo ?? 'lua') === 'lua' ? T.hud.base : T.hud.pista;
}

function startLevel() {
  level = LEVELS[game.levelIndex];
  state = createLander(level);
  simTime = 0; resolved = false; holdUntil = 0; unloading = null; subida = null; fuga = null; avisando = false; estaloAntes = 0; motivoFim = null;
  lowFuelSaid = noFuelSaid = false;
  strandedCheck = 0;
  lanterna = null; paintLanterna(false);
  $('toque-rcs').hidden = !level.rcsFuel; // botões de RCS só nas missões com tanque de RCS
  document.querySelector('[data-touch="rcs-auto"]').hidden = !level.alvo?.assistente; // "Auto" só com o assistente
  const alt0 = altitudeOf(state, level);
  callIdx = CALLS.findIndex((c) => c < alt0); // só avisa as altitudes abaixo da inicial (Bennu começa a 60 m)
  if (callIdx < 0) callIdx = CALLS.length;
  announce((level.start.orbit ? T.anuncios.inicioOrbita : T.anuncios.inicio)(level.id, level.nome, MISSOES[level.id].objetivo));
  input.reset();
  audio.silence();
  view.setLevel(level);
}

function showPreview(index = 0) { // pano de fundo do menu (fase 1) e do briefing (a missão): módulo parado
  unloading = null; subida = null; fuga = null; motivoFim = null;
  level = LEVELS[index];
  state = createLander(level);
  resolved = false;
  lanterna = null;
  audio.silence();
  $('preparando').hidden = false;
  view.setLevel(level).then((feito) => { if (feito) $('preparando').hidden = true; });
}

const actions = {
  play() { audio.unlock(); game.startCampaign(0); },
  begin() { // do briefing para o voo, só com o chão pronto
    $('preparando').hidden = false;
    view.setLevel(LEVELS[game.levelIndex]).then((feito) => {
      if (!feito) return;
      $('preparando').hidden = true;
      if (game.phase === 'briefing') { game.beginMission(); startLevel(); }
    });
  },
  levels() { audio.unlock(); game.openLevelSelect(); },
  back() { game.goMenu(); },
  startLevel(i) { game.startCampaign(i); }, // abre o briefing da fase
  resume() { game.resume(); },
  restart() { game.restartLevel(); startLevel(); },
  retry() { game.restartLevel(); startLevel(); },
  next() { game.nextLevel(); },
  menu() { game.goMenu(); },
  playAgain() { game.startCampaign(0); },
};
const screens = createScreens($('telas'), actions);

// ---------- entrada ----------
function togglePause() {
  if (game.phase === 'playing') game.pause();
  else if (game.phase === 'paused') game.resume();
  else if (game.phase === 'levelSelect' || game.phase === 'briefing') game.goMenu(); // Esc volta da seleção de fase ou do briefing
}
function restartIfPlaying() {
  if (['playing', 'paused', 'result'].includes(game.phase)) actions.restart();
}
function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  paintMute();
  announce(audio.muted ? T.anuncios.somDesligado : T.anuncios.somLigado);
}
function paintMute() {
  muteBtn.textContent = audio.muted ? `${T.hud.som}: desligado` : `${T.hud.som}: ligado`;
  muteBtn.classList.toggle('desligado', audio.muted);
}

function toggleLanterna() {
  if (game.phase === 'playing') lanterna = !view.lanternaAcesa;
}
function paintLanterna(acesa) {
  lanternaDita = acesa;
  lanternBtn.textContent = `${T.hud.lanterna}: ${acesa ? 'ligada' : 'desligada'}`;
}
// Controle de videogame nas telas: direcional ou analógico anda entre os botões, A aperta, B volta.
const botoesDaTela = () => (screens.open ? [...$('telas').querySelectorAll('button:not([disabled])')] : []);
function onNav(passo) {
  const b = botoesDaTela();
  if (!b.length) return;
  const i = b.indexOf(document.activeElement);
  const alvo = b[i < 0 ? 0 : (i + passo + b.length) % b.length];
  alvo.focus({ focusVisible: true });
  alvo.scrollIntoView({ block: 'nearest' });
}
function onConfirm() { const b = botoesDaTela(); if (b.includes(document.activeElement)) { audio.unlock(); document.activeElement.click(); } }
function onBack() { if (screens.open) togglePause(); } // continua a partida pausada ou volta ao menu
const input = createInput({ onPause: togglePause, onRestart: restartIfPlaying, onMute: toggleMute, onLanterna: toggleLanterna, onNav, onConfirm, onBack, emMenu: () => screens.open }, touchEl);
// Clique de mouse não deve deixar o foco no botão: senão Espaço (motor) acionaria o botão.
const onClick = (fn) => (e) => { fn(); if (e.detail > 0) e.currentTarget.blur(); };
pauseBtn.addEventListener('click', onClick(togglePause));
muteBtn.addEventListener('click', onClick(toggleMute));
lanternBtn.addEventListener('click', onClick(toggleLanterna));
paintMute();

// O navegador só libera o áudio após um gesto do usuário.
const firstGesture = () => audio.unlock();
addEventListener('pointerdown', firstGesture, { once: true });
addEventListener('keydown', firstGesture, { once: true });
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touchSeen = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });

// ---------- pouso ----------
function resolveLanding(forced) {
  const r = forced ?? evaluateLanding(state, level);
  const objetivo = objetivoDe(level);
  if (temEspera(objetivo) && r.outcome !== 'crash') {
    // Pousou: a carga sai em `segundos` s com o módulo parado. O resultado só vem depois (pausar congela a contagem).
    resolved = true;
    audio.silence();
    if (objetivo.tipo !== 'acoplagem') { audio.landing(r.outcome); view.touch(state); } // acoplagem: sem poeira nem baque
    else audio.ping();
    unloading = { total: objetivo.segundos, elapsed: 0, r };
    const anuncio = { amostra: 'coletando', acoplagem: 'travando', retorno: 'recolhendo', escuta: 'escutando' }[objetivo.tipo] ?? 'descarregando';
    announce(T.anuncios[anuncio](objetivo.segundos));
    return;
  }
  finalizeLanding(r, false);
}

// Velocidade para o lado que vence a missão de retorno, na altitude mínima (o texto mostra o número arredondado).
const velocidadeDeOrbita = () => Math.round(circularSpeed(raioDe(level) + level.objetivo.altitude, level));

// Missão de retorno: carga recolhida, o voo continua da pista até a órbita.
function decolar(r) {
  subida = { pouso: { ...state }, r };
  prepararDecolagem(state, level);
  resolved = false; strandedCheck = 0;
  input.reset();
  lastThrottle = -1; // o áudio foi silenciado na coleta: religa o ronco
  if (level.objetivo.tipo !== 'escuta') { announce(T.anuncios.decole(level.objetivo.altitude, velocidadeDeOrbita())); return; }
  fuga = { ...criarFuga(level.objetivo), total: level.objetivo.fuga, relogio: 0, tempo: 0 };
  audio.estrondo();
  announce(T.anuncios.acordou(level.objetivo.fuga, level.objetivo.alturaSegura));
}

// Quanto o gelo está agitado (0 = quieto): cresce nos últimos 5 s da escuta e segue forte na fuga.
function agitacao() {
  if (level.objetivo?.tipo !== 'escuta') return 0;
  if (unloading) return 0.25 + 0.75 * Math.max(0, (unloading.elapsed - unloading.total + 5) / 5);
  return fuga && !fuga.saiu && !resolved ? 1 : 0;
}

// Ronco sísmico e estalos, no mesmo relógio do gráfico.
function somDaMissao(dt) {
  const n = game.phase === 'playing' ? agitacao() : 0;
  audio.setGelo(n);
  if (!n) return;
  if (fuga) fuga.tempo += dt;
  const v = estaloEm(unloading ? unloading.elapsed : fuga.tempo);
  if (v > 0.4 && estaloAntes <= 0.4) audio.estalo(0.4 + 0.6 * n);
  estaloAntes = v;
}

// Aviso antes da muralha do vale (Europa) ou do Monte Olimpo (Marte): a câmera não mostra o obstáculo a tempo.
function avisoDeRelevo(dt, vt, alt) {
  let d = null;
  if ((level.terrain.vale || level.terrain.vulcao) && game.phase === 'playing' && state.status === 'flying' && !subida && !resolved) {
    const theta = Math.atan2(state.x, state.y);
    d = level.terrain.vulcao ? avisoOlimpo(level, theta, vt, Math.hypot(state.x, state.y) - raioDe(level))
      : avisoMuralha(raioDe(level) * wrapAngle(theta - level.platform.angle), vt, alturaNaPista(state, level));
  }
  if (d === null) { avisando = false; return null; }
  const texto = (level.terrain.vulcao ? T.hud.vulcao : T.hud.muralha)(d);
  if (!avisando) { avisando = true; bipeAviso = 0; announce(texto); }
  bipeAviso -= dt;
  if (bipeAviso <= 0) { audio.ping(); bipeAviso = 0.8; }
  return texto;
}

// O gelo acordado: tremor, alarme e a contagem até o módulo passar das muralhas.
function andarFuga(dt) {
  const antes = Math.ceil(fuga.restante), r = passoFuga(fuga, dt, alturaNaPista(state, level));
  if (r === 'saiu') { announce(T.anuncios.saiu(level.objetivo.altitude, velocidadeDeOrbita())); audio.ping(); return; }
  if (r === 'rompeu') { view.tremor(2.5); state.status = 'touched'; resolveLanding({ outcome: 'crash', reasons: ['vale_rompeu'] }); return; }
  fuga.relogio -= dt;
  if (fuga.relogio <= 0) { fuga.relogio = 0.5; view.tremor(0.6); }
  const agora = Math.ceil(fuga.restante);
  if (agora !== antes) { audio.ping(); if (agora === 10 || agora === 5) announce(T.anuncios.restam(agora)); }
}

// Fecha a missão: pontos e tela de resultado. jaPousou = o som e a poeira do toque já foram feitos (descarga).
function finalizeLanding(r, jaPousou) {
  // retorno: precisão e suavidade vêm do pouso; o combustível, do fim da subida
  const score = computeScore(subida ? { ...subida.pouso, fuel: state.fuel } : state, level, r.outcome);
  game.finishLanding({ outcome: r.outcome, score, reasons: r.reasons, medidas: r.medidas, objetivo: objetivoDe(level).tipo });
  resolved = true;
  audio.silence();
  motivoFim = r.reasons[0] ?? 'fim';
  const carga = r.reasons.includes('carga_danificada') || r.reasons.includes('amostra_danificada') || r.reasons.includes('acoplagem_brusca'); // contato ruim sem explosão // pouso duro com carga/amostra: o módulo fica inteiro, o que ele leva se perde
  if (r.outcome === 'crash' && !carga) { view.explode(state); audio.explosion(); }
  else if (!jaPousou) { audio.landing(carga ? 'hard' : r.outcome); if (!level.alvo) view.touch(state); }
  holdUntil = performance.now() + (r.outcome === 'crash' ? HOLD_CRASH_MS : jaPousou ? 300 : HOLD_LAND_MS);
  announce(textoResultado({ ...r, objetivo: objetivoDe(level).tipo }).titulo);
}

const stepper = createFixedStepper((dt) => {
  if (resolved || state.status !== 'flying') return;
  let ev = null;
  const inp = input.read(dt);
  if (level.alvo?.assistente) inp.rcs = assistente(inp.rcs, relativo(state, level, simTime));
  lastRotate = inp.rotate;
  step(state, inp, dt, level, simTime);
  simTime += dt;
  if (isOutOfBounds(state, level, simTime)) { state.status = 'touched'; resolveLanding({ outcome: 'crash', reasons: ['fora_da_area'] }); }
  else if (subida && state.status === 'touched' && evaluateLanding(state, level).outcome === 'perfect') {
    prepararDecolagem(state, level); // assentou de volta na pista com suavidade: continua a bordo, pronto para decolar
  } else if (state.status === 'touched') {
    // Missão de acoplagem: tocar o chão nunca é pouso (a pista não vale); é bater no solo.
    resolveLanding(level.alvo || subida ? { outcome: 'crash', reasons: ['bateu_no_solo'] } : undefined);
  } else if (level.alvo && (ev = checarAcoplagem(state, level, simTime))) { // encontro: captura (ou falha dela) ou colisão com o casco do alvo
    if (ev.tipo === 'colisao') { state.status = 'touched'; resolveLanding({ outcome: 'crash', reasons: ['colisao'] }); }
    else if (ev.r.outcome === 'crash') { state.status = 'touched'; resolveLanding(ev.r); } // acoplagem brusca
    else { acoplar(state, level, simTime); resolveLanding(ev.r); } // captura: trava por `segundos` s
  } else if (level.alvo && state.fuel <= 0 && state.rcsFuel <= 0 && simTime >= strandedCheck) { // sem os dois tanques e sem se aproximar: não há mais o que fazer
    strandedCheck = simTime + 1;
    if (relativo(state, level, simTime).closing <= 0) { state.status = 'touched'; resolveLanding({ outcome: 'crash', reasons: ['sem_combustivel_alvo'] }); }
  } else if (subida) {
    if (simTime >= strandedCheck) { // 1x por segundo: chegou à órbita, ou não há mais como chegar
      strandedCheck = simTime + 1;
      const { altitude: minimo } = level.objetivo;
      if (emOrbita(state, level, minimo)) { state.status = 'orbita'; finalizeLanding(subida.r, true); }
      else if (semVolta(state, level, minimo)) { state.status = 'touched'; resolveLanding({ outcome: 'crash', reasons: ['perdido_em_orbita'] }); }
    }
  } else if (!level.alvo && state.fuel <= 0 && simTime >= strandedCheck) { // 1x por segundo: sem combustível e sem chance de pousar
    strandedCheck = simTime + 1;
    if (isStranded(state, level)) { state.status = 'touched'; resolveLanding({ outcome: 'crash', reasons: ['perdido_em_orbita'] }); }
  }
}, FIXED_DT, MAX_STEPS);

// ---------- telas conforme a fase do jogo ----------
function syncUi() {
  const holding = performance.now() < holdUntil;
  // O briefing também se redesenha se a missão mudou sem passar por outra tela entre dois quadros.
  const mesmaTela = game.phase === shownPhase && !(game.phase === 'briefing' && game.levelIndex !== shownBrief);
  if (mesmaTela || (holding && (game.phase === 'result' || game.phase === 'gameover'))) return;
  // Montar o terreno trava a tela por 1 a 2 s: primeiro mostra o aviso, e só no quadro seguinte monta.
  const aMontar = game.phase === 'briefing' ? LEVELS[game.levelIndex] : game.phase === 'menu' ? LEVELS[0] : view.level;
  if (aMontar !== view.level && $('preparando').hidden) { $('preparando').hidden = false; return; }
  $('preparando').hidden = true;
  const prev = shownPhase;
  shownPhase = game.phase;
  const flying = shownPhase === 'playing' || shownPhase === 'paused';
  hud.show(flying);
  pauseBtn.hidden = shownPhase !== 'playing';
  lanternBtn.hidden = shownPhase !== 'playing';
  switch (shownPhase) {
    case 'menu': showPreview(); screens.menu(); break;
    case 'levelSelect': screens.levels(LEVELS, game); break;
    case 'briefing': shownBrief = game.levelIndex; showPreview(game.levelIndex); screens.briefing(MISSOES[level.id], level, actions); announce(`${T.briefing.missao(level.id)}. ${MISSOES[level.id].titulo}`); break;
    case 'playing': screens.hide(); if (prev === 'paused') announce(T.anuncios.retomado); break;
    case 'paused': audio.silence(); screens.pause(); break;
    case 'result': screens.result(game); break;
    case 'gameover': screens.gameover(game); break;
  }
}

if (showDebug) {
  $('debug').hidden = false;
  // place: põe o módulo `alt` m acima da pista (altitude do centro sobre o raio da Lua), com vr/vt locais. Só para testes.
  const place = (alt, vr = 0, vt = 0) => {
    const th = level.platform.angle, r = raioDe(level) + alt;
    Object.assign(state, { x: r * Math.sin(th), y: r * Math.cos(th), angle: th, angVel: 0,
      vx: vr * Math.sin(th) + vt * Math.cos(th), vy: vr * Math.cos(th) - vt * Math.sin(th) });
  };
  window.__pl = { game, view, actions, audio, place, get state() { return state; }, get level() { return level; }, get t() { return simTime; }, relativo: () => relativo(state, level, simTime) };
}

// ---------- laço principal ----------
let last = performance.now();
let lastThrottle = -1, lastRcs = -1;
let frames = 0, windowStart = last;
view.renderer.setAnimationLoop((now) => {
  const frameSeconds = Math.min(0.25, (now - last) / 1000);
  last = now;
  input.poll();

  if (game.phase === 'playing') {
    stepper.advance(frameSeconds);
    if (governor.sample(frameSeconds)) view.downgrade();
  } else governor.reset();
  if (unloading && game.phase === 'playing') { // descarga: só conta com o jogo rodando (pausa congela)
    unloading.elapsed += frameSeconds;
    if (level.alvo) { simTime += frameSeconds; acoplar(state, level, simTime); } // preso: o alvo segue girando/orbitando e o módulo com ele
    if (unloading.elapsed >= unloading.total) {
      const r = unloading.r; unloading = null;
      if (temVolta(objetivoDe(level))) decolar(r); else finalizeLanding(r, true);
    }
  }
  if (fuga && !fuga.saiu && !resolved && game.phase === 'playing') andarFuga(frameSeconds); // pausa congela
  syncUi();
  const flyingScreen = game.phase === 'playing' || game.phase === 'paused'; // traço de trajetória só durante a partida
  view.update(state, frameSeconds, game.phase === 'playing' ? lastRotate : 0, flyingScreen && !subida, simTime, lanterna); // sem bússola na subida
  if (game.phase === 'playing' && view.lanternaAcesa !== lanternaDita) {
    paintLanterna(view.lanternaAcesa);
    announce(view.lanternaAcesa ? T.anuncios.lanternaLigada : T.anuncios.lanternaDesligada);
  }
  if (level.objetivo?.tipo === 'escuta') {
    const parado = game.phase === 'paused';
    view.cena({
      ...cenaDoGelo({ escuta: unloading ? { t: unloading.elapsed, total: unloading.total } : null, fuga, motivo: motivoFim }),
      uModulo: raioDe(level) * wrapAngle(Math.atan2(state.x, state.y) - level.platform.angle),
    }, parado ? 0 : frameSeconds);
  }
  if (level.terrain.vulcao) { // broca de coleta (js/render/broca.js)
    view.cena({
      coleta: unloading ? { t: unloading.elapsed } : null, coletou: Boolean(subida),
      uModulo: raioDe(level) * wrapAngle(Math.atan2(state.x, state.y) - level.platform.angle),
    }, game.phase === 'paused' ? 0 : frameSeconds);
  }
  view.render();

  const flying = game.phase === 'playing' && state.status === 'flying';
  const thr = flying ? state.throttleApplied : 0;
  if (Math.abs(thr - lastThrottle) > 0.01) { audio.setThrottle(thr); lastThrottle = thr; }
  const fuelFrac = state.fuel / level.fuel;
  const rcs = flying ? Math.abs(lastRotate) : 0;
  if (rcs !== lastRcs) { audio.setRcs(rcs); lastRcs = rcs; }
  audio.setLowFuel(flying && state.fuel > 0 && fuelFrac < 0.2);
  audio.update(frameSeconds);
  if (flying && !lowFuelSaid && fuelFrac < 0.2 && state.fuel > 0) { lowFuelSaid = true; announce(T.anuncios.combustivelBaixo); }
  if (flying && !noFuelSaid && state.fuel <= 0) { noFuelSaid = true; announce(T.anuncios.semCombustivel); }
  const alt = altitudeOf(state, level);
  const fr = localFrame(state);
  if (flying && fr.vr < 0) { // avisos de altitude para leitores de tela
    let said = -1;
    while (callIdx < CALLS.length && alt < CALLS[callIdx]) said = callIdx++;
    if (said >= 0) { announce(T.anuncios.altitude(CALLS[said], Math.abs(fr.vr).toFixed(level.limits.vy < 0.5 ? 2 : 0))); audio.ping(); }
  }

  somDaMissao(frameSeconds);
  const aviso = avisoDeRelevo(frameSeconds, fr.vt, alt);

  const showTouch = (touchSeen || input.touch.available) && (shownPhase === 'playing');
  if (touchEl.hidden === showTouch) touchEl.hidden = !showTouch;

  if (!$('hud').hidden) {
    hud.update({
      alt,
      vy: fr.vr, vx: fr.vt, tiltDeg: (fr.tilt * 180) / Math.PI, near: alt < 120, base: padOffset(state, level),
      fuelPct: Math.max(0, fuelFrac) * 100, score: game.totalScore,
      faseTexto: T.fase(level.id, level.nome), limits: level.limits,
      objetivoTexto: subida ? T.hud.decole(level.objetivo.altitude, velocidadeDeOrbita()) : MISSOES[level.id].objetivo, baseRotulo: rotuloAlvo(),
      aviso,
      escuta: unloading && level.objetivo?.tipo === 'escuta' ? { t: unloading.elapsed, intensidade: agitacao() } : null,
      fuga: fuga && !fuga.saiu && !resolved ? fuga.restante : null,
      descarga: unloading ? Math.min(1, unloading.elapsed / unloading.total) : null,
      descargaTexto: T.hud[{ amostra: 'coletando', acoplagem: 'travando', retorno: 'recolhendo', escuta: 'escutando' }[objetivoDe(level).tipo] ?? 'descarregando'],
      acoplagem: level.alvo ? relativo(state, level, simTime) : null, rcsPct: level.rcsFuel ? (100 * state.rcsFuel) / level.rcsFuel : 0, semChao: (level.corpo ?? 'lua') === 'espaco',
    });
  }

  frames++;
  if (showDebug && now - windowStart >= 1000) {
    const st = view.stats();
    $('debug').textContent = `qualidade: ${view.tierKey} | fps: ${(frames / ((now - windowStart) / 1000)).toFixed(0)} | fase: ${game.phase}\n` +
      `chamadas: ${st.calls} | triângulos: ${st.triangles} | texturas: ${st.textures} | geometrias: ${st.geometries} | programas: ${st.programs}`;
    frames = 0; windowStart = now;
  }
});
