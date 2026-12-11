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
  version: string | null;
  wins?: number;
  draws?: number;
  losses?: number;
  logo?: string;
  position?: number;
};

export const warStarterRanking: RankingEntry[] = [
  {
    id: "starter-fuzilados",
    faction: "Fuzilados",
    points: 12,
    wins: 4,
    draws: 0,
    losses: 2,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-tequilas",
    faction: "Tequilas",
    points: 12,
    wins: 4,
    draws: 0,
    losses: 1,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-japao",
    faction: "Japao",
    points: 6,
    wins: 2,
    draws: 0,
    losses: 0,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-grota",
    faction: "Grota",
    points: 3,
    wins: 1,
    draws: 0,
    losses: 2,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-imperium-nox",
    faction: "Imperium Nox",
    points: 3,
    wins: 1,
    draws: 0,
    losses: 0,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-carclube",
    faction: "CarClube",
    points: 0,
    wins: 0,
    draws: 0,
    losses: 1,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-mexico",
    faction: "Mexico",
    points: 0,
    wins: 0,
    draws: 0,
    losses: 2,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-narcos",
    faction: "Narcos",
    points: 0,
    wins: 0,
    draws: 0,
    losses: 1,
    note: "Classificação final",
    logo: "",
    version: null,
  },
  {
    id: "starter-roxos",
    faction: "Roxos",
    points: 0,
    wins: 0,
    draws: 0,
    losses: 3,
    note: "Classificação final",
    logo: "",
    version: null,
  },
];

export function mergeWarRanking(entries: RankingEntry[]) {
  const saved = new Map(entries.map((entry) => [factionKey(entry.faction), entry]));
  const starterNames = new Set(warStarterRanking.map((entry) => factionKey(entry.faction)));
  return [
    ...warStarterRanking.map((entry) => saved.get(factionKey(entry.faction)) ?? entry),
    ...entries.filter((entry) => !starterNames.has(factionKey(entry.faction))),
  ];
}

export function rankWarEntries(entries: RankingEntry[]) {
  const order = new Map(warStarterRanking.map((entry, index) => [factionKey(entry.faction), index]));
  return [...entries]
    .sort((a, b) => {
      const points = b.points - a.points;
      if (points) return points;
      const aOrder = order.get(factionKey(a.faction)) ?? Number.MAX_SAFE_INTEGER;
      const bOrder = order.get(factionKey(b.faction)) ?? Number.MAX_SAFE_INTEGER;
      return aOrder - bOrder || a.faction.localeCompare(b.faction, "pt-PT");
    })
    .map((entry, index) => ({...entry, position: index + 1}));
}

export function rankFactions(entries: RankingEntry[]) {
  const sorted = [...entries].sort(
    (a, b) => b.points - a.points || a.faction.localeCompare(b.faction, "pt-PT"),
  );
  let position = 0;
  return sorted.map((entry, index) => {
    if (index === 0 || entry.points !== sorted[index - 1].points) position = index + 1;
    return {...entry, position};
  });
}

export function normalizedFaction(name: string) {
  return name.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("pt-PT");
}

// Comparação sem acentos ("Japão" = "Japao") para não duplicar facções no ecrã.
// O id gravado no servidor continua a usar normalizedFaction, para não mudar documentos existentes.
export function factionKey(name: string) {
  return normalizedFaction(name).normalize("NFD").replace(/\p{M}/gu, "");
}

// Preserva posições partilhadas: um empate nunca é desfeito para preencher o pódio.
export function podiumGroups(entries: RankingEntry[], ordinal = false) {
  const rows = ordinal ? rankWarEntries(entries) : rankFactions(entries);
  return [1, 2, 3].map((position) => ({
    position,
    entries: rows.filter((entry) => entry.position === position),
  }));
}
