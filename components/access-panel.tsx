"use client";
import {useEffect, useState} from "react";
import {Shield, X, LogOut, Users} from "lucide-react";
import Modal from "./modal";
import type {AgendaEntry, CatalogItem} from "../lib/schedule";
import {accessAreas, accessSummary} from "../lib/permissions";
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
export default function AccessPanel({
  user,
  onUser,
  editing,
  onEditing,
  dirty,
}: {
  user: AccessUser | null;
  onUser: (user: AccessUser | null) => void;
  editing: boolean;
  onEditing: (value: boolean) => void;
  dirty: boolean;
}) {
  const [defaultEmail, setDefaultEmail] = useState(""),
    [show, setShow] = useState(false),
    [setup, setSetup] = useState(false),
    [manage, setManage] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [events, setEvents] = useState(true),
    [raids, setRaids] = useState(false),
    [orgs, setOrgs] = useState(false),
    [users, setUsers] = useState<AccessUser[]>([]),
    [resetFor, setResetFor] = useState(""),
    [newPassword, setNewPassword] = useState("");
  useEffect(() => {
    api("me")
      .then((d) => {
        onUser(d.user);
        setSetup(d.setup);
        if (d.setupEmail) {
          setDefaultEmail(d.setupEmail);
          setEmail(d.setupEmail);
        }
      })
      .catch((e) => setError(e.message));
  }, [onUser]);
  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api(setup ? "setup" : "login", {email, password});
      onUser(d.user);
      setPassword("");
      setShow(false);
      setSetup(false);
      onEditing(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const list = async () => {
    setBusy(true);
    setError("");
    try {
      const d = await api("users");
      setUsers(d.users);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api("users", {email, password, events, raids, orgs});
      setEmail("");
      setPassword("");
      setStatus("Conta criada. Já pode iniciar sessão com os acessos atribuídos.");
      const d = await api("users");
      setUsers(d.users);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const update = async (u: AccessUser, patch: Partial<AccessUser>) => {
    setBusy(true);
    setError("");
    try {
      await api(
        "users",
        {uid: u.uid, events: u.events, raids: u.raids, orgs: u.orgs === true, disabled: u.disabled, ...patch},
        "PATCH",
      );
      const d = await api("users");
      setUsers(d.users);
      setStatus("Acessos atualizados.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const resetPassword = async (u: AccessUser) => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api("users/password", {uid: u.uid, password: newPassword});
      setResetFor("");
      setNewPassword("");
      setStatus("Palavra-passe de " + u.email + " alterada. Comunica-a por um canal privado.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (u: AccessUser) => {
    if (!window.confirm("Apagar a conta " + u.email + "? Não é possível desfazer.")) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api("users/remove", {uid: u.uid});
      const d = await api("users");
      setUsers(d.users);
      setStatus("Conta " + u.email + " apagada.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const logout = async () => {
    if (dirty) {
      setError("Guarda ou descarta o rascunho antes de terminar a sessão.");
      setShow(true);
      return;
    }
    setBusy(true);
    try {
      await api("logout", {});
      onUser(null);
      onEditing(false);
      setManage(false);
      setShow(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  function openLogin() {
    setEmail(defaultEmail);
    setPassword("");
    setError("");
    setStatus("");
    setShow(true);
  }
  return (
    <>
      <div className="account-controls">
        {user ? (
          <>
            <button className={editing ? "admin selected" : "admin"} onClick={() => onEditing(!editing)}>
              <Shield size={16} />
              {editing ? "Ver como visitante" : "Modo de edição"}
            </button>
            <button
              className="account-button"
              onClick={() => {
                setShow(true);
                setManage(false);
                setError("");
                setStatus("");
              }}
              aria-label={(user.owner ? "Admin principal" : "A minha conta") + ": abrir conta"}
            >
              {user.owner ? "Admin principal" : "A minha conta"}
            </button>
          </>
        ) : (
          <button className="admin" onClick={openLogin}>
            <Shield size={16} />
            {setup ? "Configurar conta principal" : "Login de administrador"}
          </button>
        )}
      </div>
      {show && (
        <Modal
          onClose={() => {
            setShow(false);
            setPassword("");
          }}
          labelledBy="access-title"
        >
          <section className={"modal access-modal " + (manage ? "manage-modal" : "")}>
            <div className="modal-title">
              <h2 id="access-title">
                {user
                  ? manage
                    ? "Gestão de acessos"
                    : "A minha conta"
                  : setup
                    ? "Criar conta principal"
                    : "Login de administrador"}
              </h2>
              <button
                aria-label="Fechar"
                onClick={() => {
                  setShow(false);
                  setPassword("");
                }}
              >
                <X />
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {status && (
              <p className="form-success" role="status">
                {status}
              </p>
            )}
            {!user ? (
              <form onSubmit={login}>
                <p className="access-description">
                  {setup
                    ? "Define a palavra-passe da tua conta principal. Esta configuração inicial só está disponível no localhost."
                    : "Usa o e-mail e a palavra-passe atribuídos pelo administrador principal."}
                </p>
                <label>
                  E-mail
                  <input
                    autoFocus
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Palavra-passe
                  <input
                    type="password"
                    autoComplete={setup ? "new-password" : "current-password"}
                    required
                    minLength={setup ? 10 : 1}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <button className="primary full-width" disabled={busy}>
                  {busy ? "A entrar…" : setup ? "Criar conta principal" : "Iniciar sessão"}
                </button>
              </form>
            ) : (
              <>
                <p className="signed-email">{user.email}</p>
                <p className="access-description">
                  {accessSummary(user)}
                </p>
                {user.owner && !manage && (
                  <button
                    className="primary full-width"
                    onClick={() => {
                      setManage(true);
                      setEmail("");
                      setPassword("");
                      void list();
                    }}
                  >
                    <Users size={18} />
                    Gerir acessos
                  </button>
                )}
                {manage && user.owner && (
                  <>
                    <form onSubmit={create} className="create-user">
                      <h3>Criar acesso</h3>
                      <p className="access-description">O principal gere contas. Cada colaborador só pode editar as áreas atribuídas ao seu e-mail. ORGs gere facções e guerras; Assaltos gere o seu cronograma e ranking.</p>
                      <label>
                        E-mail
                        <input
                          type="email"
                          required
                          autoComplete="off"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </label>
                      <label>
                        Palavra-passe inicial
                        <input
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={10}
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <small>Mínimo de 10 caracteres.</small>
                      </label>
                      <div className="permission-options">
                        <label>
                          <input
                            type="checkbox"
                            checked={events}
                            onChange={(e) => setEvents(e.target.checked)}
                          />
                          Interação · eventos e festas
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={raids}
                            onChange={(e) => setRaids(e.target.checked)}
                          />
                          Assaltos · cronograma e ranking
                        </label>
                        <label>
                          <input type="checkbox" checked={orgs} onChange={(e) => setOrgs(e.target.checked)} />
                          ORGs · facções e guerras
                        </label>
                      </div>
                      <button className="primary full-width" disabled={busy || (!events && !raids && !orgs)}>
                        {busy ? "A guardar…" : "Criar conta"}
                      </button>
                    </form>
                    <div className="user-list">
                      <h3>Contas autorizadas</h3>
                      {users.length === 0 && <p>Ainda não há outras contas.</p>}
                      {users.map((u) => (
                        <article className="user-item" key={u.uid}>
                          <strong>{u.email}</strong>
                          {u.owner ? (
                            <span>Administrador principal</span>
                          ) : (
                            <>
                              <div className="permission-options">
                                {accessAreas.map(({key, label}) => (
                                  <label key={key}>
                                    <input type="checkbox" disabled={busy} checked={u[key] === true}
                                      onChange={(e) => update(u, {[key]: e.target.checked})} />
                                    {label}
                                  </label>
                                ))}
                              </div>
                              <button
                                className={u.disabled ? "restore-user" : "disable-user"}
                                disabled={busy}
                                onClick={() => update(u, {disabled: !u.disabled})}
                              >
                                {u.disabled ? "Reativar conta" : "Desativar conta"}
                              </button>
                              <span>{u.disabled ? "Desativada" : "Ativa"}</span>
                              <div className="user-actions">
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-expanded={resetFor === u.uid}
                                  onClick={() => {
                                    setResetFor(resetFor === u.uid ? "" : u.uid);
                                    setNewPassword("");
                                  }}
                                >
                                  Nova palavra-passe
                                </button>
                                <button
                                  type="button"
                                  className="disable-user"
                                  disabled={busy}
                                  onClick={() => remove(u)}
                                >
                                  Apagar conta
                                </button>
                              </div>
                              {resetFor === u.uid && (
                                <form
                                  className="reset-password"
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    void resetPassword(u);
                                  }}
                                >
                                  <label>
                                    Nova palavra-passe para {u.email}
                                    <input
                                      type="password"
                                      autoComplete="new-password"
                                      required
                                      minLength={10}
                                      maxLength={128}
                                      autoFocus
                                      value={newPassword}
                                      onChange={(e) => setNewPassword(e.target.value)}
                                    />
                                  </label>
                                  <button className="primary" disabled={busy}>
                                    Guardar
                                  </button>
                                </form>
                              )}
                            </>
                          )}
                        </article>
                      ))}
                    </div>
                  </>
                )}
                <button className="delete" onClick={logout} disabled={busy}>
                  <LogOut size={17} />
                  Terminar sessão
                </button>
              </>
            )}
          </section>
        </Modal>
      )}
    </>
  );
}

