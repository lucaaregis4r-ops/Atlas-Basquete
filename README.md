# Atlas Basquete

**Scouting de equipes e atletas do basquete brasileiro com base em registros publicados.** O Atlas ajuda técnicos e scouts a preparar a leitura de um jogo, mantendo amostra, cobertura e fonte junto de cada análise. Na NBB, também mostra previsões exploratórias de jogos futuros com Chronos-2.

[**Abrir o Atlas**](https://lucaaregis4r-ops.github.io/Atlas-Basquete/)

## Como usar

1. Escolha a competição e a temporada; o Atlas abre por padrão o recorte mais recente com placares finais.
2. Escolha a equipe em foco e, se quiser, uma segunda equipe para comparar.
3. Navegue por **Resumo**, **Equipes**, **Arremessos**, **Atletas**, **Jogos** e **Previsões**. Em Arremessos, consulte o mapa e, quando houver coordenadas, o perfil por zona e período; uma segunda equipe selecionada pode ser comparada. A equipe e a temporada permanecem selecionadas entre as áreas.
4. Abra o link de origem de um jogo para conferir o registro publicado.

A navegação horizontal compacta se inspira no padrão de abas do Simulador do Brasileirão. O Atlas usa identidade e conteúdo próprios.

## Dados e limites

- **NBB e LDB:** placares descobertos nas tabelas da LNB, parciais de períodos e relatórios consultados. O Atlas usa médias de temporada publicadas pela LNB e mapeia tentativas apenas nos jogos cujos relatórios passaram pela conferência existente.
- **CBI:** calendários, placares e súmulas individuais da plataforma Go Champs/CBB. Um boxscore só entra após conferência dos totais dos dois lados com o placar final. Estatísticas de atleta somam apenas jogos disputados em súmulas conferidas; elas não equivalem à temporada completa. Rebotes, assistências e desperdícios ficam indisponíveis enquanto a captura os informar como zero para todos os atletas.
- **Coordenadas:** a LNB publica posições relativas em parte dos relatórios. O CBI não publica posição de arremessos, então não há mapa de quadra nessa fonte.
- **Leitura tática:** as zonas de arremesso são aproximadas a partir da quadra publicada. As análises descrevem os relatórios disponíveis e não identificam posses, jogadas ensaiadas ou marcações defensivas.
- **Amostras:** cobertura varia por temporada, equipe, jogo e atleta. O Resumo mostra cobertura da competição, e a tabela de Jogos marca os registros encontrados por partida.

As previsões NBB combinam Chronos-2 com placares finais observados para projetar pontos por equipe nos jogos publicados para os próximos 14 dias. A interface exibe intervalos P10/P50/P90, tamanho da amostra, data de geração, horário/local quando disponíveis, referência por médias observadas, fragilidades defensivas e atletas em evidência com médias oficiais.

As previsões são exploratórias, não probabilidades calibradas. Não incorporam escalações, lesões, minutos esperados ou informação de mercado. A referência por médias aparece separadamente; divergências entre métodos ficam visíveis. Dados ausentes permanecem indisponíveis. Fragilidades de arremesso só usam partidas com tentativas e cestas válidas, com a cobertura correspondente.

A página NBB mostra a classificação por campanha e confronto direto, além da posição e do retrospecto projetados para o fim dos 34 jogos da fase regular. Essa projeção estende o aproveitamento Pythagoreano dos placares observados aos jogos restantes e não altera a colocação oficial. O índice de acerto é calculado apenas para previsões salvas antes do início e jogos que depois têm resultado final: mostra acerto do vencedor pelo P50, erro absoluto médio de placar e tamanho da amostra. O índice começa quando houver partidas previstas e concluídas; não há retrospectiva artificial.

## Desenvolvimento local

Requisitos: Python 3.10+ e Node.js 22.12+.

Na raiz do repositório, gere os arquivos estáticos que alimentam o app:

```bash
python -m cbb export
```

Instale e inicie o frontend:

```bash
cd web
npm ci
npm run dev
```

Para preparar a versão de produção localmente:

```bash
npm run build
npm run preview
```

A pasta `web/public/data/` é gerada e ignorada pelo Git. `python -m cbb export` lê os snapshots observados em `docs/exports/nbb_observed.json` e `docs/exports/cbi_observed.json`; esses arquivos são mantidos no repositório como entradas dos coletores. O frontend carrega o manifesto e apenas a temporada selecionada; o arquivo de arremessos é solicitado quando a área correspondente é aberta.

Para gerar previsões NBB localmente, instale o extra opcional Chronos-2 e rode:

```bash
python -m pip install -e '.[forecast]'
python -m cbb forecast-nbb
```

O comando grava `web/public/data/forecasts/nbb.json`. A inferência só ocorre quando há jogos futuros elegíveis e ao menos quatro resultados finais por equipe. Sem agenda elegível, é criado um pacote válido sem jogos projetados.

Para atualizar as fontes manualmente, instale Beautiful Soup e execute:

```bash
python -m pip install 'beautifulsoup4>=4.12.0'
python -m cbb sync
```

Se uma coleta falhar, o último snapshot válido da fonte permanece disponível. `python -m cbb sync` tenta LNB e CBI separadamente e depois gera o pacote estático.

## Publicação

O workflow `.github/workflows/daily_sync.yml` sincroniza e publica quatro vezes ao dia. A etapa pesada do Chronos-2 roda uma vez por dia, no disparo da meia-noite UTC, em execução manual e no primeiro deploy se ainda não houver forecast publicado. Os pesos do modelo ficam em cache; se a instalação ou inferência falhar, o build mantém o último JSON publicado e não bloqueia a sincronização. O workflow publica os mesmos arquivos compilados na raiz e em `docs/`, mantendo compatibilidade com a origem de Pages configurada no repositório. O caminho base do Vite usa `/Atlas-Basquete/` na publicação e `/` no desenvolvimento local.

## Estrutura

- `cbb/extractors/`: coletores e validadores existentes da LNB e CBI.
- `cbb/export/site_data.py`: normalização observada e exportação particionada para o navegador.
- `web/`: aplicação React, TypeScript e Vite.
- `docs/exports/*_observed.json`: snapshots de origem mantidos para sincronização incremental.

O renderer HTML antigo e os arquivos JSON de demonstração não participam da aplicação nem do deploy. Os módulos analíticos históricos continuam no repositório, mas não são usados para preencher a interface pública.
