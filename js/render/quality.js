// Níveis de qualidade gráfica. (A adaptação pelo FPS medido entra na etapa 6.)
export const TIERS = {
  high:   { name: 'alta',  pixelRatio: 2,   shadows: true,  shadowMap: 2048, dust: 700, explosion: 400, stars: 2500, bloom: true,  moonCap: { lon: 10, lat: 60, latFar: 300 } },
  medium: { name: 'média', pixelRatio: 1.5, shadows: true,  shadowMap: 1024, dust: 350, explosion: 220, stars: 1500, bloom: false, moonCap: { lon: 12, lat: 80, latFar: 400 } },
  low:    { name: 'baixa', pixelRatio: 1,   shadows: false, shadowMap: 512,  dust: 150, explosion: 100, stars: 800,  bloom: false, moonCap: { lon: 18, lat: 120, latFar: 600 } },
};

export function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// Escolha inicial pelo aparelho: celular/pouca memória/poucos núcleos = mais simples.
export function detectTier() {
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = navigator.deviceMemory ?? 4;
  const touch = navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (touch || cores <= 2 || mem <= 2) return 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'high';
}

// Aplica redução de movimento: menos partículas (metade).
export function tierSettings(tierKey, reducedMotion) {
  const t = { ...TIERS[tierKey] };
  if (reducedMotion) { t.dust = Math.round(t.dust / 2); t.explosion = Math.round(t.explosion / 2); }
  return t;
}

export const TIER_ORDER = ['high', 'medium', 'low'];
// Próximo nível mais simples, ou null se já está no mais baixo.
export function nextLowerTier(key) {
  return TIER_ORDER[TIER_ORDER.indexOf(key) + 1] ?? null;
}
