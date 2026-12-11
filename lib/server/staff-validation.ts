import {ApiError} from "./errors.ts";
import {staffCriteria, staffFolders} from "../staff.ts";
export function staffContext(folder: unknown, month: unknown) {
  const found = staffFolders.find(item => item.id === folder);
  if (!found) throw new ApiError(400, "Pasta de staff inválida.");
  if (typeof month !== "string" || !/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, "Mês inválido.");
  return {folder: found, month};
}
export function staffValues(body: Record<string, unknown>, folder: Parameters<typeof staffCriteria>[0]) {
  if (typeof body.name !== "string") throw new ApiError(400, "Introduz o nome do staff.");
  const name = body.name.normalize("NFKC").trim().replace(/\s+/gu, " ");
  if (!name || name.length > 70) throw new ApiError(400, "O nome deve ter entre 1 e 70 caracteres.");
  if (typeof body.note !== "string" || body.note.length > 500) throw new ApiError(400, "Observação inválida.");
  if (body.score !== null && (typeof body.score !== "number" || !Number.isFinite(body.score) || body.score < 0 || body.score > 100)) throw new ApiError(400, "A pontuação deve estar entre 0 e 100.");
  if (!body.metrics || typeof body.metrics !== "object" || Array.isArray(body.metrics)) throw new ApiError(400, "Indicadores inválidos.");
  const input = body.metrics as Record<string, unknown>;
  const criteria = staffCriteria(folder);
  if (Object.keys(input).some(key => !criteria.some(item => item.id === key))) throw new ApiError(400, "Indicador inválido para esta pasta.");
  const metrics: Record<string, number | null> = {};
  for (const criterion of criteria) {
    const value = input[criterion.id] ?? null;
    if (value !== null && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > criterion.max || (criterion.unit === "total" && !Number.isSafeInteger(value)))) throw new ApiError(400, "Valor inválido: " + criterion.label + ".");
    metrics[criterion.id] = value as number | null;
  }
  return {name, metrics, score: body.score as number | null, note: body.note.trim()};
}
