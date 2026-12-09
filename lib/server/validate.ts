// Validações dos pedidos à API, sem dependências do Worker (testáveis em Node).
import {ApiError} from "./errors.ts";
import {largeTimes as big, dailyTimes, partyTimes, raidTimes, type AgendaEntry} from "../schedule.ts";
const eventTimes = [...dailyTimes, ...big];
export function dateValue(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value + "T12:00:00Z")) ||
    new Date(value + "T12:00:00Z").toISOString().slice(0, 10) !== value
  )
    throw new ApiError(400, "Data inválida.");
  return value;
}
export function emailValue(value: unknown) {
  const v = typeof value === "string" ? value.trim() : "";
  if (!v || v.length > 254 || !/^\S+@\S+\.\S+$/.test(v))
    throw new ApiError(400, "Introduz um e-mail válido.");
  return v.toLowerCase();
}
export function passwordValue(value: unknown) {
  if (typeof value !== "string" || value.length < 10 || value.length > 128)
    throw new ApiError(400, "A palavra-passe deve ter entre 10 e 128 caracteres.");
  return value;
}
export function text(value: unknown, max = 70) {
  if (typeof value !== "string" || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value))
    throw new ApiError(400, "Preenche todos os campos com valores válidos.");
  return value.trim();
}
export const key = (e: {kind: string; time: string; lane?: number}) =>
  e.kind + "_" + e.time.replace(":", "") + "_" + (e.lane || 0);
export function validateEntry(input: unknown, date: string): AgendaEntry {
  const e = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  if (typeof e.kind !== "string" || !["event", "party", "raid"].includes(e.kind) || e.date !== date)
    throw new ApiError(400, "Evento inválido.");
  if (
    typeof e.time !== "string" ||
    !(e.kind === "event" ? eventTimes : e.kind === "party" ? partyTimes : raidTimes).includes(e.time)
  )
    throw new ApiError(400, "Horário inválido.");
  const lane = e.lane ?? 0;
  if (lane !== 0 && lane !== 1) throw new ApiError(400, "Vaga inválida.");
  if (e.kind !== "raid" && lane !== 0) throw new ApiError(400, "Vaga inválida.");
  const result: AgendaEntry = {
    id: key({kind: e.kind, time: e.time, lane}),
    date,
    kind: e.kind,
    time: e.time,
    lane,
    name: "",
    faction1: "",
    faction2: "",
    location: "",
    radio: "",
    image: "",
  };
  if (e.kind === "raid") {
    result.faction1 = text(e.faction1);
    result.faction2 = text(e.faction2);
    result.location = text(e.location);
    result.radio = text(e.radio, 12);
  } else {
    result.name = text(e.name);
    if (e.image) {
      if (
        e.kind !== "event" ||
        !big.includes(e.time) ||
        typeof e.image !== "string" ||
        e.image.length > 650000 ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(e.image)
      )
        throw new ApiError(400, "A imagem é inválida ou demasiado grande. Usa uma imagem até 450 KB.");
      result.image = e.image;
    }
  }
  return result;
}
