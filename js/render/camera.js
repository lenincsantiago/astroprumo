import * as THREE from 'three';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Câmera que segue o módulo no referencial local da Lua (para cima = radial) e se aproxima perto do solo.
// De longe (órbita) ela se afasta para enquadrar a curva da Lua.
// SEM TURBULÊNCIA: a posição acompanha o módulo de forma RÍGIDA (mesmo deslocamento todo quadro, então o módulo
// não balança na tela); só a altitude e a elevação do relevo entram filtradas, devagar. Nada de tremor
// aleatório durante o voo (só na explosão, e desligado com reduced-motion).
// heightAt(theta, phi): altura do terreno, para a câmera subir quando há relevo entre ela e o módulo.
export function createCameraRig(camera, { reducedMotion, heightAt = () => 0, raio = () => 2000 }) {
  const look = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const wantUp = new THREE.Vector3();
  let shake = 0;
  let ready = false;
  const sm = { alt: 0, lift: 0 }; // altitude e elevação filtradas (devagar)

  return {
    shake(amount) { if (!reducedMotion) shake = Math.max(shake, amount); },
    reset() { ready = false; shake = 0; },
    // altitude = metros entre os pés e o solo
    // ex (missões de acoplagem): { alcance: m até o alvo, alvo: {x, y}, livre: sem horizonte ("para cima" fixo) }.
    update(x, y, altitude, dt, ex = null) {
      const r = Math.hypot(x, y) || 1;
      const livre = !!ex?.livre;
      const ux = livre ? 0 : x / r, uy = livre ? 1 : y / r, tx = uy, ty = -ux; // para cima e tangente (sentido da órbita)
      const theta = Math.atan2(x, y);
      // A altitude e o relevo variam com o terreno que passa por baixo (a 54 m/s, a cada poucos segundos): sem filtro o
      // zoom e a altura da câmera "pulsariam". Filtro lento (~2 s): a descida (10 m/s) quase não sente.
      const ks = ready ? 1 - Math.exp(-0.5 * dt) : 1;
      sm.alt += ((Number.isFinite(altitude) ? altitude : 1e4) - sm.alt) * ks; // sem chão (espaço profundo): altitude infinita = "longe"
      const near = 1 - clamp01((sm.alt - 6) / 90); // 0 alto, 1 perto do pouso
      const far = clamp01((sm.alt - 60) / 300); // 0 perto, 1 em órbita
      let dist = 78 - 46 * near + 200 * far; // 32 m no pouso, ~190 m em órbita
      if (ex?.alcance != null) dist = Math.min(190, Math.max(20, 15 + 1.2 * ex.alcance)); // acoplagem: aproxima-se junto com o alvo
      const ground = heightAt(theta, 0);
      let relief = 0;
      for (const f of [0.25, 0.5, 0.8]) relief = Math.max(relief, heightAt(theta + (dist * 0.28 * f) / raio(), (dist * f) / raio()) - ground);
      const lift = livre ? 0 : Math.min(relief, 20) * 1.4 * near; // sobe só se houver morro/borda de cratera à frente, perto do solo
      sm.lift += (lift - sm.lift) * ks;
      const side = dist * 0.28, rise = dist * 0.1 + 2 + sm.lift;
      // Em altitude, olha mais para baixo para o chão aparecer no quadro.
      const down = 4 + 6 * (1 - near) + Math.min(sm.alt * 0.15, 20) + 60 * far;
      camera.position.set(x + tx * side + ux * rise, y + ty * side + uy * rise, dist); // rígida: sem atraso nem balanço
      if (ex?.alcance != null) { // mira entre o módulo e o alvo quando perto (os dois ficam no quadro)
        const w = Math.min(0.5, Math.max(0, 1 - ex.alcance / 150));
        look.set(x + (ex.alvo.x - x) * w, y + (ex.alvo.y - y) * w, 0);
      } else look.set(x - ux * down, y - uy * down, 0);
      const k = ready ? 1 - Math.exp(-4 * dt) : 1;
      wantUp.set(ux, uy, 0);
      up.lerp(wantUp, k).normalize();
      camera.up.copy(up);
      camera.lookAt(look);
      ready = true;
      if (shake > 0.001) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        shake *= Math.exp(-2.2 * dt);
      }
    },
  };
}
