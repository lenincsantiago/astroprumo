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

// Terra no céu lunar, como na vida real: a Lua mostra sempre o mesmo lado, então a Terra fica parada no céu,
// numa direção que só depende do lugar (level.local). Convenção do jogo: leste = sentido da órbita, norte = −Z.
export const TERRA_DIST = 2270;
export const TERRA_RAIO = TERRA_DIST * Math.tan((0.95 * Math.PI) / 180); // diâmetro aparente real: 1,9°
const unit = (v) => v.map((c) => c / Math.hypot(...v));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const base = (f, n) => [f, n, cruz(f, n)];
const rad = ({ lat, lon }) => [(lat * Math.PI) / 180, (lon * Math.PI) / 180];

export function orientarTerra(level) {
  if (!level.terra) return null;
  const [lat, lon] = rad(level.local), [flat, flon] = rad(level.terra);
  const a = level.alvo ? level.start.angle : level.platform.angle;
  const mundo = (leste, norte, cima) => [leste * Math.cos(a) + cima * Math.sin(a), cima * Math.cos(a) - leste * Math.sin(a), -norte];
  const dir = mundo(-Math.sin(lon), -Math.sin(lat) * Math.cos(lon), Math.cos(lat) * Math.cos(lon));
  const eixoLua = mundo(0, Math.cos(lat), Math.sin(lat)); // norte da Terra ≈ norte da Lua; já é perpendicular a dir
  const p = [Math.cos(flat) * Math.cos(flon), Math.sin(flat), -Math.cos(flat) * Math.sin(flon)];
  const local = base(p, unit([-p[1] * p[0], 1 - p[1] * p[1], -p[1] * p[2]]));
  const ceu = base(dir.map((c) => -c), eixoLua);
  const eixo = (i) => [0, 1, 2].map((k) => ceu[0][k] * local[0][i] + ceu[1][k] * local[1][i] + ceu[2][k] * local[2][i]);
  return { pos: dir.map((c) => c * TERRA_DIST), eixoX: eixo(0), eixoY: eixo(1), eixoZ: eixo(2) };
}
