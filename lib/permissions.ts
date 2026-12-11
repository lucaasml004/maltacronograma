export type AccessScope = "events" | "raids" | "orgs";
export type AccessProfile = {
  events: boolean;
  raids: boolean;
  orgs?: boolean;
  owner?: boolean;
  disabled?: boolean;
};

export const accessAreas = [
  {key: "events", label: "Interação · eventos e festas"},
  {key: "raids", label: "Assaltos · cronograma e ranking"},
  {key: "orgs", label: "ORGs · facções e guerras"},
] as const;

export function hasAccess(user: AccessProfile | null | undefined, area: AccessScope) {
  return !!user && !user.disabled && (user.owner === true || user[area] === true);
}

export function accessSummary(user: AccessProfile) {
  return user.owner
    ? "Administrador principal · todas as áreas e gestão de contas"
    : accessAreas
        .filter(({key}) => hasAccess(user, key))
        .map(({label}) => label)
        .join(" · ") || "Sem permissões de edição";
}
