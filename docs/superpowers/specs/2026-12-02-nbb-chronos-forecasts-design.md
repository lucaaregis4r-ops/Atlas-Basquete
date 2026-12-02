# Previsões da NBB com Chronos-2

**Status:** aprovado pelo usuário em 2026-12-02
**Data:** 2026-12-02

## Intenção

Evoluir a área **Previsões** existente do Atlas do Basquete para apoiar a preparação de jogos em andamento, com prioridade para a NBB. A área deve reunir próximos jogos oficiais, cenários de pontuação, fragilidades observadas e atletas em evidência, mantendo fonte, amostra, atualização e incerteza visíveis.

## Estado atual e evidências

- O app é React/TypeScript estático no GitHub Pages, alimentado por snapshots LNB/CBI e atualizado pelo workflow diário já existente.
- A área `Previsões` já mostra expectativa Pythagoreana e uma projeção simples, mas a coleta da LNB guarda apenas jogos finalizados; por isso a interface não recebe o calendário futuro.
- O snapshot local da NBB foi atualizado em 2 de dezembro de 2026 às 06:07 UTC: há 84 resultados da temporada 2026/27, 75 jogos com arremessos detalhados, 78 com totais de arremessos por equipe e médias oficiais por atleta.
- O módulo Chronos-2 existente pode gerar séries, mas também contém uma rotina que semeia dados sintéticos de demonstração. Ela não alimentará previsões públicas.
- `docs/exports/forecasts.json` está defasado: seus horizontes vão de 6 a 18 de novembro e ele não é consumido pela aba atual.
- Um cálculo temporal de 96 previsões de pontos com resultados reais da temporada atual teve erro absoluto médio de 10,20 pontos para Chronos-2, 8,46 para a média anterior e 8,85 para a média dos últimos cinco jogos. O modelo deve aparecer como experimental e ser comparado com a referência simples.
- A fonte não traz logs individuais completos por partida. Médias de atletas permitem destacar candidatos com a amostra ao lado, mas ainda não sustentam previsões Chronos individuais.

## Objetivos

- Coletar próximos jogos oficiais da LNB com data, horário, mandante, visitante, local e link de origem, preservando placares finalizados e identificando partidas agendadas.
- Gerar previsões de pontos de equipe com Chronos-2 usando somente séries observadas de jogos reais. Mostrar mediana, faixa P10–P90, número de jogos usados, modelo, horário de geração e atualização da fonte.
- Conservar uma referência baseada em médias observadas de ataque, defesa e mando de quadra. Sinalizar quando Chronos e a referência apontarem direções diferentes; probabilidades de vitória não serão descritas como calibradas sem evidência de calibração.
- Mostrar fragilidades defensivas mensuráveis, como pontos sofridos e eFG% permitido, com período e jogos cobertos. Não inferir problemas táticos que os dados não medem.
- Destacar atletas por médias oficiais de pontos e volume de arremessos, acompanhados de jogos disputados. Identificar esses nomes como atletas em evidência, sem alegar que sejam previsões individuais do Chronos.
- Atualizar os dados publicados automaticamente sem exigir que o computador do usuário esteja ligado.
- Priorizar NBB. Outras competições só recebem projeções quando a fonte publicar calendário e houver amostra suficiente; caso contrário, a interface explica a indisponibilidade.

## Fora de escopo

- Prever lesões, escalações, minutos, utilização ou desfalques sem fonte pública estruturada.
- Publicar médias sintéticas, semente de demonstração, palpites sem amostra ou faixas estreitas sem validação.
- Prometer resultado, recomendação de aposta ou probabilidade calibrada com o conjunto atual.
- Prever pontos individuais com Chronos antes de existir histórico individual jogo a jogo confiável.

## Abordagens consideradas

1. **Manter a aba Previsões e publicar um pacote estático diário pelo GitHub Actions (selecionada).** A coleta oficial e o frontend continuam no formato atual; o Chronos-2 roda uma vez ao dia, exporta dados compactos por competição/temporada e a aba os carrega junto do calendário. Vantagens: o site segue estático, a atualização não depende do computador local e o modelo não roda nas quatro sincronizações diárias existentes. Custo: instalação/cache do modelo no runner e um estado explícito de erro ou previsão antiga.
2. **Usar um cron local como no Atlas do vôlei.** Reaproveita o modelo instalado na máquina e pode publicar o JSON no repositório. Custo: a máquina precisa estar ligada, manter credenciais de push e executar a rotina; o site pode ficar com previsões antigas se o cron falhar.

**Escolha registrada:** abordagem 1, adotada como padrão após 30 segundos sem escolha entre as opções. Ela se encaixa no workflow e na hospedagem atuais e não acrescenta dependência de uma máquina pessoal.

## Regras do prognóstico

- Considerar apenas partidas oficiais marcadas para os próximos 14 dias a partir da geração. Isso limita a profundidade de previsões recursivas e mantém a seção voltada à rodada próxima.
- Para cada partida, combinar a mediana Chronos de pontos feitos pela equipe com a mediana de pontos sofridos do adversário, usando a média dos dois valores como placar-base daquela equipe. Aplicar a mesma combinação para o adversário.
- Estimar a vantagem de quadra pela diferença média observada entre pontos dos mandantes e visitantes na temporada; distribuir metade desse ajuste para cada lado, sem alterar o total combinado.
- Calcular a referência simples com médias reais de ataque e defesa. Se ela e Chronos discordarem sobre o favorito, destacar a divergência e tratar o jogo como especialmente incerto.
- **Janela e fórmula adotadas como padrão**, após oportunidade de ajuste sem resposta: próximos 14 dias e combinação transparente entre pontos feitos, pontos sofridos do adversário e mando médio observado.

## Como deve funcionar

1. O coletor LNB preserva os resultados já observados e inclui partidas agendadas do calendário oficial, com estado e horários explícitos. A normalização não trata um placar ausente como zero.
2. O exportador constrói séries cronológicas por equipe apenas com resultados verificados. A previsão pública usa como alvos pontos marcados e sofridos; métricas sem histórico confiável ficam indisponíveis.
3. O Chronos-2 roda uma vez ao dia no fluxo de publicação, separado das sincronizações leves que rodam quatro vezes ao dia. Um arquivo estático inclui previsões por jogo nos próximos 14 dias, quantis, amostra, modelo, geração e data da fonte. Se a execução falhar, a última previsão válida permanece, com sua data visível.
4. A aba Previsões lista os próximos jogos e separa a saída do Chronos da referência observada. Um confronto com divergência forte fica marcado como incerto; a interface não converte o valor do modelo em chance “confiável” sem calibração.
5. A análise de fragilidade usa pontos e eficiência de arremesso permitidos apenas nos jogos com cobertura correspondente. A lista de atletas em evidência usa médias oficiais, volume e jogos disputados; não recebe projeção individual nesta primeira versão.
6. A interface mantém os controles de competição, temporada e equipe existentes, explica a cobertura e liga cada partida à fonte oficial.

## Restrições e decisões do implementador

- Manter o deploy compatível com GitHub Pages; sem servidor persistente ou nova API pública.
- Respeitar os contratos de dados existentes e exibir a data da última atualização tanto da fonte quanto da previsão.
- Aplicar a regra mínima de quatro jogos por equipe para rodar Chronos; amostra menor resulta em estado indisponível.
- Fazer novas verificações temporais contra média de temporada e últimos cinco jogos antes de promover qualquer probabilidade como confiável.
- Escrever em português brasileiro e manter o visual e a navegação atuais do Atlas.
