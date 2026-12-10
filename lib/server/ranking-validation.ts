import {ApiError} from "./errors.ts";
import {text} from "./validate.ts";
import {rankingCategories} from "../rankings.ts";

export function rankingCategory(value: unknown) {
  const category = rankingCategories.find((item) => item.id === value);
  if (!category) throw new ApiError(400, "Ranking inválido.");
  return category;
}

export function rankingValues(body: Record<string, unknown>) {
  const faction = text(body.faction).normalize("NFKC").replace(/\s+/gu, " ");
  if (typeof body.points !== "number" || !Number.isSafeInteger(body.points) || Math.abs(body.points) > 1000000000)
    throw new ApiError(400, "Introduz uma pontuação inteira entre -1000000000 e 1000000000.");
  return {faction, points: body.points, note: text(body.note, 240)};
}

export function rankingVersion(value: unknown) {
  if (value !== null && (typeof value !== "string" || !value || value.length > 100))
    throw new ApiError(400, "Versão do ranking em falta. Atualiza antes de guardar.");
  return value as string | null;
}

export function accountPermissions(body: Record<string, unknown>, requireOne = false) {
  if (typeof body.events !== "boolean" || typeof body.raids !== "boolean" ||
      (body.orgs !== undefined && typeof body.orgs !== "boolean"))
    throw new ApiError(400, "Permissões inválidas.");
  // Contas antigas conservam os acessos existentes e não ganham acesso a ORGs.
  const permissions = {events: body.events, raids: body.raids, orgs: body.orgs === true};
  if (requireOne && !Object.values(permissions).some(Boolean))
    throw new ApiError(400, "Seleciona pelo menos uma área.");
  return permissions;
}

