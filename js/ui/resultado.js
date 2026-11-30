import { T } from './strings.pt-br.js';

// Título e texto do resultado de uma missão (tela de resultado e anúncio para leitor de tela usam a mesma regra).
// r = { outcome, reasons, objetivo }. Explosão comum (colisão, solo, fora da área) nunca vira "acoplagem brusca".
export function textoResultado(r) {
  const m = r.reasons ?? [];
  if (r.objetivo === 'acoplagem' && (r.outcome !== 'crash' || m.includes('acoplagem_brusca'))) {
    return T.resultado.acoplagem[r.outcome === 'crash' ? 'brusca' : r.outcome];
  }
  if (m.includes('carga_danificada')) return T.resultado.carga;
  if (m.includes('amostra_danificada')) return T.resultado.amostra;
  return T.resultado[r.outcome];
}
