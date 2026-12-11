"use client";
import {useEffect, useState} from "react";
import {Shield, X, LogOut, Users, Mail, Eye, EyeOff} from "lucide-react";
import Modal from "./modal";
import AccessManager from "./access-manager";
import {accessSummary} from "../lib/permissions";
import {api, type AccessUser} from "./access-api";
export {api} from "./access-api";
export type {AccessUser, ApiData} from "./access-api";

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
  const [defaultEmail, setDefaultEmail] = useState("");
  const [show, setShow] = useState(false),
    [setup, setSetup] = useState(false),
    [manage, setManage] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    api("me")
      .then((data) => {
        onUser(data.user);
        setSetup(data.setup);
        if (data.setupEmail) {
          setDefaultEmail(data.setupEmail);
          setEmail(data.setupEmail);
        }
      })
      .catch((e) => setError(e.message));
  }, [onUser]);
  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api(setup ? "setup" : "login", {email, password});
      onUser(data.user);
      setPassword("");
      setShowPassword(false);
      setShow(false);
      setSetup(false);
      onEditing(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (dirty) {
      setError("Guarda ou descarta o rascunho antes de terminar a sessão.");
      setShow(true);
      return;
    }
    setBusy(true);
    setError("");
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
  }
  function openAccount() {
    setManage(user?.owner === true);
    setShow(true);
    setError("");
    setPassword("");
    setShowPassword(false);
    if (!user) setEmail(defaultEmail);
  }
  function close() {
    setShow(false);
    setPassword("");
    setShowPassword(false);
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
            <button className="account-button" onClick={openAccount}>
              <Users size={16} />
              {user.owner ? "Gerir acessos" : "A minha conta"}
            </button>
          </>
        ) : (
          <button className="admin" onClick={openAccount}>
            <Shield size={16} />
            {setup ? "Configurar conta principal" : "Entrar"}
          </button>
        )}
      </div>
      {show && (
        <Modal onClose={close} labelledBy="access-title">
          <section
            className={
              "modal access-modal access-panel-modern " + (manage && user?.owner ? "manage-modal" : "")
            }
          >
            <div className="modal-title access-panel-title">
              <div>
                <span className="access-title-icon">
                  {user?.owner ? <Users size={22} /> : <Shield size={22} />}
                </span>
                <div>
                  <h2 id="access-title">
                    {user
                      ? manage
                        ? "Gerir acessos"
                        : "A minha conta"
                      : setup
                        ? "Criar conta principal"
                        : "Entrar na Malta"}
                  </h2>
                  <p>
                    {user
                      ? user.owner
                        ? "Só tu decides quem edita cada área."
                        : "Consulta os acessos atribuídos à tua conta."
                      : "Entra com o teu e-mail de acesso."}
                  </p>
                </div>
              </div>
              <button type="button" className="icon-button" aria-label="Fechar" onClick={close}>
                <X size={20} />
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {!user ? (
              <form onSubmit={login} className="access-login-form">
                {setup && (
                  <p className="access-description">
                    Define a palavra-passe da conta principal. A configuração inicial está disponível apenas
                    no localhost.
                  </p>
                )}
                <label>
                  E-mail
                  <div className="access-login-email">
                    <Mail size={18} aria-hidden="true" />
                    <input
                      autoFocus
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </label>
                <label>
                  Palavra-passe
                  <div className="password-control">
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete={setup ? "new-password" : "current-password"}
                      required
                      minLength={setup ? 10 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={showPassword ? "Ocultar palavra-passe" : "Mostrar palavra-passe"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
                <button className="primary full-width" disabled={busy}>
                  {busy ? "A entrar…" : setup ? "Criar conta principal" : "Entrar"}
                </button>
              </form>
            ) : (
              <>
                <div className="access-current-account">
                  <span className="access-avatar" aria-hidden="true">
                    {user.email.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <strong>{user.email}</strong>
                    <p>{accessSummary(user)}</p>
                  </div>
                </div>
                {manage && user.owner && <AccessManager key={user.uid} />}
                <button className="delete access-logout" onClick={logout} disabled={busy}>
                  <LogOut size={17} /> Terminar sessão
                </button>
              </>
            )}
          </section>
        </Modal>
      )}
    </>
  );
}
