# Previsões NBB com Chronos-2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar próximos jogos e previsões exploratórias Chronos-2 para a NBB no Atlas, junto de fragilidades observadas e atletas em evidência.

**Architecture:** O coletor oficial preserva resultados e inclui jogos futuros. O pipeline Python exporta séries reais para o Chronos-2 e grava um JSON estático atômico, e o React combina esse JSON com projeções de referência e estatísticas cobertas. O workflow existente roda a inferência uma vez por dia e mantém o site estático.

**Tech Stack:** Python 3.11, BeautifulSoup, Chronos-2/torch opcional, JSON estático, React, TypeScript, Vite, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-02-nbb-chronos-forecasts-design.md`

## Global Constraints

- Usar apenas placares finais observados como histórico Chronos; não chamar `seed_timeseries_from_fallback()`.
- Exigir pelo menos 4 jogos finais por equipe para rodar Chronos-2.
- Limitar partidas projetadas aos próximos 14 dias da geração.
- Combinar quantis de pontos feitos da equipe com quantis de pontos sofridos pelo adversário; distribuir metade da vantagem média observada de quadra para cada lado.
- Mostrar P10/P50/P90, jogos usados, modelo, horário de geração e atualização da fonte.
- Não apresentar probabilidades como calibradas; marcar divergências em relação à referência simples.
- Calcular eFG permitido somente em partidas com tentativas e cestas válidas disponíveis; sempre mostrar cobertura.
- Mostrar médias de atletas e jogos disputados como observação, sem previsão individual Chronos.
- Manter a aplicação estática compatível com GitHub Pages e as demais competições com estado indisponível quando não houver agenda e amostra.
- Executar a inferência diariamente pelo workflow; se falhar, preservar o último JSON válido e exibir a data dele.
- Não adicionar nem executar testes automatizados nesta execução.

## Review Focus

- **Jogos agendados sem placar, placar 0–0 e transição de agendado para final:** o pipeline não pode contar fixtures como resultados nem substituir pontuação ausente por zero. Task 1 define o status e a normalização no snapshot/export.
- **Datas e horários ausentes ou inválidos:** partidas continuam visíveis se tiverem ID, temporada e equipes; o frontend deve apresentar data/local como indisponível e não inventar horário. Task 1 conserva campos opcionais.
- **Equipes com menos de quatro resultados ou sem boxscore de arremessos:** Chronos e eFG ficam indisponíveis independentemente, sem estimativa sintética. Tasks 2 e 4 refletem cada cobertura.
- **Falha ou JSON Chronos antigo:** o deploy não deve falhar nem rotular previsões antigas como novas. Tasks 3 e 4 mantêm o último pacote atômico e mostram sua geração.
- **Divergência Chronos versus média simples:** não esconder o conflito nem transformar o escore em chance calibrada. Task 4 rotula divergência e limita a linguagem a favorito/estimativa exploratória.

---

### Task 1: Coletar e exportar calendário oficial da LNB

**Files:**
- Modify: `cbb/extractors/lnb_observed.py`
- Modify: `cbb/export/site_data.py`
- Modify: `web/src/types/data.ts`

**Interfaces:**
- `parse_schedule(html, competition)` retorna jogos finais e agendados com `id`, `competition`, `season`, `date`, `teams`, `score`, `url`, `report_available` e `status`; campos horários/local são opcionais.
- `GameRecord` representa `date`, `scheduled_time` e `venue` como valores indisponíveis quando a tabela não os fornece, e pontuações de jogos agendados como `null`.

- [ ] Atualizar `parse_schedule` para reconhecer uma linha válida mesmo sem link/placar final, preservar equipes, temporada, data, URL oficial e campos opcionais de hora/local; atribuir `scheduled` quando não há placar numérico final e `final` quando há placar válido.
- [ ] Atualizar `refresh_snapshot` para buscar relatórios somente para jogos finais com relatório disponível, mesclar fixtures por ID e permitir que um fixture existente vire final sem apagar métricas previamente validadas.
- [ ] Atualizar `_add_nbb` para exportar `status`, `scheduled_time` e `venue` sem preencher score ausente; fixtures não incrementam cobertura de placares concluídos.
- [ ] Atualizar o tipo `GameRecord` para os campos opcionais de agenda, conservando compatibilidade com snapshots antigos.
- [ ] Fazer uma inspeção estática das condições de status/score nos caminhos de coleta e exportação e revisar `git diff`; não executar testes.

### Task 2: Gerar previsões NBB com Chronos-2

**Files:**
- Create: `cbb/analysis/nbb_game_forecasts.py`
- Modify: `cbb/analysis/chronos_forecaster.py` se for necessário expor a saída quantílica reutilizável por equipe.
- Modify: `cbb/cli.py`
- Create/update: `docs/data/forecasts/nbb.json`

**Interfaces:**
- `build_nbb_forecasts(snapshot: dict, pipeline: ChronosForecaster | None = None, generated_at: str | None = None) -> dict` produz `schema_version`, `competition_id`, `season_id`, `model_id`, `generated_at`, `source_updated_at` e `games`.
- Cada item de `games` inclui `game_id`, `date`, `home_team_id`, `away_team_id`, quantis `p10/p50/p90` para mandante e visitante, `home_advantage_points` e contagem histórica usada por equipe.
- CLI: `python -m cbb forecast-nbb` lê `docs/exports/nbb_observed.json`, filtra resultados finais reais, e grava o pacote atômico em `docs/data/forecasts/nbb.json`.

- [ ] Construir séries cronológicas por equipe com pontos feitos e sofridos nos jogos finais NBB em ordem por data; excluir fixtures, temporadas não selecionadas e linhas sem placar válido.
- [ ] Rodar Chronos-2 para até o número de futuros jogos da equipe dentro da janela de 14 dias; exigir 4 jogos por série e nunca semear fallback.
- [ ] Associar cada previsão de passo ao fixture correspondente da equipe; formar os quantis de cada lado pela média entre ataque próprio e pontos permitidos do oponente e distribuir o mando observado igualmente entre os lados.
- [ ] Criar o pacote JSON com metadados da fonte e da inferência. Gravar via arquivo temporário e rename apenas depois de uma execução válida, mantendo um arquivo anterior intacto se ocorrer erro.
- [ ] Adicionar o comando `forecast-nbb` com falha explícita e mensagem concisa quando dependências Chronos estiverem ausentes; evitar qualquer chamada à API legada ou ao fallback sintético.
- [ ] Inspecionar o pacote schema/campos e a origem dos dados via leitura de código; não executar inferência nem testes localmente.

### Task 3: Agendar inferência diária sem interromper a publicação

**Files:**
- Modify: `.github/workflows/daily_sync.yml`
- Modify: `pyproject.toml`
- Modify: `README.md`

**Interfaces:**
- Extra opcional `forecast` instala Chronos-2 e PyTorch CPU no runner.
- O workflow continua sincronizando e publicando quatro vezes ao dia; a inferência do Chronos executa uma vez ao dia, com cache do modelo Hugging Face.

- [ ] Separar os horários do cron existente em entradas identificáveis para que a etapa Chronos execute somente no disparo diário selecionado e em `workflow_dispatch`.
- [ ] Instalar o extra opcional de forecast apenas na execução diária e cachear os arquivos de `amazon/chronos-2` entre execuções.
- [ ] Executar `python -m cbb forecast-nbb` antes do build; se falhar, manter a publicação funcional com o último arquivo forecast válido e preservar o código de saída da sincronização principal.
- [ ] Incluir `docs/data/forecasts/nbb.json` no conjunto publicado/commitado e acrescentar gatilhos do arquivo de workflow, módulo de forecast e configuração de dependências.
- [ ] Atualizar README sobre calendário futuro e atualização diária Chronos; revisar configurações e staged-paths sem executar workflow remoto.

### Task 4: Exibir jogos, cenários, fragilidades e atletas

**Files:**
- Modify: `web/src/types/data.ts`
- Modify: `web/src/lib/data.ts`
- Modify: `web/src/lib/analytics.ts`
- Modify: `web/src/App.tsx`
- Modify: `web/src/views/PredictionsView.tsx`
- Modify: `web/src/styles.css`
- Modify: `PRODUCT.md`

**Interfaces:**
- `NbbForecastDataset` valida o JSON estático e expõe metadados e previsões por `game_id`.
- `getDefensiveVulnerabilities(dataset)` retorna equipe, pontos sofridos por jogo, eFG permitido e cobertura usada, ou omite métricas sem amostra válida.
- `getAthletesToWatch(dataset)` ranqueia jogadores NBB por pontos por jogo com jogos disputados e volume oficial de arremessos disponível.

- [ ] Carregar o JSON de previsões apenas quando a competição NBB estiver selecionada; representar separadamente ausência, erro de carregamento e pacote antigo.
- [ ] Filtrar fixtures pela janela móvel de 14 dias, mantendo a referência observada já disponível e restringindo projeções Chronos ao `game_id` correspondente.
- [ ] Exibir tabela com jogo, hora/local quando publicados, placar P10/P50/P90 do Chronos, referência simples, amostra por equipe e aviso quando os métodos divergirem; não rotular chance como calibrada.
- [ ] Exibir fragilidades defensivas a partir de pontos sofridos e eFG permitido com contagem de jogos que cobrem eFG; exibir atletas em evidência a partir de médias oficiais e jogos disputados.
- [ ] Para outras competições, manter projeção simples quando houver agenda e ao menos 3 resultados por equipe; caso contrário informar que calendário ou amostra não está disponível.
- [ ] Atualizar metodologia e posicionamento do produto para distinguir a análise exploratória das previsões e explicitar ausência de escalações/lesões; inspecionar visualmente por leitura de componentes/CSS, sem executar build ou testes.
