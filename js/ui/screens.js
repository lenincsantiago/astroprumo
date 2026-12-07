import { T } from './strings.pt-br.js';
import { bodyOf } from '../bodies.js';
import { textoResultado, linhasMotivos } from './resultado.js';
import { somDoGelo } from '../som-oceano.js';
import { MISSOES } from './missions.pt-br.js';

// Cria um elemento: h('button', {class: 'x', onclick}, 'texto', outroNo)
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}

const FOCUSABLE = 'button:not([disabled]), summary, [href], input, select, [tabindex]:not([tabindex="-1"])';

// Telas (menu, fases, pausa, resultado, fim). Cada uma é um diálogo modal acessível.
// actions: { play, levels, back, resume, restart, menu, next, retry, playAgain, startLevel(i) }
// A gravação do instrumento: os 20 s da escuta, acordando no fim.
function somGravado() {
  const c = document.createElement('canvas');
  c.className = 'som-gravado';
  c.width = 600; c.height = 90;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', T.somGravado);
  const g = c.getContext('2d');
  g.strokeStyle = '#7dd3fc';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let x = 0; x <= c.width; x++) {
    const t = (x / c.width) * 20;
    g.lineTo(x, c.height / 2 + somDoGelo(t, 0.25 + 0.75 * Math.max(0, (t - 15) / 5)) * (c.height / 2 - 2));
  }
  g.stroke();
  const f = document.createElement('figure');
  f.className = 'gravacao';
  const legenda = document.createElement('figcaption');
  legenda.textContent = T.somGravado;
  f.append(c, legenda);
  return f;
}

export function createScreens(root, actions) {
  let current = null;
  let opener = null;

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !current) return;
    const f = [...current.querySelectorAll(FOCUSABLE)];
    if (!f.length) return;
    const first = f[0], last = f.at(-1);
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  });

  function open(kind, titleText, ...content) {
    const id = `t-${kind}`;
    const sec = h('section', { class: `tela tela-${kind}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
      h('h2', { id }, titleText), ...content);
    root.replaceChildren(sec);
    root.hidden = false;
    current = sec;
    const first = sec.querySelector('button:not([disabled])');
    opener ??= document.activeElement;
    first?.focus({ preventScroll: true });
  }

  const btn = (label, onclick, cls = '') => h('button', { type: 'button', class: `botao ${cls}`.trim(), onclick }, label);
  const motivos = (r) => (r?.outcome === 'crash' && r.reasons.length ? h('ul', { class: 'motivos' }, linhasMotivos(r).map((t) => h('li', {}, t))) : null);
  // só depois de uma missão cumprida; o índice da fase é o id − 1
  const curiosidade = (game) => (game.lastResult && game.lastResult.outcome !== 'crash'
    ? h('p', { class: 'curiosidade' }, h('b', {}, `${T.curiosidade} `), MISSOES[game.levelIndex + 1].curiosidade) : null);
  const lines = (pairs) => h('dl', { class: 'resumo' }, pairs.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v)))));

  return {
    hide() {
      root.hidden = true; root.replaceChildren(); current = null;
      if (opener && opener.isConnected && opener !== document.body) opener.blur?.();
      opener = null;
    },
    get open() { return !root.hidden; },

    menu() {
      open('menu', T.titulo,
        h('p', { class: 'sub' }, T.subtitulo),
        h('div', { class: 'botoes' }, btn(T.jogar, actions.play, 'principal'), btn(T.selecionarFase, actions.levels)),
        h('details', { class: 'ajuda' }, h('summary', {}, T.comoJogar),
          h('dl', { class: 'controles' }, T.controles.map(([k, v]) => h('div', {}, h('dt', {}, h('kbd', {}, k)), h('dd', {}, v)))),
          h('p', { class: 'dica' }, T.dica),
          h('p', { class: 'dica' }, T.dicaOrbita)),
        h('p', { class: 'dica beta' }, `${T.versao} · ${T.aviso}`));
    },

    levels(levels, game) {
      open('fases', T.selecionarFase,
        h('ul', { class: 'lista-fases' }, levels.map((lv, i) => {
          const best = game.best[lv.id];
          return h('li', {}, h('button', {
            type: 'button', class: 'botao fase', onclick: () => actions.startLevel(i),
          }, h('span', { class: 'fase-nome' }, T.fase(lv.id, lv.nome)),
          h('span', { class: 'fase-info' }, `${T.melhor}: ${best ?? T.semPontos}`)));
        })),
        h('div', { class: 'botoes' }, btn(T.voltar, actions.back)));
    },

    // Briefing da missão: história curta + objetivo. Enter (foco inicial no botão) inicia; Esc volta ao menu (main.js).
    briefing(missao, level, actions) {
      open('briefing', `${T.briefing.missao(level.id)} — ${missao.titulo}`,
        h('p', { class: 'mundo' }, T.briefing.mundo(bodyOf(level).nome, bodyOf(level).g)),
        h('div', { class: 'briefing-texto' }, missao.linhas.map((l) => h('p', {}, l))),
        h('p', { class: 'objetivo-caixa' }, h('b', {}, `${T.briefing.objetivo}: `), missao.objetivo),
        h('div', { class: 'botoes' }, btn(T.briefing.iniciar, actions.begin, 'principal'), btn(T.menuPrincipal, actions.menu)));
    },

    pause() {
      open('pausa', T.pausado, h('div', { class: 'botoes' },
        btn(T.continuar, actions.resume, 'principal'), btn(T.reiniciar, actions.restart), btn(T.menuPrincipal, actions.menu)));
    },

    result(game) {
      const r = game.lastResult;
      const txt = textoResultado(r);
      const crash = r.outcome === 'crash';
      open('resultado', txt.titulo,
        h('p', { class: `sub ${crash ? 'ruim' : 'bom'}` }, txt.texto),
        motivos(r),
        r.objetivo === 'escuta' && !crash ? somGravado() : null,
        crash ? null : lines([[T.pontosFase, r.score], [T.melhor, game.best[game.levelIndex + 1]], [T.total, game.totalScore]]),
        curiosidade(game),
        h('div', { class: 'botoes' },
          crash ? btn(T.tentarDeNovo, actions.retry, 'principal') : btn(T.proximaFase, actions.next, 'principal'),
          btn(T.menuPrincipal, actions.menu)));
    },

    gameover(game) {
      open('fim', T.vitoria, // só se chega aqui concluindo a última missão
        h('p', { class: 'sub bom' }, T.vitoriaTexto),
        lines([[T.pontuacaoFinal, game.totalScore]]),
        curiosidade(game),
        h('div', { class: 'botoes' }, btn(T.jogarNovamente, actions.playAgain, 'principal'), btn(T.menuPrincipal, actions.menu)));
    },
  };
}
