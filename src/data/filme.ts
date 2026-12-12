/**
 * Filme da abertura: arquivo, enquadramento útil e capítulos públicos.
 *
 * Os limites dos capítulos foram medidos no arquivo final `public/video/fome-de-poder-recortes.mp4`
 * (78,41 s), montado por `assets-inbox/video/cortar.sh` com os recortes 5,35–36,33 s,
 * 80,55–109,60 s e 123,35–141,73 s do original. Durações: 30,98 s, 29,05 s e 18,38 s.
 * Conferência por luminância: as passagens pelo preto entre recortes têm o quadro mais escuro em
 * 30,97 s e em 60,00–60,10 s. Não derivar estes valores de gravações de tela nem do YouTube.
 */
export const FILME = {
  src: 'video/fome-de-poder-recortes.mp4',
  quadroFinal: 'video/fome-de-poder-ultimo-quadro.jpg',
  /** Identificação pública. A referência completa fica nas notas do apresentador. */
  fonte: 'Fome de Poder (2016)',
  referencia: 'Fome de Poder (The Founder, 2016), direção de John Lee Hancock',
  /**
   * O arquivo é 1920×1080 com a imagem 2,40:1 em 1920×800 a partir de y = 140 (faixas pretas
   * de 140 px no próprio arquivo, sem legenda queimada; medido com cropdetect em todo o filme).
   * O palco mostra só a área útil, recortada por CSS: o arquivo e o quadro final não mudam.
   */
  arquivo: { w: 1920, h: 1080 },
  util: { y: 140, h: 800 },
  /** Área do filme no palco: margens da apresentação (120 a 1800) e faixas de apoio iguais. */
  quadro: { x: 120, y: 190, w: 1680, h: 700 },
} as const;

export interface Capitulo {
  inicio: number;
  fim: number;
  numero: string;
  nome: string;
}

export const CAPITULOS: readonly Capitulo[] = [
  { inicio: 0, fim: 30.98, numero: '01/03', nome: 'Desenhar o processo' },
  { inicio: 30.98, fim: 60.03, numero: '02/03', nome: 'Testar e identificar' },
  { inicio: 60.03, fim: 78.41, numero: '03/03', nome: 'Ajustar o fluxo e testar de novo' },
];

/** Capítulo ativo para um instante da mídia. Depois do fim, permanece no último. */
export function capituloEm(t: number): number {
  const i = CAPITULOS.findIndex((c) => t < c.fim);
  return i < 0 ? CAPITULOS.length - 1 : i;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const RESUMO_CAPITULOS = CAPITULOS
  .map((c) => `${c.numero} ${c.nome} (${mmss(c.inicio)}–${mmss(c.fim)})`)
  .join(' · ');
