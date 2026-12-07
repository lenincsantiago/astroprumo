// Objetivos e modificadores das missões (puro). Cada fase pode declarar em levels.js:
//   objetivo: { tipo: 'pista' }                       pés dentro da pista (padrão)
//             { tipo: 'farol', raio }                 pousar a menos de `raio` m do farol (sem pista)
//             { tipo: 'descarga', segundos }          pousar na pista e ficar estável `segundos` s; pouso duro perde a carga
//             { tipo: 'acoplagem', segundos }         encontro e acoplagem com o alvo da fase (js/docking.js); `segundos` de travamento
//             { tipo: 'retorno', segundos, altitude } pousar na pista, recolher a carga em `segundos` s e voltar à órbita acima de `altitude` m
//             { tipo: 'escuta', segundos, fuga, alturaSegura, altitude }  como o retorno, com contagem para sair do vale
//             { tipo: 'amostra', segundos }           igual à descarga, para a coleta de amostra em Bennu (toque a poucos cm/s)
//   modificadores: ['noite']
export const objetivoDe = (level) => level.objetivo ?? { tipo: 'pista' };
// Objetivos em que o módulo fica parado `segundos` s depois do toque e um pouso duro perde o que ele leva/coleta.
// Objetivos de ida e volta: depois da espera no chão, o voo continua até a órbita.
export const temVolta = (objetivo) => objetivo.tipo === 'retorno' || objetivo.tipo === 'escuta';
export const temEspera = (objetivo) => objetivo.tipo === 'escuta' || objetivo.tipo === 'descarga' || objetivo.tipo === 'amostra' || objetivo.tipo === 'acoplagem' || objetivo.tipo === 'retorno';

export const modificadoresDe = (level) => level.modificadores ?? [];

// Raio (m) em volta do alvo que vale como pouso: meia-largura da pista, ou o raio do farol.
export const alvoRaio = (level) => {
  const o = objetivoDe(level);
  return o.tipo === 'farol' ? o.raio : o.tipo === 'acoplagem' ? 0 : level.platform.halfWidth; // acoplagem: não há pista
};

// Terra no céu lunar, como na vida real: a Lua mostra sempre o mesmo lado, então a Terra fica parada no céu,
// numa direção que só depende do lugar (level.local). Convenção do jogo: leste = sentido da órbita, norte = −Z.
export const TERRA_DIST = 2270;
export const TERRA_RAIO = TERRA_DIST * Math.tan((0.95 * Math.PI) / 180); // diâmetro aparente real: 1,9°
const unit = (v) => v.map((c) => c / Math.hypot(...v));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const base = (f, n) => [f, n, cruz(f, n)];
const rad = ({ lat, lon }) => [(lat * Math.PI) / 180, (lon * Math.PI) / 180];

// Júpiter no céu de Europa (também preso a ela pela maré). Raio médio da órbita 670.900 km, raio de Júpiter 71.492 km: 12,2° de diâmetro.
export const JUPITER_DIST = 2800;
export const JUPITER_RAIO = JUPITER_DIST * Math.tan(Math.asin(71492 / 670900));

// Convenção do jogo no lugar da pista: leste = sentido da órbita, norte = −Z. Devolve (leste, norte, cima) -> vetor do mundo.
const mundoDe = (level) => {
  const a = level.alvo ? level.start.angle : level.platform.angle;
  return (leste, norte, cima) => [leste * Math.cos(a) + cima * Math.sin(a), cima * Math.cos(a) - leste * Math.sin(a), -norte];
};

// Direção do corpo preso pela maré (Terra na Lua) e eixo norte, no mundo do jogo. level.local: lat/lon (leste +) contados
// a partir do ponto que fica sob esse corpo.
function ceuPreso(level) {
  const [lat, lon] = rad(level.local);
  const mundo = mundoDe(level);
  return { dir: mundo(-Math.sin(lon), -Math.sin(lat) * Math.cos(lon), Math.cos(lat) * Math.cos(lon)), eixoNorte: mundo(0, Math.cos(lat), Math.sin(lat)) };
}

// Eixo de rotação do corpo no mundo (norte celeste do corpo). Fase sem `local` (espaço profundo): a vertical do mundo.
export const poloDoMundo = (level) => (level.local ? ceuPreso(level).eixoNorte : [0, 1, 0]);

// Júpiter em Europa (level.jupiter: azimute a partir do norte, altura, escala sobre o tamanho real e inclinação do eixo).
// Não é o lugar real: no real ele ficaria de lado, fora da tela. A inclinação do eixo no céu real depende do lugar (de 0° a 90°);
// o eixo parte da vertical e gira em torno da linha de visada.
export function orientarJupiter(level) {
  const j = level.jupiter;
  if (!j) return null;
  const mundo = mundoDe(level), [az, alt, inc] = [j.azimute, j.altura, j.inclinacao ?? 0].map((g) => (g * Math.PI) / 180);
  const dir = mundo(Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt));
  const v = mundo(0, 0, 1), vd = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], cima = v.map((c, i) => c - vd * dir[i]); // vertical sem a parte ao longo da visada
  const n = Math.hypot(...cima), u = cima.map((c) => c / n);
  const r = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
  return { pos: dir.map((c) => c * JUPITER_DIST), eixo: u.map((c, i) => c * Math.cos(inc) + r[i] * Math.sin(inc)), escala: j.escala ?? 1 };
}

export function orientarTerra(level) {
  if (!level.terra) return null;
  const [flat, flon] = rad(level.terra);
  const { dir, eixoNorte: eixoLua } = ceuPreso(level); // norte da Terra ≈ norte da Lua; já é perpendicular a dir
  const p = [Math.cos(flat) * Math.cos(flon), Math.sin(flat), -Math.cos(flat) * Math.sin(flon)];
  const local = base(p, unit([-p[1] * p[0], 1 - p[1] * p[1], -p[1] * p[2]]));
  const ceu = base(dir.map((c) => -c), eixoLua);
  const eixo = (i) => [0, 1, 2].map((k) => ceu[0][k] * local[0][i] + ceu[1][k] * local[1][i] + ceu[2][k] * local[2][i]);
  return { pos: dir.map((c) => c * TERRA_DIST), eixoX: eixo(0), eixoY: eixo(1), eixoZ: eixo(2) };
}
