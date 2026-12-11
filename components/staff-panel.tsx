"use client";
import {useEffect, useState} from "react";
import {Plus, RefreshCw, Shield, X} from "lucide-react";
import {api, type AccessUser} from "./access-panel";
import Modal from "./modal";
import {rankStaff, staffCriteria, staffFolders, type StaffEntry, type StaffFolder} from "../lib/staff";
type Draft = {name: string; metrics: Record<string, string>; score: string; note: string; existing?: StaffEntry};
const thisMonth = () => new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit"}).format(new Date()).slice(0,7);
export default function StaffPanel({user, editing}: {user: AccessUser | null; editing: boolean}) {
  const [folder, setFolder] = useState<StaffFolder>("aj-alpha");
  const [month, setMonth] = useState(thisMonth);
  const [entries, setEntries] = useState<StaffEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [search, setSearch] = useState("");
  const current = staffFolders.find(item => item.id === folder)!;
  const criteria = staffCriteria(folder);
  const canEdit = editing && user?.owner === true && !user.disabled;
  useEffect(() => {
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const data = await api("staff?folder=" + folder + "&month=" + month);
        if (active) {setEntries(data.staff); setLoaded(true); setError("");}
      } catch(e) {if (active) setError((e as Error).message);}
    }
    void load();
    const timer = setInterval(load, 30000);
    document.addEventListener("visibilitychange", load);
    return () => {active = false; clearInterval(timer); document.removeEventListener("visibilitychange", load);};
  }, [folder, month, revision]);
  function open(row?: StaffEntry) {
    setError(""); setStatus("");
    setDraft({name: row?.name ?? "", metrics: Object.fromEntries(criteria.map(c => [c.id, row?.metrics[c.id] == null ? "" : String(row.metrics[c.id])])), score: row?.score == null ? "" : String(row.score), note: row?.note ?? "", existing: row});
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!draft || !canEdit) return;
    setBusy(true); setError("");
    try {
      await api("staff", {folder, month, name: draft.name, metrics: Object.fromEntries(criteria.map(c => [c.id, draft.metrics[c.id].trim() === "" ? null : Number(draft.metrics[c.id])])), score: draft.score.trim() === "" ? null : Number(draft.score), note: draft.note, version: draft.existing?.version ?? null});
      setDraft(null); setRevision(n => n+1); setStatus("Avaliação de staff guardada.");
    } catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  }
  async function remove() {
    if (!canEdit || !draft?.existing || !window.confirm("Remover a avaliação de " + draft.name + " deste mês?")) return;
    setBusy(true); setError("");
    try {
      await api("staff", {folder, month, id: draft.existing.id, version: draft.existing.version, remove: true});
      setDraft(null); setRevision(n => n+1); setStatus("Avaliação removida.");
    } catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  }
  const ranked = rankStaff(entries);
  const positions = new Map(ranked.map(row => [row.id, row.position]));
  const rows = [...ranked, ...entries.filter(row => row.score === null).sort((a,b) => a.name.localeCompare(b.name,"pt-PT"))].filter(row => row.name.toLocaleLowerCase("pt-PT").includes(search.toLocaleLowerCase("pt-PT")));
  return <section className="poster rankings-panel staff-panel" aria-labelledby="staff-title">
    <div className="ranking-heading"><div><span className="section-kicker">A EQUIPA DA MALTA</span><h2 id="staff-title"><Shield aria-hidden="true" /> Staff</h2></div><button className="discard" disabled={busy || !!draft} onClick={() => setRevision(n => n+1)}><RefreshCw size={16}/> Atualizar</button></div>
    <div className="staff-filters"><label>Mês de avaliação<input type="month" min="2000-01" max="2099-12" value={month} disabled={!!draft || busy} onChange={e => {if (/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(e.target.value)) {setMonth(e.target.value); setEntries([]); setLoaded(false); setStatus(""); setError("");}}}/></label><label>Procurar staff<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome do staff"/></label></div>
    {["Staff", "ORGs e Legal"].map(group => <div key={group} className="staff-folder-group"><h3>{group === "Staff" ? "Pastas de staff" : group}</h3><div className="ranking-tabs" aria-label={group}>{staffFolders.filter(item => item.group === group).map(item => <button key={item.id} aria-pressed={folder === item.id} disabled={busy || !!draft} onClick={() => {setFolder(item.id); setEntries([]); setLoaded(false); setSearch(""); setError(""); setStatus("");}}>{item.label}</button>)}</div></div>)}
    <div className="staff-current"><div className="ranking-heading"><h3>{current.label}</h3>{canEdit && <button className="primary" disabled={!loaded || busy} onClick={() => open()}><Plus size={17}/> Adicionar staff</button>}</div><div className="staff-criteria">{criteria.map(c => <span key={c.id}>{c.label}{c.unit !== "total" ? " (" + c.unit + ")" : ""}</span>)}</div>{"pending" in current && <p>Critérios específicos por confirmar.</p>}<p className="staff-method">Ranking por pontuação de avaliação manual (0–100), enquanto os pesos dos princípios são definidos. Indicadores em branco ficam por preencher; staffs sem pontuação aguardam avaliação.</p></div>
    {error && !draft && <p className="form-error" role="alert">{error}</p>}{status && <p className="form-success" role="status">{status}</p>}
    <div className="staff-podium" aria-label={"Destaques de " + current.label}>{[1,2,3].map(position => <div key={position} className={"staff-place staff-place-" + position}><span>{position}º LUGAR</span>{!loaded ? <strong>A carregar…</strong> : ranked.filter(row => row.position === position).length ? ranked.filter(row => row.position === position).map(row => <div key={row.id}><strong>{row.name}</strong><small>{row.score?.toLocaleString("pt-PT")} pontos</small></div>) : <strong>Por conquistar</strong>}</div>)}</div>
    {!loaded ? <p role="status">{error ? "Não foi possível carregar o staff. Tenta atualizar." : "A carregar staff…"}</p> : rows.length === 0 ? <div className="empty-agenda">{entries.length ? "Nenhum staff encontrado." : "Ainda não há staffs registados nesta pasta para este mês."}</div> : <div className="ranking-table-wrap"><table className="ranking-table staff-table"><caption>{current.label} · {month} · Empates partilham a posição.</caption><thead><tr><th>Posição</th><th>Staff</th><th>Avaliação</th>{criteria.map(c => <th key={c.id}>{c.label}</th>)}<th>Observação</th>{canEdit && <th>Gestão</th>}</tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{positions.has(row.id) ? positions.get(row.id) + "º" : "Por avaliar"}</td><th scope="row">{row.name}</th><td>{row.score ?? "—"}</td>{criteria.map(c => <td key={c.id}>{row.metrics[c.id] == null ? "—" : row.metrics[c.id]!.toLocaleString("pt-PT") + (c.unit === "%" ? "%" : c.unit === "/ 5" ? " / 5" : "")}</td>)}<td>{row.note || "—"}</td>{canEdit && <td><button className="discard" onClick={() => open(row)} aria-label={"Editar " + row.name}>Editar</button></td>}</tr>)}</tbody></table></div>}
    {draft && <Modal labelledBy="staff-edit-title" onClose={() => {if (!busy) {setDraft(null); setError("");}}}><form className="modal" onSubmit={save}><div className="modal-title"><h2 id="staff-edit-title">{draft.existing ? "Editar staff" : "Adicionar staff"} · {current.label}</h2><button type="button" aria-label="Fechar" disabled={busy} onClick={() => {setDraft(null); setError("");}}><X/></button></div><p>{month} · Deixa em branco os indicadores ainda não avaliados.</p>{error && <p className="form-error" role="alert">{error} Os dados preenchidos foram mantidos. Se houve conflito, fecha e reabre a avaliação atualizada.</p>}<label>Nome do staff<input autoFocus required maxLength={70} value={draft.name} readOnly={!!draft.existing} disabled={busy || !canEdit} onChange={e => setDraft({...draft, name: e.target.value})}/></label><div className="staff-metric-fields">{criteria.map(c => <label key={c.id}>{c.label}{c.unit !== "total" ? " (" + c.unit + ")" : ""}<input type="number" min="0" max={c.max} step={c.unit === "total" ? "1" : "0.01"} value={draft.metrics[c.id]} disabled={busy || !canEdit} onChange={e => setDraft({...draft, metrics: {...draft.metrics, [c.id]: e.target.value}})}/></label>)}</div><label>Pontuação de avaliação (0–100)<input type="number" min="0" max="100" step="0.01" value={draft.score} disabled={busy || !canEdit} onChange={e => setDraft({...draft, score: e.target.value})}/></label><label>Observação pública<textarea maxLength={500} value={draft.note} disabled={busy || !canEdit} onChange={e => setDraft({...draft, note: e.target.value})}/></label>{!canEdit && <p role="alert">Ativa a edição com a conta principal para gerir o staff.</p>}<button className="primary full-width" disabled={busy || !canEdit}>{busy ? "A guardar…" : "Guardar avaliação"}</button>{draft.existing && <button className="delete" type="button" disabled={busy || !canEdit} onClick={remove}>Remover avaliação deste mês</button>}</form></Modal>}
  </section>;
}
