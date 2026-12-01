import { ArrowUpDown, Search, UserRound } from "lucide-react";
import { useMemo, useState } from "react";
import type { AthleteRecord, MetricId, SeasonDataset } from "../types/data";
import { formatNumber, getSourceType } from "../lib/scouting";
import { getAthleteShootingRates, type AthleteRateKey } from "../lib/analytics";

interface AthletesViewProps {
  dataset: SeasonDataset;
  teamId: string;
}

interface AthleteColumn {
  label: string;
  sortKey: MetricId | AthleteRateKey | "games";
  value: (athlete: AthleteRecord) => string;
}

function metricValue(athlete: AthleteRecord, key: MetricId): number | undefined {
  return athlete.stats[key];
}

function statPair(athlete: AthleteRecord, made: MetricId, attempted: MetricId, digits = 0): string {
  const madeValue = metricValue(athlete, made);
  const attemptValue = metricValue(athlete, attempted);
  if (madeValue === undefined && attemptValue === undefined) return "—";
  return `${formatNumber(madeValue, digits)} / ${formatNumber(attemptValue, digits)}`;
}

function soloStat(athlete: AthleteRecord, key: MetricId, digits = 0): string {
  return formatNumber(metricValue(athlete, key), digits);
}

function rateStat(athlete: AthleteRecord, key: AthleteRateKey): string {
  const value = getAthleteShootingRates(athlete)[key];
  return value === undefined ? "—" : `${formatNumber(value * 100, 1)}%`;
}

function soloRateStat(athlete: AthleteRecord, key: AthleteRateKey): string {
  return formatNumber(getAthleteShootingRates(athlete)[key], 1);
}

function sortValue(athlete: AthleteRecord, key: MetricId | AthleteRateKey | "games"): number | undefined {
  if (key === "games") return athlete.games ?? undefined;
  if (["fg_pct", "efg_pct", "ts_pct", "three_pct", "free_throw_pct", "three_attempt_rate", "free_throw_rate", "points_per_36"].includes(key)) {
    return getAthleteShootingRates(athlete)[key as AthleteRateKey];
  }
  return metricValue(athlete, key as MetricId);
}

export function AthletesView({ dataset, teamId }: AthletesViewProps) {
  const [search, setSearch] = useState("");
  const source = getSourceType(dataset.competition_id);
  const columns: AthleteColumn[] = source === "lnb" ? [
    { label: "PTS / jogo", sortKey: "points_per_game", value: (athlete) => soloStat(athlete, "points_per_game", 1) },
    { label: "MIN / jogo", sortKey: "minutes_per_game", value: (athlete) => soloStat(athlete, "minutes_per_game", 1) },
    { label: "2P C / T", sortKey: "two_made_per_game", value: (athlete) => statPair(athlete, "two_made_per_game", "two_attempted_per_game", 1) },
    { label: "3P C / T", sortKey: "three_made_per_game", value: (athlete) => statPair(athlete, "three_made_per_game", "three_attempted_per_game", 1) },
    { label: "LL C / T", sortKey: "free_throws_made_per_game", value: (athlete) => statPair(athlete, "free_throws_made_per_game", "free_throws_attempted_per_game", 1) },
    { label: "eFG%", sortKey: "efg_pct", value: (athlete) => rateStat(athlete, "efg_pct") },
    { label: "TS%", sortKey: "ts_pct", value: (athlete) => rateStat(athlete, "ts_pct") },
    { label: "3P%", sortKey: "three_pct", value: (athlete) => rateStat(athlete, "three_pct") },
    { label: "LL%", sortKey: "free_throw_pct", value: (athlete) => rateStat(athlete, "free_throw_pct") },
    { label: "3PA/FGA", sortKey: "three_attempt_rate", value: (athlete) => rateStat(athlete, "three_attempt_rate") },
    { label: "FTA/FGA", sortKey: "free_throw_rate", value: (athlete) => rateStat(athlete, "free_throw_rate") },
    { label: "PTS/36", sortKey: "points_per_36", value: (athlete) => soloRateStat(athlete, "points_per_36") },
  ] : [
    { label: "PTS", sortKey: "points_total", value: (athlete) => soloStat(athlete, "points_total") },
    { label: "REB", sortKey: "rebounds_total", value: (athlete) => soloStat(athlete, "rebounds_total") },
    { label: "AST", sortKey: "assists_total", value: (athlete) => soloStat(athlete, "assists_total") },
    { label: "TOV", sortKey: "turnovers_total", value: (athlete) => soloStat(athlete, "turnovers_total") },
    { label: "2P C / T", sortKey: "two_made_total", value: (athlete) => statPair(athlete, "two_made_total", "two_attempted_total") },
    { label: "3P C / T", sortKey: "three_made_total", value: (athlete) => statPair(athlete, "three_made_total", "three_attempted_total") },
    { label: "LL C / T", sortKey: "free_throws_made_total", value: (athlete) => statPair(athlete, "free_throws_made_total", "free_throws_attempted_total") },
    { label: "eFG%", sortKey: "efg_pct", value: (athlete) => rateStat(athlete, "efg_pct") },
    { label: "TS%", sortKey: "ts_pct", value: (athlete) => rateStat(athlete, "ts_pct") },
    { label: "3P%", sortKey: "three_pct", value: (athlete) => rateStat(athlete, "three_pct") },
    { label: "LL%", sortKey: "free_throw_pct", value: (athlete) => rateStat(athlete, "free_throw_pct") },
    { label: "3PA/FGA", sortKey: "three_attempt_rate", value: (athlete) => rateStat(athlete, "three_attempt_rate") },
    { label: "FTA/FGA", sortKey: "free_throw_rate", value: (athlete) => rateStat(athlete, "free_throw_rate") },
  ];
  const [sortKey, setSortKey] = useState<MetricId | AthleteRateKey | "games">(columns[0]?.sortKey ?? "games");
  const effectiveSortKey = sortKey === "games" || columns.some((column) => column.sortKey === sortKey)
    ? sortKey
    : columns[0]?.sortKey ?? "games";

  const athletes = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("pt-BR");
    return dataset.athletes
      .filter((athlete) => !teamId || athlete.team_id === teamId)
      .filter((athlete) => !needle || `${athlete.name} ${athlete.team}`.toLocaleLowerCase("pt-BR").includes(needle))
      .sort((a, b) => {
        const aValue = sortValue(a, effectiveSortKey);
        const bValue = sortValue(b, effectiveSortKey);
        if (aValue === undefined) return bValue === undefined ? a.name.localeCompare(b.name, "pt-BR") : 1;
        if (bValue === undefined) return -1;
        return bValue - aValue || a.name.localeCompare(b.name, "pt-BR");
      });
  }, [dataset.athletes, effectiveSortKey, search, teamId]);

  return (
    <section className="view-panel athletes-view" id="active-panel" role="tabpanel" aria-labelledby="tab-atletas" tabIndex={0}>
      <div className="page-heading">
        <div>
          <h1>{teamId ? "Atletas da equipe" : "Atletas registrados"}</h1>
          <p>{source === "lnb"
            ? "Médias de temporada publicadas pela LNB. Cestas em convertidos / tentados por jogo."
            : "Totais apenas das súmulas individuais conferidas; não representam a temporada completa."}</p>
        </div>
        <div className="table-tools">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="visually-hidden">Buscar atleta</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar atleta" type="search" />
          </label>
          <label className="sort-select">
            <ArrowUpDown size={15} aria-hidden="true" />
            <span className="visually-hidden">Ordenar atletas por</span>
              <select value={effectiveSortKey} onChange={(event) => setSortKey(event.target.value as MetricId | AthleteRateKey | "games")}>
              <option value="games">Jogos registrados</option>
              {columns.map((column) => <option value={column.sortKey} key={column.sortKey}>{column.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="athlete-sample-line">
        <span><UserRound size={15} aria-hidden="true" /> {athletes.length} atletas neste recorte</span>
        <span>{source === "lnb" ? "Escopo: média publicada por jogo" : "Escopo: soma de jogos com súmula conferida"}</span>
      </div>
      {source === "cbi" && (
        <p className="athlete-data-note">REB, AST e TOV aparecem como indisponíveis: a captura atual traz zero em todos esses campos e não permite distinguir ausência de registro de zero real.</p>
      )}
      <div className="table-scroll athlete-table-scroll" role="region" aria-label="Estatísticas observadas dos atletas" tabIndex={0}>
        <table className="scouting-table athlete-table">
          <thead>
            <tr>
              <th scope="col">Atleta</th>
              {!teamId && <th scope="col">Equipe</th>}
              <th scope="col">Jogos</th>
              {columns.map((column) => <th scope="col" key={column.sortKey}>{column.label}</th>)}
              <th scope="col"><span className="visually-hidden">Fonte do registro</span></th>
            </tr>
          </thead>
          <tbody>
            {athletes.map((athlete) => (
              <tr key={athlete.id}>
                <th scope="row">
                  {athlete.source_url?.startsWith("https://")
                    ? <a className="athlete-source-link" href={athlete.source_url} target="_blank" rel="noreferrer">{athlete.name}</a>
                    : athlete.name}
                </th>
                {!teamId && <td>{athlete.team}</td>}
                <td>{formatNumber(athlete.games, 0)}</td>
                {columns.map((column) => <td key={column.sortKey}>{column.value(athlete)}</td>)}
                <td className="athlete-scope-cell">{athlete.stat_scope === "observed_total" ? "Soma observada" : "Média de temporada"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!athletes.length && <p className="table-empty">Nenhum atleta encontrado para esta busca.</p>}
      </div>
      <p className="analytics-method-note athlete-method-note"><strong>Indicadores avançados:</strong> FTA/FGA mede a frequência de lances livres em relação aos arremessos de quadra; PTS/36 normaliza a pontuação para 36 minutos e só aparece quando a fonte publica minutos. As taxas usam os totais ou médias publicados, sem inferir posses ou uso que a súmula não registra.</p>
    </section>
  );
}
