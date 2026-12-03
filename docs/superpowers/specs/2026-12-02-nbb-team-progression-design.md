# Progressão da classificação NBB com escudos

## Intenção

Deixar a classificação da NBB mais legível e comparável ao Atlas do Vôlei, mostrando como a posição projetada de cada equipe pode evoluir ao longo dos próximos jogos e identificando cada clube pelo escudo.

## Abordagens consideradas

1. **Próximos cinco jogos por equipe (escolhida):** coluna da posição atual e um ponto de progressão após cada um dos cinco próximos jogos de cada equipe. Replica a janela curta da referência, permite comparar trajetórias sem fingir precisão até o fim da temporada e cabe na tela atual.
2. **Projeção até o fim da temporada:** mostrar a posição após cada rodada restante. Tem horizonte mais amplo e mais instável, aumenta a densidade da visualização e difere do padrão pedido.

## Objetivos e limites

- Exibir os 18 escudos locais ao lado do nome de cada equipe na tabela NBB; usar a sigla do time como fallback se algum arquivo não carregar. O escudo de São José vem do perfil oficial da equipe na LNB, pois o URL associado ao clube na lista geral retorna 404.
- Mostrar uma trajetória de posições: posição observada hoje e posições simuladas após os próximos cinco jogos programados por equipe.
- Usar os placares P50 do Chronos-2 como base e as distribuições de pontuação disponíveis para estimar chance de vitória; a cada passo, agregar vitórias esperadas e ordenar as equipes pelos critérios da classificação atual.
- Preservar a campanha oficial observada, a projeção final de 34 jogos, o índice de acerto e os próximos jogos já existentes.
- Marcar como parcial qualquer equipe que tenha menos de cinco jogos futuros com previsão disponível; não preencher partidas sem previsão com resultados inventados.
- Obter e guardar os escudos como ativos locais identificados pelo ID da equipe, evitando depender de URLs de terceiros durante a renderização.

## Experiência e dados

A seção atual “Classificação NBB e progressão projetada” passa a combinar uma classificação e um gráfico de linhas. A classificação mantém as equipes na ordem observada hoje, traz posição atual e colunas para os passos `+1` a `+5`, com posição estimada e variação em relação à etapa anterior; o escudo aparece antes do nome da equipe. O gráfico coloca os passos de jogos no eixo horizontal e a posição no vertical (1º lugar no topo), com uma trajetória por equipe e escudos/marcadores para identificá-las. Um texto curto explica que cada etapa resume a expectativa de resultados após aquele número de jogos, não uma classificação oficial.

O pacote Chronos-2 deve abranger jogos suficientes para cobrir os próximos cinco compromissos de cada equipe, em vez de depender apenas da janela atual de 14 dias. A chance de vitória será calculada a partir das previsões de placar; a metodologia e a janela efetivamente coberta serão exibidas junto à tabela. Se o pacote estiver ausente, desatualizado ou incompleto, a classificação observada continua disponível e a progressão sinaliza a limitação.

## Fora de escopo

- Substituir a tabela oficial de classificação ou apresentar a simulação como certeza.
- Gerar projeções em tempo real durante as partidas.
- Alterar a experiência das demais competições.

## Decisões para implementação

- Construir a evolução a partir dos próximos cinco jogos cronológicos de cada equipe; os checkpoints são relativos ao número de jogos futuros de cada equipe, não a rodadas compartilhadas.
- Exibir a classificação observada ao lado do gráfico SVG da progressão; o eixo vertical é invertido para que a melhor colocação apareça no topo.
- Aplicar a probabilidade de vitória como vitórias esperadas fracionárias, preservando empates de projeção com os critérios atuais de campanha/saldo quando aplicável.
- Manter ativos de escudo em uma pasta versionada no app e associá-los por ID estável do clube; documentar a origem dos arquivos.
- Tratar cobertura insuficiente de agenda ou previsão por equipe como progressão parcial e explicitamente rotulada.
