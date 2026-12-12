# Handoff · Rodada 09 · Einstein em linhas na frase

Data: 12/12/2026. Escopo: o retrato de Einstein na etapa `frase`. A frase, a régua, a atribuição e as passagens aprovadas não mudaram, exceto o necessário para integrar a arte.

## Decisão: retrato usado, variante "traço central"

**O asset não é um busto 3D.** `Albert.stl` é uma placa de 140 × 140 × 3 mm, com 26.514 triângulos, estanque e com furo de pendurar no topo:

- base em z = 1,1 mm;
- desenho de pinceladas em alto-relevo até z = 3 mm;
- o desenho é o Einstein de língua de fora, a partir da foto de 1951;
- rosto bem reconhecível e malha limpa: 84 pinceladas vetoriais no corte.

Como a placa é plana, a fonte usada é o corte do relevo em z = 2 mm. As três variantes do pedido foram adaptadas ao relevo:

| Variante | O que é | Resultado |
| --- | --- | --- |
| a · contorno | curva de nível no meio do relevo | 92 traços. Linha dupla em cada pincelada, ruidosa no bigode. |
| b · cortes horizontais | linhas paralelas só onde há relevo | 975 traços. Lê como arte ASCII e perde o refinamento do sistema. |
| **c · traço central** | eixo central de cada pincelada, em monolinha | **193 traços, 1.250 pontos.** Mesmo traço das linhas do mapa e das trajetórias. **Escolhida.** |

Ajustes da variante c, no gerador:

- **Frestas fechadas.** Furos pequenos na máscara são frestas entre pinceladas e viravam laços falsos no esqueleto. Eles são fechados antes de esqueletizar.
- **Íris preservadas.** Ficam os furos redondos com 10 px² ou mais. Medido: as íris têm circularidade de 0,94 a 0,97, e as frestas, no máximo 0,79.
- **Limpeza do esqueleto.** Ramos soltos com menos de 7 px são podados e as continuações retas são unidas nas junções. Depois vem a suavização e o RDP (0,45 px).

Folha comparativa: `.evidencias-local/rodada-09/variantes/folha-variantes.png`, com os SVGs ao lado.

**Tom: atenção.** É a imagem de língua de fora, a mais conhecida e também a mais brincalhona. Na composição ela fica secundária e leve, e a frase continua dominante, mas o momento ganha humor. Se a direção quiser só seriedade, basta reverter este retrato (ver "Como reverter").

## Composição

- O retrato fica à direita da frase, na caixa x 1301–1752, y 356–826, alinhado à altura do bloco de texto.
- Fica acima da régua (y = 889) e não toca no texto nem no crédito.
- Traço de 1,4 px em grafite `#2E3A33`, sem preenchimento e sem acento verde, porque o verde já é de "oportunidade".

## Movimento

- **Entrada (filme → frase).** Os traços se desenham em sequência, de baixo para cima, junto com a subida da frase. Usa `pathLength=100` e `stroke-dashoffset`; começa quando a régua aparece e dura 1,2 s.
- **Saída (frase → contexto-1).** O retrato recolhe com a régua. Cada traço volta à ponta esquerda no instante em que a ponta da régua o cruza, então a régua "leva" o desenho ao se recolher e levantar as guias.
- **Retorno.** Só tweens puros na timeline mestre, com estado inicial explícito e fora das margens do rótulo. O Back percorre o caminho inverso:
  - em contexto-1 → frase, o retrato se redesenha atrás da régua que se estende;
  - em frase → filme, ele se desfaz de cima para baixo antes de a frase descer.
- **Duração.** A entrada passou de cerca de 2,1 s para 2,25 s.

## Licença

- **Na rodada 09 (12/12/2026),** a licença ficou pendente. Origem, autor e licença vieram em branco, e o cabeçalho do STL está vazio.
- **Na release v1.0.0 (12/12/2026),** o solicitante confirmou a licença do modelo (uso não comercial) e a distribuição pública da geometria derivada. O STL original não vai para o repositório.
- **Créditos e condições:** ver `docs/inventario-assets.md`.

## Como reverter

1. Remova o grupo `.q-art` e o retorno de `art` em `src/scenes/frase.ts`.
2. Remova o bloco "O retrato recolhe com a régua" em `src/scenes/contexto.ts`.
3. Apague `src/data/einstein.ts`.

Backup anterior: `.evidencias-local/rodada-09/backup-antes/` (cópia local).

## Validação

- **Regressão:** `scripts/regressao-navegacao.mjs`, com a seção 13 nova:
  - retrato visível e inteiro na frase, dentro da área e sem tocar texto nem crédito;
  - recolhe na passagem e fica oculto em contexto-1;
  - quadros intermediários no Back, nos dois retornos;
  - entrada direta mostra o retrato só na frase;
  - sem erros de página.
- **Resultado:** 245/251, em `.evidencias-local/rodada-09/testes/regressao-final.txt`. Todas as 11 checagens novas passaram. As 6 falhas são as mesmas da baseline desta rodada (234/240, `.evidencias-local/rodada-09/baseline/`).
- **Evidências** em `.evidencias-local/rodada-09/final/`:
  - `frase.png` (1920 × 1080);
  - `frase-ida-e-volta.webm`, com `marcas-frase.txt`;
  - `quadros/ida-02…`, `ida-03…`, `volta-02…` e `volta-03…`.

## Gerar de novo

```
python -m venv <venv fora do projeto>
<venv>/Scripts/python -m pip install trimesh numpy scikit-image scipy shapely
<venv>/Scripts/python -I scripts/gerar-einstein.py <cópia de Albert.stl> centro [--folha <dir>]
```

## Arquivos

- Novos:
  - `scripts/gerar-einstein.py`;
  - `src/data/einstein.ts` (gerado);
  - `docs/handoff-rodada-09.md`.
- Alterados:
  - `src/scenes/frase.ts`;
  - `src/scenes/contexto.ts`;
  - `scripts/regressao-navegacao.mjs`;
  - `scripts/gravar-retorno.mjs`, que ganhou o modo `frase`;
  - `docs/inventario-assets.md`.
