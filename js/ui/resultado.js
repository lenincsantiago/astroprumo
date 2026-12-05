import { T } from './strings.pt-br.js';

// Título e texto do resultado de uma missão (tela de resultado e anúncio para leitor de tela usam a mesma regra).
// r = { outcome, reasons, objetivo }. Explosão comum (colisão, solo, fora da área) nunca vira "acoplagem brusca".
export function textoResultado(r) {
  const m = r.reasons ?? [];
  if (r.objetivo === 'acoplagem' && (r.outcome !== 'crash' || m.includes('acoplagem_brusca'))) {
    return T.resultado.acoplagem[r.outcome === 'crash' ? 'brusca' : r.outcome];
  }
  if (r.objetivo === 'retorno' && r.outcome === 'perfect') return T.resultado.retorno.perfect; // a missão só acaba em órbita
  if (r.objetivo === 'escuta') {
    if (r.outcome === 'perfect') return T.resultado.escuta.perfect;
    if (m.includes('vale_rompeu')) return T.resultado.escuta.rompeu;
    if (m.includes('carga_danificada')) return T.resultado.escuta.instrumento;
  }
  if (m.includes('carga_danificada')) return T.resultado.carga;
  if (m.includes('amostra_danificada')) return T.resultado.amostra;
  return T.resultado[r.outcome];
}

// arredonda para cima: um valor que passou do limite nunca aparece igual ou abaixo dele por arredondamento
const medido = (v) => (Math.ceil(v * 100 - 1e-9) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const limite = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

// Linhas de motivo da falha, com os valores medidos. Medidas sem motivo próprio (carga, amostra, acoplagem) viram linhas extras.
export function linhasMotivos(r) {
  const texto = (m) => T.medidas[m.nome](medido(m.valor), limite(m.limite));
  const medidas = r.medidas ?? [];
  const motivos = r.reasons ?? [];
  return [
    ...motivos.map((nome) => { const m = medidas.find((x) => x.nome === nome); return m ? texto(m) : (T.motivos[nome] ?? nome); }),
    ...medidas.filter((m) => !motivos.includes(m.nome)).map(texto),
  ];
}
