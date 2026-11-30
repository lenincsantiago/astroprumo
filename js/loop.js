// Passo fixo com acumulador: a física roda sempre em `dt` fixo, qualquer que seja o FPS.
export function createFixedStepper(update, dt, maxSteps) {
  let acc = 0;
  return {
    // frameSeconds: tempo real do quadro. Retorna alpha (0..1) para interpolação.
    advance(frameSeconds) {
      if (!(frameSeconds > 0)) return acc / dt; // ignora negativo, 0 e NaN
      acc += frameSeconds;
      let steps = 0;
      while (acc >= dt && steps < maxSteps) {
        update(dt);
        acc -= dt;
        steps++;
      }
      if (acc >= dt) acc = 0; // limite atingido: descarta o excesso (evita espiral de lentidão)
      return acc / dt;
    },
  };
}
