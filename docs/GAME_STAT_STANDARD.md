# Padrão de estatísticas por partida

Toda partida segue o mesmo contrato, qualquer que seja a fonte. A fonte informa quais valores observou; a interface aplica os mesmos nomes, unidades e regras de exibição.

## Escopo e campos

- **Escopo:** cada registro descreve uma única partida. Médias de temporada ficam em `AthleteRecord` e não são misturadas às linhas de jogo.
- **Equipe e atleta:** pontos, arremessos de 2 e 3 pontos e lances livres usam os mesmos campos (`points`, `two_*`, `three_*`, `free_throws_*`).
- **Período:** `period_scores` contém somente pontos oficiais por quarto/prorrogação. `period_shooting` contém arremessos convertidos e tentados por período; não equivale ao placar do período quando faltam lances livres.
- **Ausência:** `null` significa que a fonte não informou o valor. Zero é reservado para zero observado.
- **Qualidade:** cada equipe informa `complete`, `partial`, `inconsistent` ou `unavailable` para as estatísticas de arremesso. Campo inconsistente não gera taxa agregada.
- **Cobertura da partida:** equipe, atletas, placar por quarto e mapa de arremessos são classificados separadamente. Uma súmula individual completa pode coexistir com dados táticos indisponíveis.

## Fonte e limites atuais

- Go Champs/CBI fornece linhas individuais de pontuação e arremessos. Rebotes, assistências e turnovers desta captura são placeholders sem confiabilidade; minutos não estão disponíveis.
- LNB/NBB fornece totais de arremessos de quadra e mapas de tentativas por período em parte dos relatórios. Lances livres e placares oficiais por quarto não estão presentes no snapshot exportado.
- Logo, estatísticas de equipe e atleta aparecem no mesmo painel, mas campos ausentes permanecem como traço. Arremessos por quarto são rotulados como pontos de quadra, nunca como pontuação total do quarto.
- Probabilidade de pontuação por quarto só será apresentada quando existirem placares oficiais históricos por quarto com amostra suficiente e validação fora da amostra.
