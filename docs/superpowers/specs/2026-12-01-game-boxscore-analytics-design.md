# Análise de súmulas por jogo

## Intenção

Dar ao técnico e ao scout uma leitura comparativa de uma partida e de cada atleta quando a fonte publica uma súmula individual por jogo.

## Objetivos

- Exibir no jogo os totais de arremessos de 2 pontos, 3 pontos e lances livres, com tentativas e aproveitamento.
- Calcular eFG%, TS%, 3PA/FGA e FTA/FGA somente quando os campos de entrada forem completos e consistentes.
- Mostrar totais por equipe e linhas por atleta em um painel que abre dentro da lista de jogos.
- Validar a soma dos pontos dos atletas contra o placar oficial antes de mostrar totais avançados da equipe.
- Preservar ausências como indisponíveis, nunca convertê-las em zero.

## Fora de escopo

- Estimar posses, pace, ORtg/DRtg, TOV%, ORB%, uso, PIR ou métricas individuais que precisem de rebotes, turnovers, minutos ou escalações.
- Estimar Markov, transição, clutch ou qualidade contextual de arremesso.
- Criar súmulas jogo a jogo para competições cuja fonte não publica essas linhas.

## Dados e limites observados

- O snapshot CBI contém 708 jogos encerrados com linhas individuais de pontos e arremessos. O feed também envia rebotes, assistências e turnovers como zero em todas as linhas; esses campos não serão exportados como medidas.
- O snapshot LNB/NBB publica placares por período e alguns eventos de arremesso, mas não linhas individuais completas de box score por jogo.
- Um dos lados em uma súmula CBI não reconcilia a soma dos pontos dos atletas com o placar. A tela deverá sinalizar a divergência e suprimir os totais de equipe derivados para esse lado, mantendo as linhas individuais visíveis.

## Abordagem

Estender o JSON existente de temporada com uma súmula normalizada opcional em cada jogo. O exportador CBI preserva pontos, 2P, 3P, lances livres e status de participação. Um módulo de domínio calcula os indicadores a partir desses campos. A tabela de jogos oferece um painel expansível; jogos sem box score individual não mostram o controle.

## Regras de cálculo

- `2P% = 2PM / 2PA`; `3P% = 3PM / 3PA`; `FT% = FTM / FTA`.
- `eFG% = (2PM + 1,5 × 3PM) / (2PA + 3PA)`.
- `TS% = PTS / [2 × (FGA + 0,44 × FTA)]`.
- `3PA/FGA = 3PA / (2PA + 3PA)`; `FTA/FGA = FTA / (2PA + 3PA)`.
- TOV% e ORB% aparecem como indisponíveis, portanto o painel indica cobertura de 2 dos 4 fatores.
- Totais avançados de equipe só aparecem quando as linhas participantes estão completas, cada linha fecha com seus pontos e a soma dos pontos da equipe fecha com o placar oficial.

## Abordagens consideradas

- **Adicionar apenas métricas à tela de eficiência:** não resolve a leitura por partida, pois o dataset atual guarda principalmente médias da temporada.
- **Criar um detalhe separado com rotas:** adiciona navegação e estado sem necessidade para os dados pequenos da súmula.
- **Abordagem escolhida — painel expansível na tabela de jogos:** mantém o usuário no jogo, expõe a súmula onde ela existe e exige apenas uma extensão opcional do payload.

## Critério de conclusão

Os jogos CBI com súmula abrem o painel com métricas de equipe e atleta; dados ausentes ou inconsistentes não viram zero nem geram ratings por posse. Jogos sem súmula individual não exibem uma falsa análise. A documentação de métricas descreve os campos disponíveis e as limitações.
