/**
 * Unidades da operação. `cadastro` reproduz literalmente a lista enviada pelo solicitante em
 * 11/12/2026 (nome no cadastro e município - UF). Os handoffs e a memória de cálculo não trazem
 * lista de unidades. A menção inicial a 16 unidades não foi confirmada: valem estas 14.
 * No cadastro, a unidade de Santa Luzia aparece como "SANTA LUIZIA"; o município é Santa Luzia - MA.
 *
 * A medição de tempo (três testes de conferência do relatório diário) não informa quais unidades
 * cobriu. A tela mostra a abrangência da operação; não afirma que as 14 participaram dos testes.
 * Os nomes ficam só nas notas do apresentador.
 */
export interface Unidade {
  /** Nome como aparece no cadastro. */
  cadastro: string;
  /** Forma de leitura para as notas. */
  nome: string;
  municipio: string;
  uf: 'PA' | 'MA';
}

export const UNIDADES: readonly Unidade[] = [
  { cadastro: 'JUPARANA MORRO ALTO', nome: 'Juparanã Morro Alto', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'JUPARANA', nome: 'Juparanã', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'JUPARANA COMERCIAL AGRICOLA - ACAILANDIA', nome: 'Juparanã Comercial Agrícola - Açailândia', municipio: 'Açailândia', uf: 'MA' },
  { cadastro: 'JUPARANA COMERCIAL AGRICOLA LTDA.- DOM ELISEU', nome: 'Juparanã Comercial Agrícola - Dom Eliseu', municipio: 'Dom Eliseu', uf: 'PA' },
  { cadastro: 'BOA SORTE', nome: 'Boa Sorte', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'CULTIVAR PROGRESSO - JUPARANA', nome: 'Cultivar Progresso - Juparanã', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'JUPARANA - RONDON', nome: 'Juparanã - Rondon', municipio: 'Rondon do Pará', uf: 'PA' },
  { cadastro: 'JUPARANA - SAO FELIX DO XINGU', nome: 'Juparanã - São Félix do Xingu', municipio: 'São Félix do Xingu', uf: 'PA' },
  { cadastro: 'CULTIVAR JUPARANA', nome: 'Cultivar Juparanã', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'CULTIVAR LUIZA - JUPARANA', nome: 'Cultivar Luiza - Juparanã', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'JUPARANA COMERCIAL AGRÍCOLA LTDA', nome: 'Juparanã Comercial Agrícola - Tailândia', municipio: 'Tailândia', uf: 'PA' },
  { cadastro: 'UNIDADE CULTIVAR ALVORADA', nome: 'Unidade Cultivar Alvorada', municipio: 'Paragominas', uf: 'PA' },
  { cadastro: 'JUPARANA - REDENCAO', nome: 'Juparanã - Redenção', municipio: 'Redenção', uf: 'PA' },
  { cadastro: 'JUPARANA - SANTA LUIZIA', nome: 'Juparanã - Santa Luzia', municipio: 'Santa Luzia', uf: 'MA' },
];

export const TOTAL_UNIDADES = UNIDADES.length;
export const MUNICIPIOS = [...new Set(UNIDADES.map((u) => u.municipio))];
export const porMunicipio = (m: string) => UNIDADES.filter((u) => u.municipio === m);

// Guarda: falha na carga se a lista divergir da base conferida.
(function conferir() {
  const pa = UNIDADES.filter((u) => u.uf === 'PA').length;
  const ma = UNIDADES.filter((u) => u.uf === 'MA').length;
  const erros: string[] = [];
  if (TOTAL_UNIDADES !== 14) erros.push(`unidades ${TOTAL_UNIDADES} ≠ 14`);
  if (new Set(UNIDADES.map((u) => u.cadastro)).size !== 14) erros.push('cadastro repetido');
  if (pa !== 12 || ma !== 2) erros.push(`PA ${pa} / MA ${ma} ≠ 12 / 2`);
  if (MUNICIPIOS.length !== 8) erros.push(`municípios ${MUNICIPIOS.length} ≠ 8`);
  if (porMunicipio('Paragominas').length !== 7) erros.push('Paragominas ≠ 7');
  if (erros.length) throw new Error('Unidades: ' + erros.join('; '));
})();
