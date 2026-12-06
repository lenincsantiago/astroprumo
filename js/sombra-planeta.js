// O planeta bloqueia o Sol (puro). A mesma conta, em GLSL, está em js/render/sombra-planeta.js.
export const PENUMBRA = 0.002; // largura da passagem entre luz e sombra, em fração do raio

// p = ponto medido do centro do planeta; sol = direção unitária do Sol. Retorna 0 (escondido) a 1 (iluminado).
export function solNoPonto(p, sol, raio) {
  const b = p[0] * sol[0] + p[1] * sol[1] + p[2] * sol[2]; // < 0: o Sol está abaixo do horizonte do ponto
  if (raio <= 0 || b >= 0) return 1;
  const dist = Math.hypot(...p);
  const r = Math.min(raio, dist); // abaixo do raio, o ponto vale como se estivesse nele (sem linha dura)
  const perto = Math.sqrt(Math.max(0, dist * dist - b * b)); // distância da linha até o Sol ao centro
  const t = Math.min(1, Math.max(0, (perto - r) / (PENUMBRA * raio) + 1));
  return t * t * (3 - 2 * t);
}
