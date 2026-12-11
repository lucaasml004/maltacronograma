"use client";
import type {AgendaEntry, CatalogItem} from "../lib/schedule";
import type {RankingEntry} from "../lib/rankings";
export type AccessUser = {
  uid: string;
  email: string;
  events: boolean;
  raids: boolean;
  orgs?: boolean;
  disabled: boolean;
  owner?: boolean;
};
// Respostas da API; cada pedido devolve só os campos da sua operação.
export type ApiData = {
  user: AccessUser | null;
  setup: boolean;
  setupEmail: string;
  users: AccessUser[];
  items: CatalogItem[];
  entries: AgendaEntry[];
  rankings: RankingEntry[];
  staff: import("../lib/staff").StaffEntry[];
  version: string;
  unchanged?: boolean;
  error?: string;
};
export async function api(path: string, body?: unknown, method?: string): Promise<ApiData> {
  const res = await fetch("/api/malta/" + path, {
    method: method || (body === undefined ? "GET" : "POST"),
    credentials: "same-origin",
    headers: body === undefined ? undefined : {"Content-Type": "application/json"},
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res
    .json()
    .catch(() => ({error: "O servidor não respondeu corretamente. Tenta novamente."}))) as ApiData;
  if (!res.ok || data.error)
    throw Object.assign(new Error(data.error || "Não foi possível concluir o pedido."), {status: res.status});
  return data;
}
