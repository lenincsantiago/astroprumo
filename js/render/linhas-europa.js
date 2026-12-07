import { mulberry32 } from '../terrain.js';

const lonDe = (lon) => ((lon + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

// Linhas (lineae): cada uma é uma lista de [lon, lat] em radianos, andando por um círculo máximo com curva suave.
export function lineasEuropa(seed = 83, quantas = 110) {
  const rnd = mulberry32(seed + 9000);
  const linhas = [];
  for (let i = 0; i < quantas; i++) {
    let lon = (rnd() - 0.5) * 2 * Math.PI, lat = Math.asin(2 * rnd() - 1) * 0.85, rumo = rnd() * 2 * Math.PI;
    const comprimento = 0.5 + 1.8 * rnd(), passo = 0.03, pontos = [[lon, lat]];
    for (let s = 0; s < comprimento; s += passo) {
      rumo += (rnd() - 0.5) * 0.18;
      lat = Math.max(-1.45, Math.min(1.45, lat + Math.cos(rumo) * passo));
      lon = lonDe(lon + (Math.sin(rumo) * passo) / Math.max(0.2, Math.cos(lat)));
      pontos.push([lon, lat]);
    }
    linhas.push({ pontos, largura: 0.7 + 2 * rnd() * rnd() });
  }
  return linhas;
}
