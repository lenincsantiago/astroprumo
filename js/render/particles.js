import * as THREE from 'three';

// Bolinha macia (evita partículas quadradas). Compartilhada entre os pools.
let spriteTex = null;
function softSprite() {
  if (spriteTex) return spriteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  spriteTex = new THREE.CanvasTexture(c);
  spriteTex.colorSpace = THREE.SRGBColorSpace;
  return spriteTex;
}

// Pool fixo de partículas (sem alocar por quadro). A cor é apagada com a vida (mistura aditiva).
export class ParticlePool {
  constructor(count, { size, opacity = 1 }) {
    this.count = count;
    this.pos = new Float32Array(count * 3).fill(1e6);
    this.col = new Float32Array(count * 3);
    this.base = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count).fill(1);
    this.cursor = 0;
    this.alive = 0; // partículas vivas
    this.dirty = false; // há buffer a enviar à GPU (inclui o quadro em que a última morreu)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size, map: softSprite(), vertexColors: true, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
  }

  emit(x, y, z, vx, vy, vz, life, r, g, b) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.count;
    const k = i * 3;
    if (this.life[i] <= 0) this.alive++;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.base[k] = r; this.base[k + 1] = g; this.base[k + 2] = b;
    this.life[i] = this.maxLife[i] = life;
  }

  // gravidade = vetor (gx, gy) no plano de jogo: aponta para o centro da Lua.
  update(dt, gx, gy, drag) {
    if (this.alive === 0 && !this.dirty) return; // nada vivo: não gasta CPU nem envia buffers à GPU
    const damp = Math.max(0, 1 - drag * dt);
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      const k = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alive--; this.col[k] = this.col[k + 1] = this.col[k + 2] = 0; continue; }
      this.vel[k] += gx * dt; this.vel[k + 1] += gy * dt;
      this.vel[k] *= damp; this.vel[k + 1] *= damp; this.vel[k + 2] *= damp;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      this.col[k] = this.base[k] * f; this.col[k + 1] = this.base[k + 1] * f; this.col[k + 2] = this.base[k + 2] * f;
    }
    this.dirty = this.alive > 0; // mais um envio já foi feito neste quadro; o próximo só se ainda houver vivos
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  clear() { this.life.fill(0); this.col.fill(0); this.pos.fill(1e6); this.alive = 0; this.dirty = true; }
}
