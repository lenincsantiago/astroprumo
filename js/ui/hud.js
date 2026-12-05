import { T } from './strings.pt-br.js';
import { statusFor } from './status.js';
import { somDoGelo } from '../som-oceano.js';

const ICON = { ok: '✓', warn: '!', bad: '✕' }; // o estado nunca depende só da cor

// HUD de voo. Os elementos já existem no index.html; aqui só atualizamos os textos.
export function createHud(root) {
  const q = (s) => root.querySelector(s);
  const el = {
    alt: q('#d-alt'), vy: q('#d-vy'), vx: q('#d-vx'), tilt: q('#d-tilt'), base: q('#d-base'),
    fase: q('#h-fase'), comb: q('#h-comb'), barra: q('.painel-missao .barra-comb'), fill: q('.painel-missao .barra-comb i'),
    pontos: q('#h-pontos'), obj: q('#h-obj'),
    painelVoo: root.querySelector('.painel-voo'), acopl: document.getElementById('painel-acoplagem'),
    a: { dist: q('#a-dist'), closing: q('#a-closing'), lat: q('#a-lat'), desvio: q('#a-desvio'), align: q('#a-align'), giro: q('#a-giro') },
    rcs: document.getElementById('h-rcs'), rcsFill: document.querySelector('#h-rcs i'), rcsPct: document.getElementById('h-rcs-pct'),
    descarga: document.getElementById('h-descarga'), descargaFill: document.querySelector('#h-descarga i'), descargaTexto: document.querySelector('#h-descarga span'),
    aviso: document.getElementById('h-aviso'), fuga: document.getElementById('h-fuga'), escuta: document.getElementById('h-escuta'), escutaTexto: document.querySelector('#h-escuta span'),
  };
  // Só escreve no DOM quando o valor mudou (evita trabalho de estilo/layout a cada quadro).
  const cache = new Map();
  const setText = (node, text) => { if (cache.get(node) !== text) { cache.set(node, text); node.textContent = text; } };
  const attrCache = new Map();
  const setAttr = (node, name, value) => {
    const key = node; const m = attrCache.get(key) ?? {};
    if (m[name] === value) return;
    m[name] = value; attrCache.set(key, m);
    node.setAttribute(name, value);
  };

  function dado(node, value, status) {
    setText(node.querySelector('.v'), value);
    if (status === null) { // longe do solo (órbita): sem cores de alerta
      setAttr(node, 'data-status', 'none');
      setText(node.querySelector('.ic'), '');
      setAttr(node.querySelector('.ic'), 'aria-hidden', 'true'); // sem ícone, o leitor não repete o último estado
    } else if (status) {
      setAttr(node, 'data-status', status);
      const ic = node.querySelector('.ic');
      setText(ic, ICON[status]);
      setAttr(ic, 'aria-label', T.status[status]);
      setAttr(ic, 'aria-hidden', 'false');
    }
  }

  const sinal = el.escuta.querySelector('canvas').getContext('2d');
  // Traço do instrumento: os últimos 4 s do sinal, o mais novo à direita.
  function desenharSinal({ t, intensidade }) {
    const { width: w, height: h } = sinal.canvas;
    sinal.clearRect(0, 0, w, h);
    sinal.strokeStyle = intensidade > 0.5 ? '#ff6b6b' : '#7dd3fc';
    sinal.lineWidth = 1.5;
    sinal.beginPath();
    for (let x = 0; x <= w; x += 2) sinal.lineTo(x, h / 2 + somDoGelo(t - ((w - x) / w) * 4, intensidade) * (h / 2 - 2));
    sinal.stroke();
  }

  return {
    show(on) { root.hidden = !on; if (!on) el.descarga.hidden = el.aviso.hidden = el.fuga.hidden = el.escuta.hidden = true; }, // ficam fora de #hud: esconder junto
    // info: { alt, vy, vx, tiltDeg, fuelPct, score, faseTexto, limits }
    update(info) {
      const { limits } = info;
      dado(el.alt, info.alt.toFixed(0));
      const down = Math.max(0, -info.vy);
      const so = (v, lim) => (info.near ? statusFor(v, lim) : null); // cores de alerta só perto do pouso
      const dec = limits.vy < 0.5 ? 2 : 1; // limites de cm/s (Bennu): mostra centésimos
      dado(el.vy, `${info.vy <= 0 ? '↓' : '↑'} ${Math.abs(info.vy).toFixed(dec)}`, so(down, limits.vy));
      dado(el.vx, `${info.vx < 0 ? '←' : '→'} ${Math.abs(info.vx).toFixed(dec)}`, so(info.vx, limits.vx));
      dado(el.tilt, `${Math.abs(info.tiltDeg).toFixed(0)}`, so(info.tiltDeg, limits.tiltDeg));
      // Base: distância pela superfície e lado em que ela está (positivo = a base ficou para trás).
      const d = Math.abs(info.base);
      dado(el.base, `${info.base > 0 ? '←' : '→'} ${d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${d.toFixed(0)} m`}`);
      setText(el.base.querySelector('dt'), info.baseRotulo);
      setText(el.obj, info.objetivoTexto);
      // Painel de aproximação (missões de acoplagem): números e cores contra os limites reais da captura.
      const ac = info.acoplagem;
      el.acopl.hidden = !ac;
      el.base.hidden = !!ac; // nas missões de acoplagem o alvo é a porta (painel de aproximação), não a pista
      el.painelVoo.hidden = !!info.semChao; // sem chão (espaço profundo): altitude e velocidades de pouso não fazem sentido
      if (ac) {
        const LIM = ac.lim;
        el.acopl.dataset.abaixo = info.semChao ? '0' : '1';
        const fmt = (v) => (Math.abs(v) < 10 ? v.toFixed(2) : v.toFixed(1));
        dado(el.a.dist, fmt(ac.dist));
        dado(el.a.closing, `${ac.closing < 0 ? '↑' : '↓'} ${Math.abs(ac.closing).toFixed(2)}`, ac.closing <= 0 ? 'bad' : statusFor(ac.closing, LIM.axial));
        dado(el.a.lat, Math.abs(ac.latVel).toFixed(2), statusFor(ac.latVel, LIM.lateral));
        dado(el.a.desvio, Math.abs(ac.lateral).toFixed(2), statusFor(ac.lateral, LIM.desvio));
        dado(el.a.align, ac.alignDeg.toFixed(1), statusFor(ac.alignDeg, LIM.alinhamentoDeg));
        dado(el.a.giro, ac.giroDegS.toFixed(2), statusFor(ac.giroDegS, LIM.giroDegS));
        const p = Math.round(info.rcsPct);
        if (cache.get(el.rcsFill) !== p) { cache.set(el.rcsFill, p); el.rcsFill.style.width = `${p}%`; }
        setText(el.rcsPct, `${p}%`);
        setAttr(el.rcs, 'aria-valuenow', String(p));
        setAttr(el.rcs, 'data-baixo', p <= 20 ? '1' : '0');
      }
      // Descarga: barra de 3 s enquanto o módulo fica parado (null = fora da descarga).
      el.descarga.hidden = info.descarga == null;
      if (info.descarga != null) setText(el.descargaTexto, info.descargaTexto);
      if (info.descarga != null) {
        const p = Math.round(info.descarga * 100);
        if (cache.get(el.descargaFill) !== p) { cache.set(el.descargaFill, p); el.descargaFill.style.width = `${p}%`; }
        setAttr(el.descarga, 'aria-valuenow', String(p));
      }
      el.escuta.hidden = !info.escuta;
      if (info.escuta) {
        const forte = info.escuta.intensidade > 0.5;
        setText(el.escutaTexto, forte ? T.hud.sinalForte : T.hud.sinalCalmo); // o aviso não depende só da cor nem do som
        setAttr(el.escuta, 'data-forte', forte ? '1' : '0');
        desenharSinal(info.escuta);
      }
      el.aviso.hidden = info.aviso == null;
      if (info.aviso != null) setText(el.aviso, T.hud.muralha(info.aviso));
      el.fuga.hidden = info.fuga == null;
      if (info.fuga != null) setText(el.fuga, T.hud.fuga(Math.ceil(info.fuga)));
      const pct = Math.round(info.fuelPct);
      setText(el.comb, `${pct}%`);
      if (cache.get(el.fill) !== pct) { cache.set(el.fill, pct); el.fill.style.width = `${pct}%`; }
      setAttr(el.barra, 'aria-valuenow', String(pct));
      setAttr(el.barra, 'data-baixo', pct <= 20 ? '1' : '0');
      setText(el.pontos, String(info.score));
      setText(el.fase, info.faseTexto);
    },
  };
}
