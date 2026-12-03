import type { TeamRecord } from "../types/data";

const abbreviations: Record<string, string> = {
  "nbb-basket-osasco": "OSA",
  "nbb-basquete-cearense": "BCE",
  "nbb-bauru-basket": "BAU",
  "nbb-botafogo": "BOT",
  "nbb-caixa-brasilia-basquete": "BRA",
  "nbb-caxias-do-sul-basquete": "CAX",
  "nbb-ceisc-uniao-corinthians": "UCO",
  "nbb-corinthians": "COR",
  "nbb-flamengo": "FLA",
  "nbb-itatiaiucu-cruzeiro-basquete": "CRU",
  "nbb-minas-storm": "MIN",
  "nbb-mogi-basquete": "MOG",
  "nbb-pato-basquete": "PAT",
  "nbb-paulistano": "CAP",
  "nbb-pinheiros": "PIN",
  "nbb-sesi-franca": "FRA",
  "nbb-sao-jose-basketball": "SJO",
  "nbb-unifacisa": "UFC",
};

const teamsWithCrests = new Set([
  "nbb-basket-osasco",
  "nbb-basquete-cearense",
  "nbb-bauru-basket",
  "nbb-botafogo",
  "nbb-caixa-brasilia-basquete",
  "nbb-caxias-do-sul-basquete",
  "nbb-ceisc-uniao-corinthians",
  "nbb-corinthians",
  "nbb-flamengo",
  "nbb-itatiaiucu-cruzeiro-basquete",
  "nbb-minas-storm",
  "nbb-mogi-basquete",
  "nbb-pato-basquete",
  "nbb-paulistano",
  "nbb-pinheiros",
  "nbb-sao-jose-basketball",
  "nbb-sesi-franca",
  "nbb-unifacisa",
]);

export function getNbbTeamBrand(team: TeamRecord): { logoUrl?: string; abbreviation: string } {
  return {
    logoUrl: teamsWithCrests.has(team.id)
      ? `${import.meta.env.BASE_URL}team-logos/nbb/${team.id}.png`
      : undefined,
    abbreviation: abbreviations[team.id] ?? team.name.slice(0, 3).toLocaleUpperCase("pt-BR"),
  };
}
