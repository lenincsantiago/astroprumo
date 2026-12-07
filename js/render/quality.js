// Níveis de qualidade gráfica. (A adaptação pelo FPS medido entra na etapa 6.)
export const TIERS = {
  high:   { name: 'alta',  pixelRatio: 2,   shadows: true,  shadowMap: 2048, dust: 700, explosion: 400, stars: 83479, estrelasFaixa: 150000, bloom: true,  moonCap: { lon: 10, lat: 60, latFar: 300 } },
  medium: { name: 'média', pixelRatio: 1.5, shadows: true,  shadowMap: 1024, dust: 350, explosion: 220, stars: 40000, estrelasFaixa: 80000, bloom: false, moonCap: { lon: 12, lat: 80, latFar: 400 } },
  low:    { name: 'baixa', pixelRatio: 1,   shadows: false, shadowMap: 512,  dust: 150, explosion: 100, stars: 15000, estrelasFaixa: 30000,  bloom: false, moonCap: { lon: 18, lat: 120, latFar: 600 } },
};

export function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// Nome da placa de vídeo, como o navegador informa ('' se não informar).
function nomeDaGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return nome;
  } catch { return ''; }
}

// Escolha inicial pelo aparelho: celular/pouca memória/poucos núcleos/placa fraca = mais simples.
export function tierDoAparelho({ cores, mem, touch, gpu }) {
  if (touch || cores <= 2 || mem <= 2 || /swiftshader|llvmpipe/i.test(gpu)) return 'low';
  // Vídeo integrado Intel não segura a alta em tela cheia (medido numa ADL-N: 25 a 30 FPS); a linha Arc segura.
  if (cores <= 4 || mem <= 4 || (/intel/i.test(gpu) && !/\barc\b/i.test(gpu))) return 'medium';
  return 'high';
}

export function detectTier() {
  return tierDoAparelho({
    cores: navigator.hardwareConcurrency ?? 4,
    mem: navigator.deviceMemory ?? 4,
    touch: navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent),
    gpu: nomeDaGpu(),
  });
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
