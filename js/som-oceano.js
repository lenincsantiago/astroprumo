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
