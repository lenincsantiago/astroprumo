import * as THREE from 'three';

// Chama do motor: cone com shader próprio, comprimento e brilho proporcionais ao empuxo.
export function createFlame({ reducedMotion = false } = {}) {
  const geo = new THREE.ConeGeometry(0.55, 1, 20, 6, true);
  geo.rotateX(Math.PI); // ponta para baixo
  geo.translate(0, -0.5, 0); // base em y = 0, ponta em y = -1

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uThrottle: { value: 0 }, uTime: { value: 0 }, uFlicker: { value: reducedMotion ? 0 : 1 } },
    vertexShader: /* glsl */ `
      uniform float uThrottle;
      uniform float uTime;
      uniform float uFlicker;
      varying float vT;
      varying vec2 vUv;
      void main() {
        vT = clamp(-position.y, 0.0, 1.0);          // 0 na base, 1 na ponta
        vUv = uv;
        float flicker = 1.0 + uFlicker * 0.12 * sin(uTime * 55.0 + vT * 9.0);
        float len = (0.4 + 5.5 * uThrottle) * flicker;
        vec3 p = position;
        p.y *= len;
        p.xz *= (0.55 + 0.6 * uThrottle) * (1.0 + uFlicker * 0.1 * sin(uTime * 40.0 + position.y * 12.0));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uThrottle;
      uniform float uTime;
      uniform float uFlicker;
      varying float vT;
      varying vec2 vUv;
      void main() {
        // na borda, o antisserrilhamento extrapola vT além de 1: pow de base negativa = NaN, e o bloom apagava a tela
        float fade = pow(max(1.0 - vT, 0.0), 1.4);
        float core = pow(max(1.0 - vT, 0.0), 3.0);
        float ring = 0.85 + 0.15 * sin(vUv.x * 40.0 + uFlicker * uTime * 30.0);   // faixas do escapamento
        vec3 orange = vec3(1.0, 0.45, 0.08);
        vec3 blue = vec3(0.55, 0.8, 1.0);
        vec3 c = mix(orange, blue, core) * (1.2 + core);
        gl_FragColor = vec4(c * ring, fade * uThrottle * 1.3);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false; // o vertex shader estica a malha além da caixa original
  mesh.visible = false;
  return {
    mesh,
    update(throttle, time) {
      mesh.visible = throttle > 0.02;
      material.uniforms.uThrottle.value = throttle;
      material.uniforms.uTime.value = time;
    },
  };
}
