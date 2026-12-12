# Handoff · Rodada 08 · Frase entre o filme e as dificuldades

Data: 12/12/2026. Escopo: um micro-momento novo e as duas passagens que o ligam ao resto. Capa, filme, mapa, clímax, encerramento, tipografia e identidade não mudaram.

## Sequência

Capa → Filme → **Frase** → Dificuldades / Oportunidades / Processo e validação → Conciliação Fiscal → Mapa → Clímax do tempo → Encerramento. São 14 etapas. A nova etapa é `frase`.

- Um avanço entra na frase.
- Outro avanço sai da frase para as dificuldades.
- Nada avança sozinho.

## Decisão sobre a caricatura: não usada

A frase e o grafismo do sistema carregam o momento, sem personagem. As alternativas foram avaliadas e nenhuma atingiu o nível do resto da apresentação:

- **Retrato vetorial feito à mão.** Não chegaria ao acabamento da apresentação.
- **Foto recortada.** Vetada no pedido.
- **Traço automático de foto.** Fica com cara de colagem.
- **Caricaturas prontas.** As que circulam são cômicas ou de licença incerta.

Pelo próprio critério do pedido, a solução tipográfica fica melhor que um personagem fraco. Nenhum asset externo foi incluído.

## Atribuição

A frase aparece como "Albert Einstein", discreta, no lugar e no desenho da fonte do filme. Atenção: a formulação vem do físico John A. Wheeler, em artigo da Newsweek de 1979, onde ele a lista entre as "regras de trabalho" de Einstein. Não há fonte primária do próprio Einstein ([Quote Investigator](https://quoteinvestigator.com/2021/10/07/difficulty/)). A ressalva está nas notas do apresentador. Para ser rigoroso no palco, troque por "atribuída a Albert Einstein" em `src/scenes/frase.ts`.

## Composição

- Fundo marfim e Montserrat em quatro linhas: "No meio da / **dificuldade** / encontra-se a / **oportunidade**".
- Mesma hierarquia da capa, com peso 500 no texto e 700 nas palavras-chave:
  - "dificuldade" no cinza das dificuldades;
  - "oportunidade" no verde das oportunidades.
- A frase se apoia numa régua de 1680 px, a largura do quadro do filme.
- Sem caixa, aspas, moldura ou card.

## Filme → frase

1. O marcador e a fonte do filme saem, como na saída aprovada.
2. O quadro se fecha sobre a própria borda inferior. A imagem é recortada, nunca deformada, e a última faixa vira a régua.
3. A frase sobe da régua, linha a linha, com o mesmo recorte dos números do clímax.
4. "Albert Einstein" entra onde estava "Fome de Poder (2016)".

## Frase → dificuldades

- "dificuldade" e "oportunidade" saem da frase e viram os grupos DIFICULDADES e OPORTUNIDADES.
- A palavra e o rótulo fazem o mesmo trajeto, com a mesma razão de escala, e coincidem o caminho todo (medido: desvio de até 2 px).
- No trajeto, a palavra abre o espaçamento até cada letra cair sobre a letra do rótulo. Só então trocam de opacidade, e o plural entra nessa troca.
- O resto da frase recolhe para cima e a atribuição sai primeiro.
- A régua se recolhe na origem das trajetórias. Ao passar por cada guia vertical da estrutura (x = 1800, 1380, 560), levanta essa guia.
- Depois entram os itens e as trajetórias quebradas, como antes.

Mudança consequente: o grupo OPORTUNIDADES já aparece na etapa 4, vindo da frase. Os itens das oportunidades continuam entrando só na etapa 5.

## Retorno

Tudo reversível, pelo mecanismo da rodada 07. Na volta:

- os grupos voltam a ser as palavras;
- a régua reabre o quadro do filme no último quadro;
- o filme não toca.

## Validação

- **Regressão:** `scripts/regressao-navegacao.mjs`, com a seção 12 nova (frase, passagem, retorno) e os testes ajustados para 14 etapas. Resultado: **234/240**, em `.evidencias-local/rodada-08/testes/regressao-final.txt`. As 6 falhas são as mesmas da baseline anterior às rodadas 07 e 08: sobreposição de caixas de linha dos números grandes e `textContent` sem espaço no teste. Nenhuma falha nova.
- **Gravações:**
  - `frase-ida-e-volta.webm`: filme → frase → dificuldades → frase → filme. Marcas em `marcas-frase.txt`.
  - `ida-e-volta.webm`: percurso completo de 14 etapas nos dois sentidos.
  - `interrupcoes.webm`.
- **Capturas** 1920 × 1080 (`frase.png`, `contexto-1.png` a `contexto-3.png`) e gravações em `.evidencias-local/rodada-08/final/`.

## Arquivos

- Novos: `src/scenes/frase.ts`, `docs/handoff-rodada-08.md`.
- Alterados: `src/main.ts`, `src/scenes/contexto.ts`, `src/scenes/dom.ts` (`wordToLabel`), `src/styles/show.css` e os scripts de teste e gravação.
- Backup anterior: `.evidencias-local/rodada-08/backup-antes/`.
