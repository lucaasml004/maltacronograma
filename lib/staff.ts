export type StaffCriterion = {id: string; label: string; max: number; unit: string};
const count = (id: string, label: string): StaffCriterion => ({id, label, max: 1000000, unit: "total"});
const common: StaffCriterion[] = [{id: "attendance", label: "Assiduidade", max: 100, unit: "%"}, count("recruitment", "Recrutamentos feitos")];
const calls = [count("calls", "Chamados atendidos"), {id: "callRating", label: "Avaliação dos chamados", max: 5, unit: "/ 5"}];
export const staffFolders = [
  {id: "aj-alpha", label: "AJ ALPHA", group: "Staff", pending: true, extra: []},
  {id: "aj-delta", label: "AJ DELTA", group: "Staff", pending: true, extra: []},
  {id: "influenciadores", label: "INFLUENCIADORES", group: "Staff", pending: true, extra: []},
  {id: "assaltos", label: "ASSALTOS", group: "Staff", extra: [count("screenedActions", "Ações teladas")]},
  {id: "ch-alpha", label: "CH ALPHA", group: "Staff", extra: calls},
  {id: "ch-delta", label: "CH DELTA", group: "Staff", extra: calls},
  {id: "discord", label: "DISCORD", group: "Staff", extra: [count("support", "Suportes atendidos")]},
  {id: "eventos", label: "EVENTOS", group: "Staff", extra: [count("events", "Eventos puxados")]},
  {id: "festas", label: "FESTAS", group: "Staff", extra: [count("parties", "Festas puxadas")]},
  {id: "mentoria", label: "MENTORIA", group: "Staff", extra: [count("mentoring", "Mentorias feitas")]},
  {id: "tickets-alpha", label: "TICKETS ALPHA", group: "Staff", extra: [count("tickets", "Tickets atendidos")]},
  {id: "tickets-delta", label: "TICKETS DELTA", group: "Staff", extra: [count("tickets", "Tickets atendidos")]},
  {id: "rec", label: "REC", group: "Staff", extra: []},
  {id: "ent", label: "ENT", group: "Staff", extra: [count("events", "Eventos puxados")]},
  {id: "dp", label: "DP", group: "ORGs e Legal", extra: []},
  {id: "legal", label: "LEGAL", group: "ORGs e Legal", extra: []},
  {id: "orgs", label: "ORGs", group: "ORGs e Legal", extra: []},
] as const;
export type StaffFolder = (typeof staffFolders)[number]["id"];
export type StaffEntry = {id: string; name: string; metrics: Record<string, number | null>; score: number | null; note: string; version: string | null};
export function staffCriteria(folder: StaffFolder): StaffCriterion[] {
  return [...common, ...staffFolders.find(item => item.id === folder)!.extra];
}
export function rankStaff(entries: StaffEntry[]) {
  const sorted = entries.filter(row => row.score !== null).sort((a,b) => b.score! - a.score! || a.name.localeCompare(b.name, "pt-PT"));
  let position = 0;
  return sorted.map((row,index) => {
    if (!index || row.score !== sorted[index-1].score) position = index + 1;
    return {...row, position};
  });
}
