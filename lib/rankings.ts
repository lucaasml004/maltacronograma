import type {AccessScope} from "./permissions.ts";

export const rankingCategories = [
  {id: "factions", label: "Facções", team: "ORGs", scope: "orgs"},
  {id: "wars", label: "Guerras", team: "ORGs", scope: "orgs"},
  {id: "raids", label: "Assaltos", team: "Assaltos", scope: "raids"},
] as const satisfies readonly {id: string; label: string; team: string; scope: AccessScope}[];
export type RankingCategory = (typeof rankingCategories)[number]["id"];
export type RankingEntry = {
  id: string;
  faction: string;
  points: number;
  note: string;
  version: string;
};

export function rankFactions(entries: RankingEntry[]) {
  const sorted = [...entries].sort((a, b) => b.points - a.points || a.faction.localeCompare(b.faction, "pt-PT"));
  let position = 0;
  return sorted.map((entry, index) => {
    if (index === 0 || entry.points !== sorted[index - 1].points) position = index + 1;
    return {...entry, position};
  });
}

export function normalizedFaction(name: string) {
  return name.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("pt-PT");
}

// Preserva posições partilhadas: um empate nunca é desfeito para preencher o pódio.
export function podiumGroups(entries: RankingEntry[]) {
  const rows = rankFactions(entries);
  return [1, 2, 3].map((position) => ({position, entries: rows.filter((entry) => entry.position === position)}));
}
