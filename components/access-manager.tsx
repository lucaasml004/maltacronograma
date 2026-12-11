"use client";
import {useCallback, useEffect, useState} from "react";
import {Plus, Search, Mail, Eye, EyeOff, Check, X, Users, RefreshCw} from "lucide-react";
import {api, type AccessUser} from "./access-api";
import PermissionPicker, {type PermissionSelection} from "./permission-picker";
const initialPermissions = (): PermissionSelection => ({events: true, raids: false, orgs: false});
const permissionsFor = (user: AccessUser): PermissionSelection => ({
  events: user.events,
  raids: user.raids,
  orgs: user.orgs === true,
});

export default function AccessManager() {
  const [users, setUsers] = useState<AccessUser[]>([]),
    [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false),
    [permissions, setPermissions] = useState(initialPermissions);
  const [query, setQuery] = useState(""),
    [editFor, setEditFor] = useState("");
  const [draftPermissions, setDraftPermissions] = useState(initialPermissions);
  const [resetFor, setResetFor] = useState(""),
    [newPassword, setNewPassword] = useState("");
  const refresh = useCallback(async () => {
    const data = await api("users");
    setUsers(data.users);
    setLoaded(true);
  }, []);
  useEffect(() => {
    let active = true;
    api("users")
      .then((data) => {
        if (active) {
          setUsers(data.users);
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const closeCreate = () => {
    setCreating(false);
    setEmail("");
    setPassword("");
    setShowPassword(false);
  };
  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api("users", {email, password, ...permissions});
      setStatus("Acesso criado para " + email.trim() + ".");
      closeCreate();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function update(user: AccessUser, patch: Partial<AccessUser>) {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api(
        "users",
        {uid: user.uid, ...permissionsFor(user), disabled: user.disabled, ...patch},
        "PATCH",
      );
      setStatus("Acesso de " + user.email + " atualizado.");
      setEditFor("");
      setResetFor("");
      setNewPassword("");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function resetPassword(event: React.FormEvent, user: AccessUser) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api("users/password", {uid: user.uid, password: newPassword});
      setResetFor("");
      setNewPassword("");
      setStatus("Palavra-passe alterada. Comunica-a por um canal privado.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(user: AccessUser) {
    if (!window.confirm("Apagar definitivamente o acesso de " + user.email + "?")) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await api("users/remove", {uid: user.uid});
      setStatus("Acesso removido.");
      setEditFor("");
      setResetFor("");
      setNewPassword("");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const collaborators = users.filter((user) => !user.owner);
  const visible = collaborators.filter((user) =>
    user.email.toLocaleLowerCase("pt-PT").includes(query.trim().toLocaleLowerCase("pt-PT")),
  );
  return (
    <div className="access-manager">
      <div className="access-manager-toolbar">
        <div>
          <h3>
            Equipa e acessos <span>{collaborators.length}</span>
          </h3>
          <p>Adiciona um e-mail e escolhe as áreas de edição.</p>
        </div>
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            setCreating(true);
            setPermissions(initialPermissions());
            setEditFor("");
            setResetFor("");
            setNewPassword("");
            setEmail("");
            setPassword("");
            setShowPassword(false);
            setError("");
            setStatus("");
          }}
        >
          <Plus size={18} /> Novo acesso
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
      {creating && (
        <form className="new-access-card" onSubmit={create}>
          <div className="access-card-heading">
            <div>
              <Mail size={20} />
              <h3>Novo acesso</h3>
            </div>
            <button
              type="button"
              className="icon-button"
              disabled={busy}
              aria-label="Cancelar novo acesso"
              onClick={closeCreate}
            >
              <X size={18} />
            </button>
          </div>
          <div className="access-credentials">
            <label>
              E-mail
              <input
                autoFocus
                type="email"
                autoComplete="off"
                required
                maxLength={254}
                disabled={busy}
                placeholder="nome@exemplo.pt"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Palavra-passe inicial
              <div className="password-control">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                  disabled={busy}
                  placeholder="Pelo menos 10 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={showPassword ? "Ocultar palavra-passe" : "Mostrar palavra-passe"}
                  aria-pressed={showPassword}
                  disabled={busy}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          </div>
          <PermissionPicker value={permissions} onChange={setPermissions} disabled={busy} />
          <div className="access-card-footer">
            <small>Podes selecionar mais de uma área.</small>
            <button className="primary" disabled={busy || !Object.values(permissions).some(Boolean)}>
              <Check size={17} />
              {busy ? "A criar…" : "Criar acesso"}
            </button>
          </div>
        </form>
      )}
      <div className="access-list-toolbar">
        <label className="access-search">
          <Search size={18} aria-hidden="true" />
          <input
            aria-label="Pesquisar e-mail"
            type="search"
            placeholder="Pesquisar e-mail…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          className="icon-button"
          type="button"
          disabled={busy}
          aria-label="Atualizar lista de acessos"
          onClick={() => {
            setError("");
            void refresh().catch((e) => setError(e.message));
          }}
        >
          <RefreshCw size={17} />
        </button>
      </div>
      {!loaded ? (
        <p className="access-empty" role="status">
          {error ? "Não foi possível carregar os acessos. Tenta atualizar a lista." : "A carregar acessos…"}
        </p>
      ) : visible.length === 0 ? (
        <div className="access-empty">
          <Users size={28} />
          <p>
            {query
              ? "Nenhum e-mail encontrado."
              : "Ainda não há colaboradores. Começa por criar um novo acesso."}
          </p>
        </div>
      ) : (
        <div className="access-people">
          {visible.map((user) => (
            <article key={user.uid} className="access-person" data-disabled={user.disabled}>
              <div className="access-person-row">
                <div className="access-avatar" aria-hidden="true">
                  {user.email.slice(0, 1).toUpperCase()}
                </div>
                <div className="access-person-info">
                  <strong>{user.email}</strong>
                  <div className="access-badges">
                    <span className={user.disabled ? "access-state off" : "access-state"}>
                      {user.disabled ? "Desativado" : "Ativo"}
                    </span>
                    {user.events && <span>Interação</span>}
                    {user.raids && <span>Assaltos</span>}
                    {user.orgs && <span>ORGs</span>}
                    {!user.events && !user.raids && !user.orgs && <span>Só consulta</span>}
                  </div>
                </div>
                <button
                  className="access-manage-button"
                  disabled={busy}
                  aria-expanded={editFor === user.uid}
                  onClick={() => {
                    setEditFor(editFor === user.uid ? "" : user.uid);
                    setDraftPermissions(permissionsFor(user));
                    setResetFor("");
                    setNewPassword("");
                    closeCreate();
                    setError("");
                  }}
                >
                  {editFor === user.uid ? "Fechar" : "Gerir"}
                </button>
              </div>
              {editFor === user.uid && (
                <div className="access-person-editor">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void update(user, draftPermissions);
                    }}
                  >
                    <PermissionPicker
                      value={draftPermissions}
                      onChange={setDraftPermissions}
                      disabled={busy}
                    />
                    <div className="access-card-footer">
                      <small>As alterações são aplicadas ao guardar.</small>
                      <button
                        className="primary"
                        disabled={
                          busy || JSON.stringify(draftPermissions) === JSON.stringify(permissionsFor(user))
                        }
                      >
                        <Check size={17} />
                        {busy ? "A guardar…" : "Guardar acessos"}
                      </button>
                    </div>
                  </form>
                  <details className="access-more">
                    <summary>Mais opções da conta</summary>
                    <div className="access-more-actions">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => update(user, {disabled: !user.disabled})}
                      >
                        {user.disabled ? "Reativar acesso" : "Desativar acesso"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-expanded={resetFor === user.uid}
                        onClick={() => {
                          setResetFor(resetFor === user.uid ? "" : user.uid);
                          setNewPassword("");
                        }}
                      >
                        Alterar palavra-passe
                      </button>
                      <button
                        type="button"
                        className="access-remove"
                        disabled={busy}
                        onClick={() => remove(user)}
                      >
                        Apagar acesso
                      </button>
                    </div>
                    {resetFor === user.uid && (
                      <form className="access-reset-form" onSubmit={(e) => resetPassword(e, user)}>
                        <label>
                          Nova palavra-passe
                          <input
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={10}
                            maxLength={128}
                            disabled={busy}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                          />
                        </label>
                        <button className="primary" disabled={busy}>
                          Guardar palavra-passe
                        </button>
                      </form>
                    )}
                  </details>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
