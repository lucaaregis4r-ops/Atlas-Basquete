# Atlas do Basquete — produto de scouting

**Status:** aprovado pelo usuário em 2026-11-30
**Público principal:** técnicos e scouts
**Plataforma:** aplicação web estática no GitHub Pages

## Intenção

Transformar o Atlas em uma ferramenta confiável para estudar uma equipe adversária e preparar a leitura de um jogo. A primeira resposta deve vir de resultados e registros observados, com cobertura e fontes à vista. O produto não deve apresentar projeções ou estatísticas inventadas como fatos.

## O que existe hoje

O repositório contém dois produtos incompatíveis. O endereço publicado apresenta uma tela antiga com previsões Chronos, rankings e indicadores de demonstração; nela, por exemplo, várias equipes compartilham os mesmos valores de TOV%, ORB% e FTR. O gerador confirma que parte desse conteúdo vem de `fallback_data.py` e marca seu payload como `demonstration`.

Em paralelo, o código atual já monta uma interface diferente a partir dos relatórios observados da LNB e das súmulas do CBI. Essa interface é mais cuidadosa sobre lacunas, mas está concentrada em um HTML de 21 MB, começa com muitos filtros e abas e ainda não conduz um scout a um retrato comparável do adversário. As exportações de demonstração também continuam publicadas em `docs/exports` e são servidas pelos endpoints FastAPI.

## Metas

- Dar ao scout um fluxo curto: escolher competição e temporada, escolher a equipe estudada e opcionalmente compará-la com outra equipe.
- Abrir com um resumo legível da amostra, da forma recente e da produção observada, com acesso rápido a arremessos, atletas e jogos.
- Distinguir claramente placares oficiais, relatórios consultados, arremessos mapeados e súmulas individuais conferidas.
- Mostrar valores desconhecidos como indisponíveis; nunca completar lacunas com zero, médias genéricas ou dados ilustrativos.
- Tornar cada jogo rastreável à sua fonte oficial e explicar o tamanho da amostra junto aos indicadores.
- Funcionar em celular e desktop, com navegação por teclado e hierarquia visual clara.
- Manter as áreas principais em uma navegação horizontal compacta e persistente, com destaque claro para a seção selecionada.
- Carregar apenas os dados da competição e temporada escolhidas, preservando o acesso ao histórico sem baixar toda a base na abertura.
- Manter a aplicação gratuita e compatível com GitHub Pages.

## Fora de escopo

- Prever vencedores, resultados futuros, escalações ou utilização de atletas.
- Afirmar métricas de posse, ORtg/DRtg, rebotes, perdas, tentativas completas ou defesa quando as fontes atuais não fornecem os dados necessários.
- Criar contas, autenticação, recursos pagos ou dependência de um servidor sempre ligado.
- Inventar coordenadas de arremesso para competições que não publicam coordenadas.
- Fazer scouting qualitativo em vídeo; o produto trabalha com as fontes tabulares que já coleta.

## Abordagens consideradas

1. **Reconstruir a aplicação como SPA estática (selecionada).** React, TypeScript e Vite para a interface; os coletores e validadores Python continuam como pipeline de dados; um manifesto e arquivos JSON particionados alimentam o navegador sob demanda. O build é publicado pelo GitHub Actions no GitHub Pages. Exige uma migração de frontend e a configuração do Pages para deploy por Actions, mas resolve manutenção, tamanho inicial e publicação sem adicionar backend ou custo recorrente.
2. **Manter HTML e JavaScript sem framework e reformar o painel.** Menor migração e preserva a página autocontida; porém mantém lógica e estrutura difíceis de evoluir e deixa a carga inicial grande. Não atende bem ao pedido de reconstrução.
3. **Criar uma aplicação com API e banco servidos continuamente.** Permite consultas mais flexíveis, mas exige um novo host, disponibilidade operacional e manutenção de backend. O produto atual pode funcionar como site estático e não precisa desse custo.

A escolha registrada é a primeira abordagem. A implantação permanece estática; Python continua responsável por coleta, validação e exportação dos registros observados.

## Fluxo e experiência

1. **Entrada:** a pessoa escolhe competição e temporada. A opção inicial é a temporada mais recente com partidas finalizadas disponíveis; o produto informa quando ainda não há jogos.
2. **Equipe em foco:** escolhe a equipe para estudar e, se quiser, uma segunda equipe para comparação. A interface chama essa ação de estudo/comparação, não de previsão de um próximo jogo, pois as fontes não fornecem uma agenda completa futura.
3. **Resumo:** vê campanha, jogos e placares observados, médias de pontos marcados/sofridos, forma recente e cobertura disponível. Cada cartão distingue placar de equipe de estatística individual.
4. **Arremessos:** quando existem registros LNB válidos, explora mapa e escolha por tipo/período. Quando há somente súmula CBI, vê cestas convertidas conferidas e a limitação de tentativas; sem dados suficientes, a interface explica a ausência.
5. **Atletas:** consulta contribuições por jogo e totais observados, com busca e amostra. Percentuais aparecem apenas se tentativas válidas forem conhecidas.
6. **Jogos e fontes:** navega pelos jogos, vê quais relatórios ou súmulas foram conferidos em cada partida e segue para a fonte oficial. Os snapshots atuais não fornecem logs individuais por jogo; a tela de atletas deve usar os totais de temporada publicados ou os totais das súmulas observadas, sem fingir detalhamento jogo a jogo.

A navegação principal será uma faixa horizontal de áreas, inspirada no padrão de navegação do [Simulador do Brasileirão](https://vcanedo88.github.io/simulador-brasileirao/simulador.html): itens curtos no topo, área ativa marcada por sublinhado e troca direta entre painéis. No Atlas, as áreas serão **Resumo**, **Equipes**, **Arremessos**, **Atletas** e **Jogos**. A equipe, competição e temporada selecionadas permanecem no contexto ao trocar de área; metodologia fica acessível como ajuda contextual.

Em telas largas, o resumo poderá organizar análise e indicadores lado a lado quando a comparação ficar mais clara. Em telas estreitas, os painéis viram uma coluna e a navegação horizontal pode rolar dentro do próprio menu, sem criar rolagem horizontal na página. O menu deve manter o item ativo visível e permitir navegação por teclado.

O padrão de navegação é a única referência visual externa. A aplicação terá identidade própria: base grafite/azul-escura, coral e turquesa como acentos, tipografia e elementos de basquete do Atlas. Não serão reutilizados cores, logotipo, texto, marca ou componentes visuais do simulador.

## Arquitetura proposta

- `web/`: aplicação React + TypeScript + Vite, responsiva, acessível e em português brasileiro.
- `cbb/extractors/`: coletores LNB/CBI existentes; a coleta incremental e as validações de súmula permanecem no Python.
- `cbb/export/`: passa a gerar dados de site e manifesto a partir dos snapshots observados, sem incorporar `fallback_data.py` no produto.
- Dados de produção: manifesto leve com temporadas, competições, equipes, datas de atualização e cobertura; arquivos de partidas separados por competição e temporada. Detalhes grandes são carregados apenas ao abrir a área correspondente.
- A primeira tela carrega manifesto e uma temporada por vez. O histórico continua acessível por arquivo, sem um único JSON de 15 MB na abertura.
- GitHub Actions executa a sincronização, instala dependências do frontend, gera o build estático e publica o artefato no GitHub Pages. O deploy pelo Pages Actions exige que a origem de publicação do repositório esteja configurada como **GitHub Actions**.
- FastAPI não participa da experiência pública. Endpoints atuais que servem o payload demonstrativo devem ser removidos ou substituídos por respostas derivadas exclusivamente dos snapshots observados, conforme o uso local encontrado durante a implementação.

## Dados e confiança

- Resultados finais vêm da descoberta oficial LNB ou Go Champs/CBB já implementada.
- Dados individuais só entram quando passam pelas regras atuais de conferência; cobertura parcial fica explícita por equipe e recorte.
- Todo indicador mostra unidade, período, jogos/tentativas conhecidos e origem quando aplicável.
- Não há valor de reserva para dados ausentes. Não há marcador “previsão”, “líder” ou “média da liga” calculado a partir da base demonstrativa.
- Os módulos `fallback_data.py`, os JSONs avançados derivados dele, jogos de exemplo e modelos de Markov não alimentam páginas, endpoints ou comparações de produção. Se algum material didático permanecer no código, fica separado do produto e identificado como hipotético.
- Os dados podem continuar oferecendo temporadas históricas já coletadas; cada exportação leva data de atualização e metadados de cobertura para que conteúdo antigo não pareça atual.

## Restrições e chamadas do projeto

- A interface e os dados são públicos e estáticos, adequados à hospedagem atual.
- O conjunto observado inclui milhares de partidas históricas da LNB, milhares de partidas CBI e cobertura desigual de relatórios e súmulas. O design não pode exigir dados completos de cada jogo.
- O recorte de arremessos com coordenadas existe para jogos LNB cobertos; CBI não fornece coordenadas na base atual.
- Os coletores fazem chamadas externas e têm falhas recuperáveis; a publicação deve preservar o último snapshot válido quando a sincronização falhar.
- O repositório não registra uma conta bancária, domínio customizado ou outro host para a aplicação. A proposta mantém GitHub Pages e não cria uma conta externa.
- A mudança da origem de Pages para GitHub Actions é uma configuração no GitHub fora dos arquivos do repositório. A proposta inclui preparar o workflow; a alteração da configuração do repositório será tratada separadamente na etapa de publicação.

## Critérios de conclusão do produto

- O site público tem uma única identidade e corresponde ao build gerado pelo código versionado.
- A abertura não mostra dados de demonstração, previsões ou quatro fatores fabricados.
- Um scout consegue selecionar um recorte e encontrar resumo, cobertura, arremessos, atletas, jogos e fontes sem perder a equipe selecionada.
- Em telas estreitas não há rolagem horizontal da página; tabelas extensas podem rolar dentro do próprio painel.
- Ao mudar competição/temporada, os dados exibidos e a cobertura mudam juntos; amostras insuficientes são explicadas.
- A versão estática carrega dados por recorte e não exige serviço/API persistente.
- README e instruções de operação descrevem arquitetura, limites de dados, desenvolvimento local e publicação sem prometer métricas que a base não mede.

## Pontos para o construtor

- Inspecionar os formatos reais de NBB e CBI antes de fixar o schema público dos arquivos particionados.
- Evitar duplicar o histórico em HTML ou em várias exportações; separar manifesto, resumos de partidas e detalhes quando isso reduzir a carga inicial.
- Preservar a informação existente que é realmente observada e sua fonte ao migrar; não reconstituir dados de demo por conveniência.
- Revisar documentação e contratos internos que ainda assumem que dados demonstrativos são a saída de produção.
- Confirmar a localização final dos exports estáticos e do build sem presumir que o GitHub Pages publica atualmente da origem esperada.
