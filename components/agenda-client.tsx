"use client";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import Link from "next/link";
import ImmersiveIntro from "./immersive-intro";
import {maltaWorlds, type MaltaArea} from "../lib/malta-motion";
import Modal from "./modal";
import RankingsPanel from "./rankings-panel";
import StaffPanel from "./staff-panel";
import {hasAccess, accessSummary} from "../lib/permissions";
import {exportAgenda} from "../lib/export-agenda";
import {warStarterRanking} from "../lib/rankings";
import CatalogPanel from "../components/catalog-panel";
import {
  type CatalogItem,
  rebaseDraft,
  largeTimes as big,
  largeArt,
  dailyTimes as eventSlots,
  partyTimes as parties,
  raidTimes as raids,
} from "../lib/schedule";
import AccessPanel, {api, type AccessUser} from "../components/access-panel";
import {
  Download,
  Shield,
  X,
  Check,
  CalendarDays,
  PartyPopper,
  ImagePlus,
  Clock3,
  Radio,
  MapPin,
  Sparkles,
  RefreshCw,
  Trophy,
  Link2,
  Copy,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
type Entry = {
  id: string;
  date: string;
  kind: string;
  time: string;
  name: string;
  faction1: string;
  faction2: string;
  location: string;
  radio: string;
  lane?: number;
  image?: string;
  version?: string;
};
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const clockNow = () =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const inMinutes = (m: number) =>
  m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
const shiftDate = (d: string, n: number) =>
  new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const areas: readonly MaltaArea[] = ["schedule", "raids", "rankings"];
const blank = (date: string, kind: string, time: string, lane = 0): Entry => ({
  id: crypto.randomUUID(),
  date,
  kind,
  time,
  name: "",
  faction1: "",
  faction2: "",
  location: "",
  radio: "",
  lane,
  image: "",
});
const hours = (t: string) => (t.endsWith(":00") ? t.slice(0, 2) + "H" : t.replace(":", "H"));
const longDate = (d: string) =>
  d
    ? new Intl.DateTimeFormat("pt-PT", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Europe/Lisbon",
      }).format(new Date(d + "T12:00:00Z"))
    : "";
const entryKey = (e: Entry) => e.kind + "_" + e.time + "_" + (e.lane || 0);
const LOAD_ERROR = "Não foi possível carregar a agenda. A tentar de novo…";
// Na vista pública é texto (leitores de ecrã leem o conteúdo); só quem pode editar recebe um botão.
function Cell({
  editable,
  className,
  label,
  onClick,
  children,
  ...rest
}: {
  editable: boolean;
  className: string;
  label?: string;
  onClick: () => void;
  children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "onClick">) {
  return editable ? (
    <button type="button" className={className} aria-label={label} onClick={onClick} {...rest}>
      {children}
    </button>
  ) : (
    <div className={className} {...rest}>
      {children}
    </div>
  );
}
export default function AgendaClient() {
  const [date, setDate] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [admin, setAdmin] = useState(false);
  const [edit, setEdit] = useState<Entry | null>(null);
  const [message, setMessage] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<MaltaArea>("schedule");
  const [busy, setBusy] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState("[]");
  const [user, setUser] = useState<AccessUser | null>(null),
    [saving, setSaving] = useState(false),
    [conflict, setConflict] = useState(false),
    [editError, setEditError] = useState("");
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [clock, setClock] = useState("");
  const version = useRef(""),
    lastToday = useRef("");
  const onUser = useCallback((u: AccessUser | null) => {
    setUser(u);
    if (!u) {
      setAdmin(false);
      setEdit(null);
    }
  }, []);
  const dirty = useMemo(() => JSON.stringify(entries) !== savedSnapshot, [entries, savedSnapshot]);
  const saved = useMemo(() => JSON.parse(savedSnapshot) as Entry[], [savedSnapshot]);
  const canEdit = (kind: string) => hasAccess(user, kind === "raid" ? "raids" : "events");
  const editable = (kind: string) => admin && loaded && !saving && canEdit(kind);
  // Link partilhável: ?area=raids&data=2026-12-12 abre essa área e esse dia.
  useEffect(() => {
    lastToday.current = today();
    const q = new URLSearchParams(location.search);
    const d = q.get("data") || "",
      a = q.get("area") || "";
    setDate(/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : lastToday.current);
    if (areas.includes(a as MaltaArea)) setTab(a as MaltaArea);
    setClock(clockNow());
    const t = setInterval(() => setClock(clockNow()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!date) return;
    const q = new URLSearchParams();
    if (tab !== "schedule") q.set("area", tab);
    if (date !== lastToday.current) q.set("data", date);
    const qs = q.toString();
    history.replaceState(null, "", (qs ? "?" + qs : location.pathname) + location.hash);
  }, [tab, date]);
  // À meia-noite (hora de Portugal) quem estava a ver "hoje" passa para o novo dia; quem escolheu outra data fica onde está.
  useEffect(() => {
    if (!date || dirty || edit) return;
    const t = setInterval(() => {
      const now = today();
      if (now !== lastToday.current && date === lastToday.current) {
        version.current = "";
        setLoaded(false);
        setDate(now);
      }
      lastToday.current = now;
    }, 60000);
    return () => clearInterval(t);
  }, [date, dirty, edit]);
  // O catálogo só é carregado (e só aparece) para quem gere eventos.
  const canCatalog = !!user && (!!user.owner || user.events);
  useEffect(() => {
    if (!canCatalog) return;
    api("catalog")
      .then((d) => setCatalog(d.items))
      .catch((e) => setMessage(e.message));
  }, [canCatalog]);
  // Atualização em direto: só descarrega o dia quando mudou (since) e pára com o separador escondido.
  useEffect(() => {
    if (!date || dirty) return;
    let stopped = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const d = await api(
          "agenda?date=" + date + (version.current ? "&since=" + encodeURIComponent(version.current) : ""),
        );
        if (stopped) return;
        version.current = d.version;
        if (!d.unchanged) {
          setEntries(d.entries);
          setSavedSnapshot(JSON.stringify(d.entries));
        }
        setLoaded(true);
        setMessage((m) => (m === LOAD_ERROR ? "" : m));
      } catch {
        if (!stopped) setMessage(LOAD_ERROR);
      }
    };
    void load();
    const timer = setInterval(load, 30000);
    const visible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [date, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const visibleEntries: Entry[] = admin ? entries : saved;
  const day = visibleEntries.filter((e) => e.date === date);
  const tabEntries = day.filter((e) => (tab === "raids" ? e.kind === "raid" : e.kind !== "raid"));
  const tilt = (event: React.PointerEvent<HTMLElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return;
    const el = event.currentTarget,
      rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5,
      y = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--tilt-x", -y * 7 + "deg");
    el.style.setProperty("--tilt-y", x * 9 + "deg");
    el.style.setProperty("--shine-x", (x + 0.5) * 100 + "%");
    el.style.setProperty("--shine-y", (y + 0.5) * 100 + "%");
  };
  const untilt = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--tilt-x", "0deg");
    event.currentTarget.style.setProperty("--tilt-y", "0deg");
  };
  const saveAll = async () => {
    setSaving(true);
    setConflict(false);
    try {
      const previous: Entry[] = JSON.parse(savedSnapshot);
      const changes: {entry: Entry; version?: string | null; remove?: boolean}[] = [];
      for (const e of entries) {
        const old = previous.find((x) => entryKey(x) === entryKey(e));
        // A versão é a do registo quando foi aberto: se outra pessoa o mudou entretanto, o servidor devolve conflito.
        if (JSON.stringify(old) !== JSON.stringify(e))
          changes.push({entry: e, version: e.version || old?.version || null});
      }
      for (const e of previous) {
        if (!entries.some((x) => entryKey(x) === entryKey(e)))
          changes.push({entry: e, version: e.version, remove: true});
      }
      if (!changes.length) {
        setEntries(previous);
        return;
      }
      const d = await api("agenda", {date, changes});
      version.current = d.version;
      setEntries(d.entries);
      setSavedSnapshot(JSON.stringify(d.entries));
      setMessage("Alterações guardadas e visíveis na agenda pública.");
      if (user && (user.owner || user.events))
        api("catalog")
          .then((c) => setCatalog(c.items))
          .catch(() => {});
    } catch (e) {
      const err = e as Error & {status?: number};
      if (err.status === 409) setConflict(true);
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };
  // Conflito: carrega a versão atual e reaplica o rascunho por cima, sem pisar horários que outra pessoa mudou.
  const rebase = async () => {
    setSaving(true);
    try {
      const d = await api("agenda?date=" + date);
      const base: Entry[] = JSON.parse(savedSnapshot),
        fresh: Entry[] = d.entries;
      const {entries: result, clashes: hit} = rebaseDraft(base, entries, fresh);
      const clashes = hit.map(
        (e) => hours(e.time) + (e.kind === "raid" ? " (vaga " + ((e.lane || 0) + 1) + ")" : ""),
      );
      version.current = d.version;
      setSavedSnapshot(JSON.stringify(fresh));
      setEntries(result);
      setConflict(false);
      setMessage(
        clashes.length
          ? "Agenda atualizada. Ficou a versão da outra pessoa em " +
              clashes.join(", ") +
              "; revê esses horários. O resto do teu rascunho foi mantido."
          : "Agenda atualizada e o teu rascunho foi mantido. Revê e clica em Guardar alterações.",
      );
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const find = (kind: string, time: string, lane = 0) =>
    day.find((e) => e.kind === kind && e.time === time && (e.lane || 0) === lane);
  const label = date
    ? new Intl.DateTimeFormat("pt-PT", {day: "2-digit", month: "2-digit", timeZone: "Europe/Lisbon"}).format(
        new Date(date + "T12:00:00Z"),
      )
    : "";
  const open = (kind: string, time: string, lane = 0) => {
    if (editable(kind)) {
      setEditError("");
      setEdit(find(kind, time, lane) || blank(date, kind, time, lane));
    }
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit || !canEdit(edit.kind)) return;
    // Substitui no mesmo lugar: mudar a ordem marcava o rascunho como alterado sem haver mudanças.
    const same = (x: Entry) =>
      x.id === edit.id ||
      (x.date === edit.date &&
        x.kind === edit.kind &&
        x.time === edit.time &&
        (x.lane || 0) === (edit.lane || 0));
    setEntries((old) => {
      const i = old.findIndex(same);
      return i < 0
        ? [...old, edit]
        : old.map((x, j) => (j === i ? edit : x)).filter((x, j) => j === i || !same(x));
    });
    setEdit(null);
    setMessage("Alteração preparada. Clica em Guardar alterações para concluir.");
  };
  async function upload(file?: File) {
    if (!file || !edit) return;
    setEditError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setEditError("Escolhe uma imagem PNG, JPG ou WebP.");
      return;
    }
    try {
      const img = await createImageBitmap(file);
      const c = document.createElement("canvas");
      const ratio = Math.min(1, 1400 / img.width, 1000 / img.height);
      c.width = Math.round(img.width * ratio);
      c.height = Math.round(img.height * ratio);
      const g = c.getContext("2d");
      if (g) {
        g.fillStyle = "#17151e";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
      }
      img.close();
      let quality = 0.88;
      let image = c.toDataURL("image/jpeg", quality);
      while (image.length > 650000 && quality > 0.35) {
        quality -= 0.1;
        image = c.toDataURL("image/jpeg", quality);
      }
      if (image.length > 650000) {
        setEditError("A imagem é demasiado grande. Escolhe uma imagem mais pequena.");
        return;
      }
      setEdit({...edit, image});
    } catch {
      setEditError("Não foi possível abrir a imagem.");
    }
  }
  async function exportImage(copy = false) {
    setBusy(true);
    try {
      const copied = await exportAgenda({entries: day, date, label, tab, copy});
      if (copy)
        setMessage(
          copied
            ? "Imagem copiada. Cola no Discord com Ctrl+V."
            : "Este browser não deixa copiar imagens; a imagem foi descarregada.",
        );
    } catch {
      setMessage("Não foi possível exportar a imagem. Tenta novamente.");
    } finally {
      setBusy(false);
    }
  }
  const changeDate = (d: string) => {
    if (!d || d === date) return;
    if (dirty) {
      setMessage("Guarda ou descarta o rascunho antes de mudar de dia.");
      return;
    }
    setLoaded(false);
    version.current = "";
    setDate(d);
  };
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        location.origin + location.pathname + location.search + "#malta-content",
      );
      setMessage("Link copiado. Quem o abrir vê esta área e este dia.");
    } catch {
      setMessage("Não foi possível copiar o link.");
    }
  }
  // Agora / a seguir: só no dia de hoje, pela hora de Portugal. Um horário conta como "agora" durante 60 minutos.
  const isToday = !!date && !!clock && date === today();
  const nextOf = (kind: string, times: readonly string[]) =>
    isToday ? times.find((t) => t > clock && day.some((e) => e.kind === kind && e.time === t)) : undefined;
  const phase = (time: string, has: boolean, next?: string) => {
    if (!isToday || !loaded) return "";
    if (time === next) return "next";
    const d = mins(clock) - mins(time);
    return d < 0 ? "" : d < 60 && has ? "now" : "past";
  };
  const badge = (p: string, time: string) =>
    p === "now" ? (
      <span className="live-badge now">Agora</span>
    ) : p === "next" && mins(time) - mins(clock) <= 180 ? (
      <span className="live-badge next">A seguir · em {inMinutes(mins(time) - mins(clock))}</span>
    ) : null;
  const upcoming = isToday
    ? tabEntries.filter((e) => e.time > clock).sort((a, b) => a.time.localeCompare(b.time))[0]
    : undefined;
  const raidRows = !admin && loaded ? raids.filter((t) => find("raid", t) || find("raid", t, 1)) : raids;
  const factionNames = [
    ...new Set([
      ...warStarterRanking.map((r) => r.faction),
      ...entries.flatMap((e) => [e.faction1, e.faction2]),
    ]),
  ].filter(Boolean);
  const pending = !loaded && <span className="loading-text">A carregar…</span>;
  const isNew = !!edit && !entries.some((e) => e.id === edit.id);
  return (
    <main data-area={tab} className={"poster-app immersive-site " + (admin ? "editing" : "public-view")}>
      <a className="world-skip" href="#malta-content">
        Ir para o conteúdo
      </a>
      <header>
        <Link className="wordmark" href="/" aria-label="Malta Roleplay, início">
          <img src="/malta-symbol.webp" width="128" height="128" alt="" />
          <span className="brand-type">
            MALTA<small>ROLEPLAY</small>
          </span>
        </Link>
        <nav aria-label="Secções">
          {(
            [
              ["schedule", "Cronograma", <CalendarDays key="i" size={17} />],
              ["raids", "Assaltos", <Shield key="i" size={17} />],
              ["rankings", "ORGs", <Trophy key="i" size={17} />],
              ["staff", "Staff", <Shield key="i" size={17} />],
            ] as const
          ).map(([id, name, icon]) => (
            <button
              key={id}
              className={tab === id ? "tab-active" : ""}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                if (dirty) {
                  setMessage("Guarda ou descarta o rascunho antes de mudar de área.");
                  return;
                }
                setTab(id);
              }}
            >
              {icon}
              {name}
            </button>
          ))}
        </nav>
        <AccessPanel user={user} onUser={onUser} editing={admin} onEditing={setAdmin} dirty={dirty} />
      </header>
      <ImmersiveIntro area={tab} />
      <div className="world-ribbon" aria-hidden="true">
        <div>
          {Array.from({length: 4}, (_, i) => (
            <span key={i}>
              MALTA ROLEPLAY <b>✳</b> {maltaWorlds[tab].trail} <b>✳</b>
            </span>
          ))}
        </div>
      </div>
      <div className="world-data" id="malta-content" tabIndex={-1}>
        <div className="world-content-label">
          <span>O TEU PRÓXIMO CAPÍTULO</span>
          <strong>{maltaWorlds[tab].label}</strong>
          <span>HORA DE PORTUGAL</span>
        </div>

        {tab === "staff" ? (
          <StaffPanel user={user} editing={admin} />
        ) : tab === "rankings" ? (
          <RankingsPanel user={user} editing={admin} />
        ) : (
          <>
            <section className="poster-toolbar">
              <div className="agenda-intro">
                <span className="eyebrow">A TUA AGENDA</span>
                <h2>{tab === "schedule" ? "O que acontece na Malta." : "Encontra o teu confronto."}</h2>
              </div>
              <div className="toolbar-controls">
                <div className="day-nav" role="group" aria-label="Mudar de dia">
                  <button
                    type="button"
                    className="discard"
                    aria-label="Dia anterior"
                    disabled={!date}
                    onClick={() => changeDate(shiftDate(date, -1))}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className="discard"
                    disabled={!date || isToday}
                    onClick={() => changeDate(today())}
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    className="discard"
                    aria-label="Dia seguinte"
                    disabled={!date}
                    onClick={() => changeDate(shiftDate(date, 1))}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
                <label className="date-control">
                  <CalendarDays size={18} />
                  <input
                    aria-label="Selecionar data"
                    type="date"
                    value={date}
                    onChange={(e) => changeDate(e.target.value)}
                  />
                </label>
                <button type="button" className="discard" onClick={copyLink} disabled={!date}>
                  <Link2 size={17} />
                  Copiar link
                </button>
                <button
                  type="button"
                  className="discard"
                  onClick={() => exportImage(true)}
                  disabled={busy || !date || !loaded}
                >
                  <Copy size={17} />
                  Copiar imagem
                </button>
                <button
                  className={admin ? "primary" : "discard"}
                  onClick={() => exportImage()}
                  disabled={busy || !date || !loaded}
                >
                  <Download size={18} />
                  {busy ? "A exportar…" : "Exportar imagem"}
                  <span className="resolution-badge">FULL HD</span>
                </button>
              </div>
            </section>
            {message && (
              <div className="notice" role="status">
                {message}
                {conflict && (
                  <button className="primary" onClick={rebase} disabled={saving}>
                    <RefreshCw size={16} />
                    Atualizar e manter as minhas alterações
                  </button>
                )}
                <button
                  aria-label="Fechar aviso"
                  onClick={() => {
                    setMessage("");
                    setConflict(false);
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {admin && (
              <div className="editor-banner">
                <div>
                  <strong>Área de edição</strong>
                  <p>{user ? accessSummary(user) : ""}. As alterações ficam públicas ao guardar.</p>
                </div>
                <div className="editor-save">
                  <span className={dirty ? "unsaved" : "saved"}>
                    {dirty ? "Alterações por guardar" : "Tudo guardado"}
                  </span>
                  <button className="primary" onClick={saveAll} disabled={!dirty || !loaded || saving}>
                    <Check size={18} />
                    {saving ? "A guardar…" : "Guardar alterações"}
                  </button>
                  {dirty && (
                    <button
                      className="discard"
                      onClick={() => {
                        if (!window.confirm("Descartar todas as alterações por guardar?")) return;
                        setEntries(JSON.parse(savedSnapshot));
                        setConflict(false);
                        setMessage("Rascunho descartado. A agenda guardada foi mantida.");
                      }}
                    >
                      Descartar rascunho
                    </button>
                  )}
                </div>
              </div>
            )}
            {admin && tab === "schedule" && canEdit("event") && (
              <CatalogPanel
                entries={entries}
                catalog={catalog}
                date={date}
                onCatalog={setCatalog}
                onSuggest={setEntries}
                onMessage={setMessage}
                disabled={!loaded || saving}
              />
            )}
            {!admin && upcoming && (
              <p className="up-next">
                <Clock3 size={16} aria-hidden="true" />
                <span>
                  A seguir:{" "}
                  <strong>
                    {upcoming.kind === "raid"
                      ? upcoming.faction1 + " vs " + upcoming.faction2
                      : upcoming.name}
                  </strong>{" "}
                  às {hours(upcoming.time)} · em {inMinutes(mins(upcoming.time) - mins(clock))}
                </span>
              </p>
            )}
            {!admin && loaded && tabEntries.length === 0 && (
              <div className="empty-agenda" role="status">
                Ainda não há {tab === "schedule" ? "eventos" : "assaltos"} anunciados para este dia.
              </div>
            )}
            <section
              className={
                "poster " +
                (tab === "raids" ? "confrontations" : "") +
                (tab === "raids" && raidRows.length === 0 ? " poster-empty" : "")
              }
              aria-busy={!loaded}
            >
              <div className="poster-heading">
                <div>
                  <span className="section-kicker">
                    {tab === "schedule" ? "PROGRAMAÇÃO DIÁRIA" : "CRONOGRAMA DE CONFRONTOS"}
                  </span>
                  <h2>{tab === "schedule" ? "Agenda da cidade" : "Agenda de assaltos"}</h2>
                </div>
                <div className="poster-date">
                  <CalendarDays size={18} />
                  <span>{label}</span>
                  <small>HORA DE PORTUGAL</small>
                </div>
              </div>
              {tab === "schedule" ? (
                <>
                  <div className="section-heading">
                    <div>
                      <span className="section-symbol">
                        <Sparkles size={18} />
                      </span>
                      <h3 className="large-title">Eventos grandes</h3>
                    </div>
                    <span className="section-caption">Quatro momentos. Uma cidade.</span>
                  </div>
                  <div className="big-grid">
                    {big.map((time) => {
                      const e = find("event", time);
                      const can = editable("event");
                      const p = phase(time, !!e, nextOf("event", big));
                      return (
                        <Cell
                          key={time}
                          editable={can}
                          className={"big-card " + (!can ? "readonly" : "") + (p ? " is-" + p : "")}
                          onPointerMove={tilt}
                          onPointerLeave={untilt}
                          label={
                            (e ? "Editar evento das " : "Adicionar evento às ") +
                            hours(time) +
                            (e ? ": " + e.name : "")
                          }
                          onClick={() => open("event", time)}
                        >
                          {e?.image ? (
                            <img className="event-image" src={e.image} alt={e.name} />
                          ) : (
                            loaded && (
                              <img
                                className={"event-image" + (e ? "" : " idle")}
                                src={largeArt[time]}
                                alt=""
                                decoding="async"
                              />
                            )
                          )}
                          {!e?.image && (!e || !loaded) && (
                            <div className="image-placeholder">
                              {!loaded ? (
                                pending
                              ) : can ? (
                                <>
                                  <ImagePlus size={30} />
                                  <span>Carregar imagem</span>
                                </>
                              ) : (
                                <>
                                  <CalendarDays size={28} />
                                  <span>Por anunciar</span>
                                  <small>Em breve, mais uma história.</small>
                                </>
                              )}
                            </div>
                          )}
                          <div className="card-shade" />
                          <time>
                            <Clock3 size={14} aria-hidden="true" />
                            {hours(time)}
                          </time>
                          {badge(p, time)}
                          <h4>{e?.name || ""}</h4>
                          {can && (
                            <span className="edit-card">{e ? "Editar evento" : "Adicionar evento"}</span>
                          )}
                        </Cell>
                      );
                    })}
                  </div>
                  <div className="daily-columns">
                    {[
                      {kind: "event", title: "EVENTOS DIÁRIOS", times: eventSlots, icon: <CalendarDays />},
                      {kind: "party", title: "FESTAS", times: parties, icon: <PartyPopper />},
                    ].map((section) => (
                      <section className="daily-section" key={section.kind}>
                        <div className="daily-heading">
                          <span className="section-symbol">{section.icon}</span>
                          <div>
                            <h3>{section.title}</h3>
                            <p>
                              {section.kind === "party"
                                ? "O ponto de encontro da tua noite."
                                : "Há sempre uma nova forma de jogar."}
                            </p>
                          </div>
                          <span className="daily-count">{section.times.length} horários</span>
                        </div>
                        {section.times.map((time) => {
                          const e = find(section.kind, time);
                          const can = editable(section.kind);
                          const p = phase(time, !!e, nextOf(section.kind, section.times));
                          return (
                            <Cell
                              editable={can}
                              className={"daily-row" + (p ? " is-" + p : "")}
                              key={time}
                              label={
                                (e ? "Editar " : "Adicionar ") +
                                (section.kind === "party" ? "festa" : "evento") +
                                " das " +
                                hours(time) +
                                (e ? ": " + e.name : "")
                              }
                              onClick={() => open(section.kind, time)}
                            >
                              <time>{hours(time)}</time>
                              <span className={"entry-name " + (!e ? "unfilled" : "")}>
                                {!loaded
                                  ? pending
                                  : e?.name ||
                                    (can
                                      ? section.kind === "party"
                                        ? "+ Adicionar festa"
                                        : "+ Adicionar evento"
                                      : "")}
                              </span>
                              {badge(p, time)}
                              {can && (
                                <span className="row-action" aria-hidden="true">
                                  {e ? "Editar" : "Adicionar"}
                                </span>
                              )}
                            </Cell>
                          );
                        })}
                      </section>
                    ))}
                  </div>
                </>
              ) : (
                raidRows.length > 0 && (
                  <div className="confrontation-table">
                    <div className="confrontation-columns" aria-hidden="true">
                      <span>HORÁRIO</span>
                      <span>CONFRONTO 01</span>
                      <span>CONFRONTO 02</span>
                    </div>
                    {raidRows.map((time) => {
                      const p = phase(
                        time,
                        !!(find("raid", time) || find("raid", time, 1)),
                        nextOf("raid", raids),
                      );
                      return (
                        <div className={"confrontation-row" + (p ? " is-" + p : "")} key={time}>
                          <time>
                            {time}
                            {badge(p, time)}
                          </time>
                          {[0, 1].map((lane) => {
                            const e = find("raid", time, lane);
                            const can = editable("raid");
                            return (
                              <Cell
                                editable={can}
                                className={"confrontation-slot " + (!e ? "free" : "")}
                                key={lane}
                                onClick={() => open("raid", time, lane)}
                                label={
                                  (e ? "Editar" : "Adicionar") +
                                  " confronto às " +
                                  time +
                                  ", vaga " +
                                  (lane + 1) +
                                  (e ? ": " + e.faction1 + " contra " + e.faction2 : "")
                                }
                              >
                                {e ? (
                                  <>
                                    <h4>
                                      <span>{e.faction1}</span>
                                      <b>VS</b>
                                      <span>{e.faction2}</span>
                                    </h4>
                                    <p>
                                      <span>
                                        <MapPin size={12} aria-hidden="true" />
                                        {e.location}
                                      </span>
                                      <span>
                                        <Radio size={12} aria-hidden="true" />
                                        Rádio {e.radio}
                                      </span>
                                    </p>
                                  </>
                                ) : (
                                  <span>
                                    {!loaded
                                      ? "A carregar…"
                                      : can
                                        ? "+ Adicionar confronto"
                                        : "Horário livre"}
                                  </span>
                                )}
                              </Cell>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )
              )}
              <div className="poster-footer">
                <span>
                  <img src="/malta-symbol.webp" width="128" height="128" alt="" />
                  MALTA ROLEPLAY <b>/</b> SANTA GROUP
                </span>
                <span>
                  <Clock3 size={13} /> Hora de Portugal <b>·</b> {longDate(date)}
                </span>
              </div>
            </section>
          </>
        )}
      </div>
      <aside className="community-strip world-outro">
        <img
          className="community-art"
          src="/malta-community.webp"
          width="384"
          height="384"
          loading="lazy"
          decoding="async"
          alt="Malta — Seja gente boa!"
        />
        <div>
          <span className="eyebrow">O ESPÍRITO DA MALTA</span>
          <h2>
            Sê parte.
            <br />
            <em>Faz história.</em>
          </h2>
          <p>Uma comunidade faz-se de boas pessoas.</p>
        </div>
        <span className="community-signature">
          MALTA
          <br />
          <small>É SOBRE PESSOAS.</small>
        </span>
      </aside>
      <div className="end-wordmark" aria-hidden="true">
        MALTA
      </div>
      <footer>
        <span className="footer-brand">
          <img src="/malta-symbol.webp" width="128" height="128" alt="" />
          MALTA <small>ROLEPLAY</small>
        </span>
        <p>A tua cidade. A tua história.</p>
        <span>
          PORTUGAL <b>/</b> SANTA GROUP
        </span>
      </footer>
      {edit && (
        <Modal onClose={() => setEdit(null)} labelledBy="edit-title">
          <form className="modal" onSubmit={save}>
            <div className="modal-title">
              <h2 id="edit-title">
                {(isNew ? "Adicionar " : "Editar ") +
                  (edit.kind === "raid" ? "confronto" : edit.kind === "party" ? "festa" : "evento")}
              </h2>
              <button type="button" aria-label="Fechar" onClick={() => setEdit(null)}>
                <X />
              </button>
            </div>
            <p>
              {longDate(date)} · {hours(edit.time)}
              {edit.kind === "raid" ? " · Vaga " + ((edit.lane || 0) + 1) : ""}
            </p>
            {editError && (
              <p className="form-error" role="alert">
                {editError}
              </p>
            )}
            {(edit.kind === "raid"
              ? [
                  ["faction1", "Facção 1"],
                  ["faction2", "Facção 2"],
                  ["location", "Local"],
                  ["radio", "Rádio"],
                ]
              : [["name", edit.kind === "party" ? "Nome da festa" : "Nome do evento"]]
            ).map(([key, title], i) => (
              <label key={key}>
                {title}
                <input
                  autoFocus={i === 0}
                  required
                  list={
                    key === "name" ? "catalog-names" : key.startsWith("faction") ? "faction-names" : undefined
                  }
                  maxLength={key === "radio" ? 12 : 70}
                  value={String(edit[key as keyof Entry] || "")}
                  onChange={(e) => setEdit({...edit, [key]: e.target.value})}
                />
              </label>
            ))}
            <datalist id="faction-names">
              {factionNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <datalist id="catalog-names">
              {catalog
                .filter(
                  (c) =>
                    c.enabled &&
                    c.kind ===
                      (edit.kind === "party" ? "party" : big.includes(edit.time) ? "large" : "event"),
                )
                .map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
            </datalist>
            {edit.kind === "event" && big.includes(edit.time) && (
              <div className="upload-field">
                <label>
                  Imagem do evento grande
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => upload(e.target.files?.[0])}
                  />
                </label>
                {edit.image && (
                  <>
                    <img src={edit.image} alt="Pré-visualização" />
                    <button type="button" onClick={() => setEdit({...edit, image: ""})}>
                      Remover imagem
                    </button>
                  </>
                )}
              </div>
            )}
            <button className="primary" type="submit">
              <Check size={18} />
              Aplicar ao rascunho
            </button>
            {!isNew && (
              <button
                type="button"
                className="delete"
                onClick={() => {
                  setEntries((old) => old.filter((e) => e.id !== edit.id));
                  setEdit(null);
                }}
              >
                Remover da agenda
              </button>
            )}
          </form>
        </Modal>
      )}
    </main>
  );
}
