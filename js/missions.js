// Objetivos e modificadores das missões (puro). Cada fase pode declarar em levels.js:
//   objetivo: { tipo: 'pista' }                       pés dentro da pista (padrão)
//             { tipo: 'farol', raio }                 pousar a menos de `raio` m do farol (sem pista)
//             { tipo: 'descarga', segundos }          pousar na pista e ficar estável `segundos` s; pouso duro perde a carga
//             { tipo: 'acoplagem', segundos }         encontro e acoplagem com o alvo da fase (js/docking.js); `segundos` de travamento
//             { tipo: 'retorno', segundos, altitude } pousar na pista, recolher a carga em `segundos` s e voltar à órbita acima de `altitude` m
//             { tipo: 'amostra', segundos }           igual à descarga, para a coleta de amostra em Bennu (toque a poucos cm/s)
//   modificadores: ['noite', 'motor_falho']
export const objetivoDe = (level) => level.objetivo ?? { tipo: 'pista' };
// Objetivos em que o módulo fica parado `segundos` s depois do toque e um pouso duro perde o que ele leva/coleta.
export const temEspera = (objetivo) => objetivo.tipo === 'descarga' || objetivo.tipo === 'amostra' || objetivo.tipo === 'acoplagem' || objetivo.tipo === 'retorno';

export const modificadoresDe = (level) => level.modificadores ?? [];

// Raio (m) em volta do alvo que vale como pouso: meia-largura da pista, ou o raio do farol.
export const alvoRaio = (level) => {
  const o = objetivoDe(level);
  return o.tipo === 'farol' ? o.raio : o.tipo === 'acoplagem' ? 0 : level.platform.halfWidth; // acoplagem: não há pista
};

// Fração do empuxo realmente entregue no instante t (s). Determinística: a mesma partida oscila igual.
// motor_falho: ~60% com oscilação de ±10% e quedas curtas para 30%.
export function motorFactor(level, t) {
  if (!modificadoresDe(level).includes('motor_falho')) return 1;
  if (Math.sin(2 * Math.PI * 0.23 * t) > 0.92) return 0.3;
  return 0.6 * (0.9 + 0.1 * Math.sin(2 * Math.PI * 0.8 * t));
}
