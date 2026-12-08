// Missão "O som do oceano" (Europa): lógica pura da fuga e do sinal que o instrumento mostra.
export const criarFuga = (objetivo) => ({ restante: objetivo.fuga, saiu: false, segura: objetivo.alturaSegura });

// Anda `dt` s. A altura (m acima da pista) é vista antes do relógio: passar no último instante conta.
export function passoFuga(f, dt, altura) {
  if (f.saiu || altura >= f.segura) { f.saiu = true; return 'saiu'; }
  f.restante = Math.max(0, f.restante - dt);
  return f.restante > 0 ? 'correndo' : 'rompeu';
}

// Sinal do gelo no instante t (s), em [-1, 1]: ruído grave com estalos; intensidade 0..1.
export function somDoGelo(t, intensidade) {
  const onda = 0.55 * Math.sin(11 * t) + 0.3 * Math.sin(29 * t + 1.7) + 0.15 * Math.sin(67 * t + 4);
  const estalo = estaloEm(t);
  return Math.max(-1, Math.min(1, onda * (0.2 + 0.8 * estalo + 0.3 * intensidade) * intensidade * 1.4));
}

// Estalos do gelo (0..1): os picos do gráfico; o áudio toca um quando ele passa de 0,4.
export function estaloEm(t) { return Math.max(0, Math.sin(2.3 * t) * Math.sin(3.7 * t)) ** 6; }

// Aviso da muralha: u = m ao longo da superfície a partir da pista, vt = velocidade horizontal (mesmo sentido de u),
// altura = m acima da pista. Devolve a distância (m, de 10 em 10) até o primeiro maciço, ou null sem perigo.
const BORDA = 80;
export function avisoMuralha(u, vt, altura) {
  const d = Math.abs(u) - BORDA;
  if (d <= 0 || u * vt >= 0 || Math.abs(vt) < 1 || altura > 120) return null;
  return d <= Math.min(600, Math.max(250, 10 * Math.abs(vt))) ? Math.round(d / 10) * 10 : null;
}

// O que se vê na missão neste instante. escuta = { t, total } | null; fuga = { restante, total, saiu, tempo } | null;
// motivo = por que a missão acabou (null enquanto não acabou).
export function cenaDoGelo({ escuta = null, fuga = null, motivo = null }) {
  const instrumento = fuga ? 1 : escuta ? Math.min(1, escuta.t / 2) : 0; // crava nos primeiros 2 s
  const abertura = !fuga ? 0 : fuga.saiu ? 1 : 0.25 + 0.75 * (1 - fuga.restante / fuga.total);
  const relogio = fuga ? fuga.tempo ?? 0 : escuta?.t;
  return { instrumento, pulso: relogio === undefined ? 0 : estaloEm(relogio), abertura, jatos: abertura > 0.35, rompeu: motivo === 'vale_rompeu' };
}

// ---- fenda e gêiseres (desenhados em js/render/oceano.js) ----
export const NASCE_ATE = 11; // s: os últimos pedaços se soltam (a fuga dura 15)
export const VAO = 3; // m: meia-largura que fica livre no meio, para se ver o fundo
export const Z_MAX = 12; // m: nenhum pedaço cai mais longe que isso do meio da fenda (o módulo está a 24)
export const U_MAX = 32; // m: nem além das pontas dela

// assets/modelos/SM_Fenda.bin: cabeçalho [peças, vértices, índices, 0] e os blocos abaixo, cada um alinhado em 4 bytes.
export function lerFenda(buffer) {
  const [n, nv, ni] = new Uint32Array(buffer, 0, 4);
  let em = 16;
  const bloco = (Tipo, quantos) => { const a = new Tipo(buffer, em, quantos); em += Math.ceil(a.byteLength / 4) * 4; return a; };
  return {
    n,
    tabela: bloco(Float32Array, n * 8), // centro x,y,z · quando se solta (0..1) · deslocamento x,y,z · 1 = é arremessado
    pos: bloco(Int16Array, nv * 3), // mm em relação ao centro da peça
    nor: bloco(Int8Array, nv * 4), // normal e, no 4º, 127 = face de cima
    ids: bloco(Uint16Array, nv),
    idx: bloco(Uint16Array, ni),
  };
}

// Instante (s) em que algo lançado de y0 com velocidade vertical vy chega à altura yChao. Sem ar: só a gravidade.
export const tempoDeVoo = (g, y0, yChao, vy) => (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y0 - yChao))) / g;

// Velocidade [vx, vy, vz] e tempo de voo de um pedaço arremessado: direção da animação original, caindo entre VAO e
// Z_MAX do meio e sem passar de U_MAX ao longo dela. x, z = m (z do meio da fenda); chao(x, z) = altura onde ele cai.
export function lancamento(g, [x, y0, z], [dx, dy, dz], sorte, chao) {
  const dist = Math.hypot(dx, dy, dz) || 1, v = 2.5 + 5 * Math.min(1, dist / 40) * (0.6 + 0.4 * sorte);
  const vy = 1.5 + Math.abs(dy / dist) * v, estimado = tempoDeVoo(g, 0, 0, vy);
  const cai = z + (dz / dist) * v * estimado, alvoZ = (cai < 0 ? -1 : 1) * Math.max(VAO, Math.min(Z_MAX, Math.abs(cai)));
  const alvoX = Math.max(-U_MAX, Math.min(U_MAX, x + (dx / dist) * v * 0.3 * estimado));
  const t = tempoDeVoo(g, y0, chao(alvoX, alvoZ), vy); // um só tempo, o do chão de verdade: o pedaço cai no alvo
  return [(alvoX - x) / t, vy, (alvoZ - z) / t, t];
}
