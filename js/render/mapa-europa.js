import * as THREE from 'three';
import { mulberry32 } from '../terrain.js';
import { lineasEuropa } from './linhas-europa.js';

// Mapa global de Europa (equirretangular, 2:1), feito por código: gelo claro cortado por lineae marrons compridas e
// manchas do terreno caótico. Serve à vista de longe (js/render/solo-lua.js). Para usar o mosaico real da Galileo, basta
// trocar makeMapaEuropa por um TextureLoader de assets/texturas/europa_nasa.jpg com a mesma orientação.

export function makeMapaEuropa(largura = 1024) {
  const alt = largura / 2, c = document.createElement('canvas');
  c.width = largura; c.height = alt;
  const g = c.getContext('2d'), rnd = mulberry32(83 + 9500);
  g.fillStyle = 'rgb(206,214,224)';
  g.fillRect(0, 0, largura, alt);
  for (let i = 0; i < 1400; i++) { // manchas suaves de gelo mais claro e mais azulado: o mapa não fica liso de perto
    const x = rnd() * largura, y = rnd() * alt, r = 3 + 22 * rnd() * rnd(), claro = rnd() < 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r), cor = claro ? '255,255,255' : '150,170,200';
    gr.addColorStop(0, `rgba(${cor},${claro ? 0.16 : 0.14})`); gr.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const px = ([lon, lat]) => [((lon + Math.PI) / (2 * Math.PI)) * largura, (0.5 - lat / Math.PI) * alt];
  for (let i = 0; i < 16; i++) { // terreno caótico: manchas marrons e claras
    const [x, y] = px([(rnd() - 0.5) * 2 * Math.PI, Math.asin(2 * rnd() - 1) * 0.8]), r = 12 + 40 * rnd();
    for (const dx of [-largura, 0, largura]) {
      const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      gr.addColorStop(0, 'rgba(150,112,90,0.55)'); gr.addColorStop(1, 'rgba(150,112,90,0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y - r, 2 * r, 2 * r);
    }
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const { pontos, largura: w } of lineasEuropa()) {
    let ant = null;
    g.beginPath();
    for (const p of pontos) { // quebra o traço na emenda de longitude
      const q = px(p);
      if (ant && Math.abs(q[0] - ant[0]) > largura / 2) { g.stroke(); g.beginPath(); }
      g.lineTo(q[0], q[1]); ant = q;
    }
    g.strokeStyle = 'rgba(140,98,76,0.18)'; g.lineWidth = w * 2.4; g.stroke(); // halo
    g.beginPath();
    ant = null;
    for (const p of pontos) { const q = px(p); if (ant && Math.abs(q[0] - ant[0]) > largura / 2) { g.stroke(); g.beginPath(); } g.lineTo(q[0], q[1]); ant = q; }
    g.strokeStyle = 'rgba(120,80,60,0.8)'; g.lineWidth = w; g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false; // com mipmaps, a emenda de longitude vira um risco (como nos mapas da Lua e de Marte)
  t.minFilter = THREE.LinearFilter;
  return t;
}
