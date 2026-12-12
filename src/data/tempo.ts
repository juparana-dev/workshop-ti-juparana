/**
 * Tempo de conferência: soma dos três testes de conferência do relatório diário
 * (memória de cálculo interna da Juparanã, aba fiscal).
 * Só tempo. Sem extrapolação anual, financeira, de pessoas ou por unidade.
 */
export const TESTES = [
  { manual: 165, auto: 5 },
  { manual: 150, auto: 30 },
  { manual: 84, auto: 10 },
] as const;
export const MIN_MANUAL = 399; // 6h39
export const MIN_AUTO = 45;
export const MIN_DIFERENCA = 354; // 5h54
export const REDUCAO = 0.887; // 88,7% (354/399 = 0,8872)
/** Fração do comprimento manual que o tempo com automação ocupa na mesma escala: 45/399 ≈ 11,3%. */
export const FRACAO_AUTO = MIN_AUTO / MIN_MANUAL;

(function conferir() {
  const manual = TESTES.reduce((s, t) => s + t.manual, 0);
  const auto = TESTES.reduce((s, t) => s + t.auto, 0);
  const erros: string[] = [];
  if (manual !== MIN_MANUAL || auto !== MIN_AUTO || manual - auto !== MIN_DIFERENCA) erros.push('tempos dos testes');
  if (Math.round((MIN_DIFERENCA / MIN_MANUAL) * 1000) / 1000 !== REDUCAO) erros.push('redução ≠ 88,7%');
  if (Math.round(FRACAO_AUTO * 1000) / 10 !== 11.3) erros.push('fração ≠ 11,3%');
  if (erros.length) throw new Error('Tempo: ' + erros.join('; '));
})();

export const fmtHoras = (min: number) => {
  const m = Math.round(min);
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
};
export const fmtPct = (v: number) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v * 100);
