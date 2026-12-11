import {ApiError} from "./errors.ts";
import {text} from "./validate.ts";
import {rankingCategories} from "../rankings.ts";

export function rankingCategory(value: unknown) {
  const category = rankingCategories.find((item) => item.id === value);
  if (!category) throw new ApiError(400, "Ranking inválido.");
  return category;
}

export function rankingValues(body: Record<string, unknown>, category?: {id: string}) {
  const faction = text(body.faction).normalize("NFKC").replace(/\s+/gu, " ");
  if (
    typeof body.points !== "number" ||
    !Number.isSafeInteger(body.points) ||
    Math.abs(body.points) > 1000000000
  )
    throw new ApiError(400, "Introduz uma pontuação inteira entre -1000000000 e 1000000000.");
  const values: Record<string, unknown> = {faction, points: body.points, note: text(body.note, 240)};
  if (category?.id === "wars") {
    for (const [field, label] of [
      ["wins", "vitórias"],
      ["draws", "empates"],
      ["losses", "derrotas"],
    ] as const) {
      const value = body[field];
      if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 1000000)
        throw new ApiError(400, `Introduz um total válido de ${label}.`);
      values[field] = value;
    }
    if (body.points !== Number(values.wins) * 3 + Number(values.draws))
      throw new ApiError(400, "A pontuação das guerras é calculada: 3 pontos por vitória e 1 por empate.");
    if (body.logo !== undefined) {
      if (
        typeof body.logo !== "string" ||
        body.logo.length > 650000 ||
        (body.logo && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.logo))
      )
        throw new ApiError(400, "O logotipo é inválido ou demasiado grande.");
      values.logo = body.logo;
    }
  }
  return values as {
    faction: string;
    points: number;
    note: string;
    wins?: number;
    draws?: number;
    losses?: number;
    logo?: string;
  };
}

export function rankingVersion(value: unknown) {
  if (value !== null && (typeof value !== "string" || !value || value.length > 100))
    throw new ApiError(400, "Versão do ranking em falta. Atualiza antes de guardar.");
  return value as string | null;
}

export function accountPermissions(body: Record<string, unknown>, requireOne = false) {
  if (
    typeof body.events !== "boolean" ||
    typeof body.raids !== "boolean" ||
    (body.orgs !== undefined && typeof body.orgs !== "boolean")
  )
    throw new ApiError(400, "Permissões inválidas.");
  // Contas antigas conservam os acessos existentes e não ganham acesso a ORGs.
  const permissions = {events: body.events, raids: body.raids, orgs: body.orgs === true};
  if (requireOne && !Object.values(permissions).some(Boolean))
    throw new ApiError(400, "Seleciona pelo menos uma área.");
  return permissions;
}
