# Inventário de assets · v1.0.0

Todos os recursos estão no próprio repositório e no artefato publicado. Nenhum recurso é carregado de outro domínio durante a apresentação.

**Este projeto não tem licença open source.** O código, a composição e os textos pertencem à Juparanã: todos os direitos reservados. Materiais de terceiros seguem as condições abaixo e **não podem ser reutilizados fora desta apresentação**.

## Marca e fotografia (Juparanã)

| Asset | Arquivo | Origem | Condição |
| --- | --- | --- | --- |
| Logo Juparanã com slogan (cor) | `public/brand/logo-jup.svg` | SVG oficial fornecido pela Juparanã | Marca da organização. Uso institucional, sem alteração de forma ou cor. |
| Logo Juparanã (mono) | `public/brand/logo-jup-mono.svg` | SVG oficial fornecido pela Juparanã | Idem. Reserva, fora da sequência. |
| Capa | `public/photo/capa-3840.webp` · 3840 × 2162 | Foto fornecida e aprovada pela Juparanã. Redimensionada com Lanczos e convertida em WebP q90. | Uso institucional. |
| Panorâmica noturna | `public/photo/juparana-noite-larga.webp` · 2880 × 1122 | Recorte, sem retoque, de foto fornecida pela Juparanã | Uso institucional. |

## Terceiros

| Asset | Arquivo | Origem e créditos | Condição de distribuição |
| --- | --- | --- | --- |
| Recortes de *Fome de Poder* (*The Founder*, 2016) | `public/video/fome-de-poder-recortes.mp4` · 1920 × 1080, 78,4 s, H.264 | Três trechos da cena da quadra de tênis, montados sem alteração de imagem. Crédito no palco: "Fome de Poder (2016)". | Obra protegida por direito autoral. Distribuição pública **autorizada pelo solicitante (Juparanã) em 12/12/2026**, para exibição nesta apresentação. |
| Último quadro do recorte | `public/video/fome-de-poder-ultimo-quadro.jpg` · 1920 × 1080 | Extraído do arquivo acima | Mesma condição do filme. |
| Retrato de Einstein em linhas | `src/data/einstein.ts`, gerado por `scripts/gerar-einstein.py` | Vetorização (traço central) de um modelo STL de terceiro: placa em relevo com o desenho de Einstein de língua de fora, fornecida pelo solicitante. O desenho deriva da fotografia de Arthur Sasse (1951). Crédito do autor do modelo: a completar pelo solicitante. | Obra derivada. Licença do modelo informada pelo solicitante como de uso não comercial, com **distribuição da geometria derivada confirmada pelo solicitante em 12/12/2026**. Uso não comercial, só nesta apresentação. **O STL original não está no repositório.** |
| Montserrat (variável) | `public/fonts/montserrat-latin-wght-normal.woff2` | The Montserrat Project Authors, via Fontsource | SIL Open Font License 1.1 (`public/fonts/Montserrat-OFL.txt`). |
| Manrope (variável) | `public/fonts/manrope-latin-wght-normal.woff2` | The Manrope Project Authors, via Fontsource | SIL Open Font License 1.1 (`public/fonts/Manrope-OFL.txt`). |
| Malha municipal do Pará e do Maranhão | `src/data/territorio.ts`, gerado por `scripts/gerar-territorio.py` | IBGE, via tbrugz/geodata-br (`geojs-15-mun.json`, `geojs-21-mun.json`) | CC0 1.0. Pontos marcam o município (centroide), não o endereço das unidades. |
| GSAP 3.15.1 | dependência npm, empacotada no build | GreenSock | Licença padrão "no charge" do GSAP, uso comercial permitido. |

## Frase

"No meio da dificuldade encontra-se a oportunidade" aparece atribuída a Albert Einstein, como aprovado. A formulação foi registrada pelo físico John A. Wheeler na *Newsweek* (12/03/1979), entre as "regras de trabalho" de Einstein, e não tem fonte primária do próprio Einstein (Quote Investigator, 07/10/2021). A ressalva está nas notas do apresentador.

## Gerado em código

Os grafismos são vetores SVG desenhados pelo código, sem imagem externa:

- feixes, trajetórias, guias, cotas e régua de tempo, em `src/scenes/*.ts`;
- o comprimento da régua é proporcional aos minutos de `src/data/tempo.ts`, em escala única a partir de zero.

## Dados

- **Unidades:** `src/data/unidades.ts` traz a lista fornecida pela Juparanã, com 14 unidades em 8 municípios. Os nomes aparecem só nas notas do apresentador.
- **Tempos:** `src/data/tempo.ts` traz a soma de três testes de conferência do relatório diário (6h39 manual, 45 min com automação). Sem extrapolação financeira, anual ou por pessoa.

## Fora do repositório

Ficam só na cópia local do projeto:

- arquivos originais em alta resolução;
- o STL de origem do retrato;
- as cópias brutas do filme e da malha;
- referências de estudo;
- evidências de ensaio;
- versões descontinuadas e o histórico das rodadas (`docs/historico/`).
