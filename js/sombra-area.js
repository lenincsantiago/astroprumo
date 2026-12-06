// Onde cai a sombra do módulo, que área do chão recebe a sombra real e a força da mancha desenhada (puro).
const ALCANCE = 180; // m ao longo da linha do Sol; além disso a sombra do módulo não se vê
const PERTO = 70, LONGE = 45; // meia-largura (m) da área sobre a pista e longe dela

const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const altura = (q, raio, alturaEm) => { const l = Math.hypot(...q); return l - raio - alturaEm(Math.atan2(q[0], q[1]), Math.asin(q[2] / l)); };

// m = módulo no mundo (centro do planeta na origem); sol = direção unitária; alturaEm(theta, phi) = chão sobre o raio.
// p = onde a linha do Sol que passa pelo módulo encontra o chão (t = distância, no máximo ALCANCE); chao = sob o módulo.
export function pontoDaSombra(m, sol, raio, alturaEm) {
  const em = (t) => m.map((v, i) => v - sol[i] * t);
  const l = Math.hypot(...m), embaixo = raio + alturaEm(Math.atan2(m[0], m[1]), Math.asin(m[2] / l));
  const chao = m.map((v) => (v * embaixo) / l);
  let antes = 0, t = ALCANCE;
  if (m[0] * sol[0] + m[1] * sol[1] + m[2] * sol[2] > 0) { // Sol acima do horizonte do módulo
    for (let d = 3; d <= ALCANCE; d += 3) {
      if (altura(em(d), raio, alturaEm) > 0) { antes = d; continue; }
      let a = antes, b = d;
      for (let i = 0; i < 10; i++) { const c = (a + b) / 2; if (altura(em(c), raio, alturaEm) > 0) a = c; else b = c; }
      t = b;
      break;
    }
  }
  return { p: em(t), t, chao };
}

// Ponto que a área de sombra acompanha: a sombra do módulo, passando aos poucos para o chão sob ele quando ela vai longe.
export function focoDaSombra({ p, t, chao }) {
  const k = suave(120, ALCANCE, t);
  return p.map((v, i) => v * (1 - k) + chao[i] * k);
}

// g = foco; pista = centro da área da pista. Perto: a área fica sobre a pista; longe: segue o foco. Sem salto, e o
// foco sempre dentro dela.
export function areaDaSombra(g, pista) {
  const d = Math.hypot(g[0] - pista[0], g[1] - pista[1], g[2] - pista[2]);
  const w = 1 - suave(100, ALCANCE, d);
  const k = d > 0 ? (Math.min(d, 60) * w) / d : 0; // quanto o centro sai do foco na direção da pista
  return { centro: g.map((v, i) => (k === 1 ? pista[i] : v + (pista[i] - v) * k)), meio: LONGE + (PERTO - LONGE) * w };
}

// alt = altitude (m); seno = altura do Sol sobre o horizonte no lugar da mancha; t = distância (m) até ela na linha do Sol.
export function forcaDaMancha(alt, seno, t = 0) {
  return (0.8 - 0.55 * suave(5, 150, alt)) * suave(-0.02, 0.12, seno) * (1 - suave(140, ALCANCE, t));
}
