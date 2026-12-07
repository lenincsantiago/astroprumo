// Orientação do mapa da Lua (NASA) em cada fase: a pista cai no lugar real da missão (level.local, em graus) e o
// sentido do voo aponta para leste. Devolve a matriz 3x3, por linhas, que leva uma direção do jogo para o globo real.
export function giroMapa(level) {
  const { lat = 0, lon = 0 } = level.local ?? {};
  const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180, t = level.platform.angle;
  const cima = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
  const leste = [-Math.sin(o), Math.cos(o), 0];
  const sul = [Math.sin(a) * Math.cos(o), Math.sin(a) * Math.sin(o), -Math.cos(a)];
  // direção do jogo -> (ao longo do voo, para cima, z) na pista -> globo
  return [0, 1, 2].flatMap((i) => [
    leste[i] * Math.cos(t) + cima[i] * Math.sin(t),
    -leste[i] * Math.sin(t) + cima[i] * Math.cos(t),
    sul[i],
  ]);
}

// Inverso de giroMapa: um lugar do mapa real (graus) vira { theta, phi } do jogo (theta como em terrainHeightAt, não relativo à pista; phi em radianos).
// A matriz de giroMapa é ortogonal, então o inverso é a transposta.
export function jogoDoMapa(level, lat, lon) {
  if (!level.local) throw new Error('level.local ausente');
  const m = giroMapa(level), a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180;
  const g = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
  const [x, y, z] = [0, 1, 2].map((j) => m[j] * g[0] + m[3 + j] * g[1] + m[6 + j] * g[2]);
  return { theta: Math.atan2(x, y), phi: Math.asin(Math.max(-1, Math.min(1, z))) };
}
