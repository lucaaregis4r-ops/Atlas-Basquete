import { Activity, Award, BarChart3, Shield, Target } from "lucide-react";
import { useMemo } from "react";
import {
  getRecentOpponentThreePointLines,
  getTeamPeriodShootingPattern,
  getTeamThreePointProfiles,
  getThreePointLeaders,
  type PeriodShootingPattern,
  type TeamThreePointProfile,
  type ThreePointLeader,
} from "../lib/efficiency";
import { formatDate, formatNumber } from "../lib/scouting";
import type { SeasonDataset, SeasonShots } from "../types/data";

interface TeamEfficiencyAnalysisProps {
  dataset: SeasonDataset;
  teamId: string;
  compareTeamId?: string;
  shots?: SeasonShots;
}

type ChartMetric = "threeVolume" | "threeAllowed" | "pointsFor" | "pointsAgainst";

function percent(made: number, attempted: number): string {
  return attempted > 0 ? `${formatNumber((made / attempted) * 100, 1)}%` : "—";
}

function perGame(value: number, games: number): string {
  return games > 0 ? formatNumber(value / games, 1) : "—";
}

function profileValue(profile: TeamThreePointProfile, metric: ChartMetric): number | null {
  if (metric === "threeVolume") return profile.offense.games ? profile.offense.threeAttempted / profile.offense.games : null;
  if (metric === "threeAllowed") return profile.defense.games ? profile.defense.threeAttempted / profile.defense.games : null;
  if (metric === "pointsFor") return profile.scoreGames ? profile.pointsFor / profile.scoreGames : null;
  return profile.scoreGames ? profile.pointsAgainst / profile.scoreGames : null;
}

function chartDetail(profile: TeamThreePointProfile, metric: ChartMetric, value: number): string {
  if (metric === "threeVolume") return `${formatNumber(value, 1)} tentativas/j · ${percent(profile.offense.threeMade, profile.offense.threeAttempted)} · ${profile.source === "season_averages" ? `${profile.contributors} atletas` : `n=${profile.offense.games} jogos`}`;
  if (metric === "threeAllowed") return `${formatNumber(value, 1)} tentativas/j · ${percent(profile.defense.threeMade, profile.defense.threeAttempted)} rival · n=${profile.defense.games} jogos`;
  if (metric === "pointsFor") return `${formatNumber(value, 1)} pontos/j · n=${profile.scoreGames} jogos`;
  return `${formatNumber(value, 1)} pontos/j · n=${profile.scoreGames} jogos`;
}

function ProfileChart({
  profiles,
  metric,
  teamId,
  compareTeamId,
  title,
  description,
}: {
  profiles: TeamThreePointProfile[];
  metric: ChartMetric;
  teamId: string;
  compareTeamId?: string;
  title: string;
  description: string;
}) {
  const rows = profiles
    .map((profile) => ({ profile, value: profileValue(profile, metric) }))
    .filter((row): row is { profile: TeamThreePointProfile; value: number } => row.value !== null)
    .sort((a, b) => b.value - a.value || a.profile.team.name.localeCompare(b.profile.team.name, "pt-BR"));
  const max = Math.max(1, ...rows.map((row) => row.value));

  return (
    <section className="team-efficiency-chart" aria-label={title}>
      <div className="team-efficiency-chart__heading">
        <div><h3>{title}</h3><p>{description}</p></div>
        <BarChart3 size={17} aria-hidden="true" />
      </div>
      {rows.length ? (
        <div className="team-efficiency-chart__rows" role="list" aria-label={title}>
          {rows.map(({ profile, value }, index) => {
            const selected = profile.team.id === teamId;
            const compared = Boolean(compareTeamId && profile.team.id === compareTeamId);
            const detail = chartDetail(profile, metric, value);
            return (
              <div className={`team-efficiency-chart__row${selected ? " is-focus" : ""}${compared ? " is-compare" : ""}`} role="listitem" key={profile.team.id}>
                <span className="team-efficiency-chart__rank">{index + 1}</span>
                <span className="team-efficiency-chart__team" title={profile.team.name}>{profile.team.name}</span>
                <div className="team-efficiency-chart__bar" role="img" aria-label={`${profile.team.name}: ${detail}`}>
                  <span style={{ width: `${Math.max(1, (value / max) * 100)}%` }} />
                </div>
                <span className="team-efficiency-chart__value">{detail}</span>
              </div>
            );
          })}
        </div>
      ) : <p className="team-efficiency-empty">Não há amostra de jogo para este indicador nesta temporada.</p>}
    </section>
  );
}

function SummaryMetric({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: "target" | "shield" | "activity" }) {
  const Icon = icon === "target" ? Target : icon === "shield" ? Shield : Activity;
  return <article className="team-efficiency-summary-card"><span><Icon size={14} aria-hidden="true" />{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

function playerBarValue(leader: ThreePointLeader): number {
  return leader.perGame ? leader.made : leader.games ? leader.made / leader.games : leader.made;
}

function ThreePointLeaders({ leaders, teamName }: { leaders: ReturnType<typeof getThreePointLeaders>; teamName: string }) {
  const max = Math.max(1, ...leaders.leaders.map(playerBarValue));
  const source = leaders.source === "event_shots" ? "Relatórios de arremesso" : leaders.source === "game_boxscores" ? "Súmulas por partida" : leaders.source === "season_averages" ? "Médias de temporada" : "Sem dados individuais";
  return (
    <section className="team-efficiency-chart team-efficiency-leaders" aria-labelledby="three-point-leaders-heading">
      <div className="team-efficiency-chart__heading">
        <div><h3 id="three-point-leaders-heading">Quem mais converte de três</h3><p>{teamName} · {source}</p></div>
        <Award size={18} aria-hidden="true" />
      </div>
      {leaders.leaders.length ? (
        <ol className="three-point-leader-list">
          {leaders.leaders.map((leader, index) => {
            const value = playerBarValue(leader);
            const details = leader.perGame
              ? `${formatNumber(leader.made, 1)} convertidas/j · ${formatNumber(leader.attempted, 1)} tentadas/j · ${percent(leader.made, leader.attempted)} · ${leader.games || "—"} jogos informados`
              : `${formatNumber(leader.made, 0)} / ${formatNumber(leader.attempted, 0)} · ${perGame(leader.made, leader.games)}/j · ${percent(leader.made, leader.attempted)} · n=${leader.games} jogos`;
            return (
              <li key={leader.id} className={index === 0 ? "is-leading" : ""}>
                <span className="three-point-leader-rank">{index + 1}</span>
                <div className="three-point-leader-copy">
                  <div className="three-point-leader-title"><strong>{leader.name}</strong>{index === 0 && <span>Líder</span>}</div>
                  <div className="three-point-leader-track" role="img" aria-label={`${leader.name}: ${details}`}><span style={{ width: `${Math.max(1, (value / max) * 100)}%` }} /></div>
                  <small>{details}</small>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="team-efficiency-empty">Sem tentativas individuais de três com nome e aproveitamento disponíveis para esta equipe.</p>}
      {leaders.source === "event_shots" && <p className="team-efficiency-chart__note">O ranking conta somente os jogos com relatório de arremessos e jogador identificado.</p>}
      {leaders.source === "season_averages" && <p className="team-efficiency-chart__note">Médias por jogo publicadas pela competição; não são totais observados por partida.</p>}
    </section>
  );
}

function periodLabel(period: number): string {
  return period <= 4 ? `${period}º quarto` : `${period - 4}ª prorrogação`;
}

function PeriodPattern({
  selected,
  comparison,
  teamName,
  comparisonName,
}: {
  selected: PeriodShootingPattern[];
  comparison: PeriodShootingPattern[];
  teamName: string;
  comparisonName?: string;
}) {
  const periods = [...new Set([...selected, ...comparison].map((row) => row.period))].sort((a, b) => a - b);
  const series = [
    { id: "focus", name: teamName, rows: selected },
    ...(comparisonName ? [{ id: "compare", name: comparisonName, rows: comparison }] : []),
  ];
  const avgPoints = (row: PeriodShootingPattern) => row.officialScoreGames ? row.officialPoints / row.officialScoreGames : row.games ? row.fieldGoalPoints / row.games : 0;
  const max = Math.max(1, ...series.flatMap((item) => item.rows.map(avgPoints)));
  return (
    <section className="team-efficiency-chart team-efficiency-period" aria-labelledby="period-pattern-heading">
      <div className="team-efficiency-chart__heading"><div><h3 id="period-pattern-heading">Ritmo de pontuação por quarto</h3><p>Pontos de arremessos convertidos e frequência de bolas de três na amostra observada.</p></div><Activity size={17} aria-hidden="true" /></div>
      {periods.length ? (
        <>
          <div className="team-efficiency-period__legend">{series.map((item) => <span key={item.id}><i className={`team-efficiency-dot team-efficiency-dot--${item.id}`} />{item.name}</span>)}</div>
          <div className="team-efficiency-period__rows">
            {periods.map((period) => (
              <div className="team-efficiency-period__period" key={period}>
                <strong>{periodLabel(period)}</strong>
                {series.map((item) => {
                  const row = item.rows.find((entry) => entry.period === period);
                  if (!row) return <div className="team-efficiency-period__series" key={item.id}><span>{item.name}</span><small>sem recorte</small></div>;
                  const mean = avgPoints(row);
                  const chanceObserved = row.games ? (row.gamesWithThree / row.games) * 100 : null;
                  const threePct = percent(row.threeMade, row.threeAttempted);
                  const scoreLabel = row.officialScoreGames ? `placar oficial/j · n=${row.officialScoreGames}` : `pontos de quadra/j · n=${row.games}`;
                  return (
                    <div className="team-efficiency-period__series" key={item.id}>
                      <span>{item.name}</span>
                      <div className="team-efficiency-period__bar" role="img" aria-label={`${item.name}, ${periodLabel(period)}: média de ${formatNumber(mean, 1)} ${row.officialScoreGames ? "pontos oficiais" : "pontos de quadra"} por jogo; ${chanceObserved === null ? "sem frequência de bolas de três calculável" : `ao menos uma bola de três convertida em ${formatNumber(chanceObserved, 1)}% dos ${row.games} períodos com tentativas observadas`}`}><i className={`team-efficiency-period__fill team-efficiency-period__fill--${item.id}`} style={{ width: `${Math.max(1, (mean / max) * 100)}%` }} /></div>
                      <small>{formatNumber(mean, 1)} {scoreLabel} · {chanceObserved === null ? "3P sem recorte" : `≥1 bola de 3 em ${formatNumber(chanceObserved, 1)}% dos períodos com tentativa · ${threePct} (${row.threeMade}/${row.threeAttempted})`}</small>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="team-efficiency-chart__note">Quando a fonte traz o placar oficial do quarto, ele é usado. Nos demais casos, a média mostra apenas pontos de arremessos convertidos (2P e 3P); lances livres ficam de fora. A frequência de bolas de três é empírica, não uma previsão.</p>
        </>
      ) : <p className="team-efficiency-empty">A fonte não publicou tentativas divididas por quarto para as equipes selecionadas. O placar final não permite reconstruir essa divisão.</p>}
    </section>
  );
}

export function TeamEfficiencyAnalysis({ dataset, teamId, compareTeamId, shots }: TeamEfficiencyAnalysisProps) {
  const profiles = useMemo(() => getTeamThreePointProfiles(dataset, shots), [dataset, shots]);
  const selected = profiles.find((profile) => profile.team.id === teamId);
  const selectedTeam = dataset.teams.find((team) => team.id === teamId);
  const comparison = profiles.find((profile) => profile.team.id === compareTeamId);
  const comparisonTeam = dataset.teams.find((team) => team.id === compareTeamId);
  const leaders = useMemo(() => getThreePointLeaders(dataset, shots, teamId), [dataset, shots, teamId]);
  const selectedPeriods = useMemo(() => getTeamPeriodShootingPattern(dataset, shots, teamId), [dataset, shots, teamId]);
  const comparisonPeriods = useMemo(() => getTeamPeriodShootingPattern(dataset, shots, compareTeamId ?? ""), [dataset, shots, compareTeamId]);
  const recentOpponents = useMemo(() => getRecentOpponentThreePointLines(dataset, shots, teamId), [dataset, shots, teamId]);
  const hasThreePointGameProfiles = profiles.some((profile) => profile.offense.games > 0);

  return (
    <section className="team-efficiency-analysis" aria-labelledby="team-efficiency-analysis-heading">
      <div className="analytics-section__intro">
        <div><span className="section-eyebrow">Leitura coletiva e individual</span><h2 id="team-efficiency-analysis-heading">Perfil de jogo e perímetro</h2><p>Produção própria, volume cedido aos adversários, líderes de três pontos e ritmo de pontuação por quarto, cada um com sua amostra.</p></div>
      </div>

      {selected && selectedTeam ? (
        <div className="team-efficiency-summary">
          <SummaryMetric label="Pontos feitos" value={perGame(selected.pointsFor, selected.scoreGames)} detail={`por jogo · ${selected.scoreGames} placares`} icon="activity" />
          <SummaryMetric label="Pontos sofridos" value={perGame(selected.pointsAgainst, selected.scoreGames)} detail={`por jogo · ${selected.scoreGames} placares`} icon="shield" />
          <SummaryMetric label="3PA da equipe" value={perGame(selected.offense.threeAttempted, selected.offense.games)} detail={`${percent(selected.offense.threeMade, selected.offense.threeAttempted)} · ${selected.source === "season_averages" ? `médias de ${selected.contributors} atletas` : selected.offense.games ? `n=${selected.offense.games} jogos` : "sem amostra"}`} icon="target" />
          <SummaryMetric label="3PA cedidas" value={perGame(selected.defense.threeAttempted, selected.defense.games)} detail={`${percent(selected.defense.threeMade, selected.defense.threeAttempted)} rival · n=${selected.defense.games} jogos pareados`} icon="shield" />
          {comparison && <SummaryMetric label={`3PA cedidas · ${comparison.team.name}`} value={perGame(comparison.defense.threeAttempted, comparison.defense.games)} detail={`${percent(comparison.defense.threeMade, comparison.defense.threeAttempted)} rival · n=${comparison.defense.games}`} icon="shield" />}
        </div>
      ) : (
        <div className="inline-empty"><Target size={19} aria-hidden="true" /><p>Selecione uma equipe em foco para abrir os indicadores individuais, defensivos e por quarto.</p></div>
      )}

      <div className="team-efficiency-chart-grid">
        <ProfileChart profiles={profiles} metric="threeVolume" teamId={teamId} compareTeamId={compareTeamId} title="Quem mais arremessa de três" description="Tentativas de três por jogo coberto; o aproveitamento acompanha cada equipe." />
        <ProfileChart profiles={profiles} metric="threeAllowed" teamId={teamId} compareTeamId={compareTeamId} title="Volume de três cedido aos rivais" description="Tentativas e conversão das equipes adversárias nos mesmos jogos com estatística pareada." />
        <ProfileChart profiles={profiles} metric="pointsFor" teamId={teamId} compareTeamId={compareTeamId} title="Pontuação produzida" description="Média de pontos no placar final; inclui arremessos e lances livres." />
        <ProfileChart profiles={profiles} metric="pointsAgainst" teamId={teamId} compareTeamId={compareTeamId} title="Pontuação sofrida" description="Média de pontos dos adversários no placar final." />
      </div>

      {selectedTeam && (
        <div className="team-efficiency-detail-grid">
          <ThreePointLeaders leaders={leaders} teamName={selectedTeam.name} />
          <PeriodPattern selected={selectedPeriods} comparison={comparisonPeriods} teamName={selectedTeam.name} comparisonName={comparisonTeam?.name} />
        </div>
      )}

      {selectedTeam && (
        <section className="team-efficiency-chart team-efficiency-opponents" aria-labelledby="recent-opponent-threes-heading">
          <div className="team-efficiency-chart__heading"><div><h3 id="recent-opponent-threes-heading">O que os rivais arremessaram</h3><p>Últimos jogos cobertos da equipe em foco; volume e aproveitamento de três do adversário.</p></div><Shield size={17} aria-hidden="true" /></div>
          {recentOpponents.length ? (
            <div className="table-scroll analytics-table-scroll" role="region" aria-label={`Arremessos de três dos adversários de ${selectedTeam.name}`} tabIndex={0}>
              <table className="scouting-table analytics-table opponent-three-table">
                <thead><tr><th scope="col">Data</th><th scope="col">Adversário</th><th scope="col">Placar</th><th scope="col">3P convertidas / tentadas</th><th scope="col">3P%</th><th scope="col">Amostra</th></tr></thead>
                <tbody>{recentOpponents.map(({ game, made, attempted }) => {
                  const home = game.home_team_id === teamId;
                  return <tr key={game.id}><td>{formatDate(game.date, { day: "2-digit", month: "short" })}</td><td>{home ? game.away_team : game.home_team}</td><td className="projection-score">{home ? `${game.away_score}–${game.home_score}` : `${game.home_score}–${game.away_score}`}</td><td>{formatNumber(made, 0)} / {formatNumber(attempted, 0)}</td><td>{percent(made, attempted)}</td><td>{game.boxscore?.source === "cbi_individual_boxscore" ? "súmula" : game.boxscore ? "relatório" : "arremessos"}</td></tr>;
                })}</tbody>
              </table>
            </div>
          ) : <p className="team-efficiency-empty">Não há jogos com linha de arremessos do adversário para esta equipe.</p>}
        </section>
      )}

      <p className="analytics-method-note team-efficiency-method-note"><strong>Cobertura e leitura:</strong> as linhas de arremesso usam relatórios de jogo ou súmulas com tentativas registradas. Quando só existem médias individuais de temporada, o perfil ofensivo é uma soma ponderada das médias publicadas e aparece marcado como tal; não é uma amostra de partidas. Defesa só é calculada em jogos em que há linha do adversário. O placar por jogo vem de todos os resultados finais. Nenhuma tentativa ausente é tratada como zero. {hasThreePointGameProfiles ? "As análises de três por quarto usam as tentativas observadas no período." : "Esta temporada não tem tentativas de três por partida publicadas; a comparação por adversário depende de súmulas com linhas por jogo."}</p>
    </section>
  );
}
