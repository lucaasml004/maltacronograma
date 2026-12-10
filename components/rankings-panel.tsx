"use client";
import {useEffect, useState} from "react";
import {Check, Plus, RefreshCw, Trophy, X} from "lucide-react";
import {api, type AccessUser} from "./access-panel";
import Modal from "./modal";
import RankingPodium from "./ranking-podium";
import {hasAccess} from "../lib/permissions";
import {normalizedFaction, rankFactions, rankingCategories, type RankingCategory, type RankingEntry} from "../lib/rankings";

export default function RankingsPanel({user, editing}: {user: AccessUser | null; editing: boolean}) {
  const [category, setCategory] = useState<RankingCategory>("factions");
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<{faction: string; points: string; note: string; existing?: RankingEntry} | null>(null);
  const current = rankingCategories.find((item) => item.id === category)!;
  const canEdit = editing && hasAccess(user, current.scope);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const data = await api("rankings?category=" + category);
        if (active) {setEntries(data.rankings); setLoaded(true); setError("");}
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    };
    void load();
    const timer = setInterval(load, 30000);
    document.addEventListener("visibilitychange", load);
    return () => {active = false; clearInterval(timer); document.removeEventListener("visibilitychange", load);};
  }, [category, revision]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !canEdit) return;
    setBusy(true); setError(""); setStatus("");
    try {
      const points = Number(draft.points);
      if (!draft.points.trim() || !Number.isSafeInteger(points)) throw Error("Introduz uma pontuação inteira.");
      if (!draft.existing && entries.some((row) => normalizedFaction(row.faction) === normalizedFaction(draft.faction)))
        throw Error("Esta facção já está no ranking. Edita a linha existente.");
      await api("rankings", {category, faction: draft.faction, points, note: draft.note, version: draft.existing?.version ?? null});
      setDraft(null); setRevision((n) => n + 1); setStatus("Pontuação guardada.");
    } catch (e) {setError((e as Error).message);} finally {setBusy(false);}
  }
  async function remove() {
    if (!draft?.existing || !canEdit || !window.confirm("Remover " + draft.faction + " deste ranking?")) return;
    setBusy(true); setError("");
    try {
      await api("rankings", {category, id: draft.existing.id, version: draft.existing.version, remove: true});
      setDraft(null); setRevision((n) => n + 1); setStatus("Facção removida deste ranking.");
    } catch (e) {setError((e as Error).message);} finally {setBusy(false);}
  }
  const rows = rankFactions(entries);
  return (
    <section className="poster rankings-panel" aria-labelledby="rankings-title">
      <div className="ranking-heading">
        <div><span className="section-kicker">A CLASSIFICAÇÃO DA CIDADE</span><h2 id="rankings-title"><Trophy aria-hidden="true" /> ORGs</h2></div>
        <button className="discard" disabled={busy} onClick={() => setRevision((n) => n + 1)}><RefreshCw size={16} /> Atualizar</button>
      </div>
      <div className="ranking-tabs" aria-label="Categorias de ranking">
        {rankingCategories.map((item) => <button key={item.id} aria-pressed={category === item.id} disabled={busy || !!draft}
          onClick={() => {setCategory(item.id); setEntries([]); setLoaded(false); setError(""); setStatus("");}}>Ranking de {item.label}</button>)}
      </div>
      <div className="ranking-heading"><p>Gestão: equipa de <strong>{current.team}</strong>. Pontuação oficial registada pela equipa responsável.</p>
        {canEdit && <button className="primary" disabled={!loaded || busy} onClick={() => {setError(""); setDraft({faction: "", points: "0", note: ""});}}><Plus size={17} /> Adicionar facção</button>}
      </div>
      {error && !draft && <p className="form-error" role="alert">{error}</p>}
      {status && <p className="form-success" role="status">{status}</p>}
      <RankingPodium entries={entries} label={current.label} loading={!loaded} />
      {!loaded ? <p role="status">{error ? "Não foi possível carregar o ranking. Usa Atualizar para tentar novamente." : "A carregar classificação…"}</p> : rows.length === 0 ?
        <div className="empty-agenda">Ainda não há classificação publicada para {current.label.toLocaleLowerCase("pt-PT")}.</div> :
        <div className="ranking-table-wrap"><table className="ranking-table"><caption>Ranking de {current.label} · maiores pontuações primeiro; empates partilham a posição.</caption>
          <thead><tr><th scope="col">Posição</th><th scope="col">Facção</th><th scope="col">Pontos</th><th scope="col">Observação</th>{canEdit && <th scope="col">Gestão</th>}</tr></thead>
          <tbody>{rows.map((row) => <tr key={row.id}><td>{row.position}º</td><th scope="row">{row.faction}</th><td>{row.points.toLocaleString("pt-PT")}</td><td>{row.note}</td>{canEdit && <td><button className="discard" onClick={() => {setError(""); setDraft({faction: row.faction, points: String(row.points), note: row.note, existing: row});}} aria-label={"Editar pontuação de " + row.faction}>Editar</button></td>}</tr>)}</tbody>
        </table></div>}
      {draft && <Modal onClose={() => {if (!busy) {setDraft(null); setError("");}}} labelledBy="ranking-edit-title">
        <form className="modal" onSubmit={save}><div className="modal-title"><h2 id="ranking-edit-title">{draft.existing ? "Editar pontuação" : "Adicionar facção"} · {current.label}</h2><button type="button" disabled={busy} aria-label="Fechar" onClick={() => {setDraft(null); setError("");}}><X /></button></div>
          <p>Gestão da equipa de {current.team}. Introduz o total oficial; agendar um confronto não atribui pontos.</p>
          {error && <p className="form-error" role="alert">{error} O preenchimento foi mantido. Se houve conflito, fecha e abre a linha atualizada antes de guardar.</p>}
          <label>Facção<input autoFocus required maxLength={70} value={draft.faction} readOnly={!!draft.existing} disabled={busy || !canEdit} onChange={(e) => setDraft({...draft, faction: e.target.value})} /></label>
          <label>Total de pontos<input type="number" step="1" min="-1000000000" max="1000000000" required value={draft.points} disabled={busy || !canEdit} onChange={(e) => setDraft({...draft, points: e.target.value})} /></label>
          <label>Motivo ou observação pública<textarea required maxLength={240} value={draft.note} disabled={busy || !canEdit} onChange={(e) => setDraft({...draft, note: e.target.value})} /></label>
          {!canEdit && <p role="alert">O modo de edição está desativado ou a tua conta não tem acesso a esta área.</p>}
          <button className="primary full-width" disabled={busy || !canEdit}><Check size={17} />{busy ? "A guardar…" : "Guardar pontuação"}</button>
          {draft.existing && <button className="delete" type="button" disabled={busy || !canEdit} onClick={remove}>Remover deste ranking</button>}
        </form>
      </Modal>}
    </section>
  );
}
