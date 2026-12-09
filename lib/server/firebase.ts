import {env} from "cloudflare:workers";
import {Buffer} from "node:buffer";

type Account = {project_id: string; client_email: string; private_key: string};
export type Profile = {
  uid: string;
  email: string;
  events: boolean;
  raids: boolean;
  disabled: boolean;
  owner?: boolean;
};
import {ApiError} from "./errors";
export {ApiError};
const vars = () => env as unknown as Record<string, string>;
export const setting = (key: string) => vars()[key] || "";
let oauth: {token: string; until: number} | undefined;
export function account(): Account {
  const encoded = setting("FIREBASE_SERVICE_ACCOUNT_BASE64");
  const raw = encoded ? Buffer.from(encoded, "base64").toString("utf8") : setting("FIREBASE_SERVICE_ACCOUNT");
  if (!raw) throw new ApiError(503, "Firebase ainda não configurado no servidor.");
  return JSON.parse(raw);
}
export const project = () => account().project_id;
const base64 = (value: unknown) =>
  Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
export async function accessToken() {
  if (oauth && oauth.until > Date.now()) return oauth.token;
  const a = account(),
    now = Math.floor(Date.now() / 1000);
  const input =
    base64({alg: "RS256", typ: "JWT"}) +
    "." +
    base64({
      iss: a.client_email,
      scope: "https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/firebase",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    });
  const key = await crypto.subtle.importKey(
    "pkcs8",
    Buffer.from(a.private_key.replace(/-----[^-]+-----|\s/g, ""), "base64"),
    {name: "RSASSA-PKCS1-v1_5", hash: "SHA-256"},
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(input));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: input + "." + Buffer.from(signature).toString("base64url"),
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await r.json()) as {access_token?: string; expires_in: number};
  if (!r.ok || !data.access_token)
    throw new ApiError(503, "Não foi possível autenticar o servidor no Firebase.");
  oauth = {token: data.access_token, until: Date.now() + (data.expires_in - 120) * 1000};
  return oauth.token;
}
export async function google(url: string, method = "GET", body?: unknown, optional = false): Promise<any> {
  const r = await fetch(url, {
    method,
    headers: {Authorization: "Bearer " + (await accessToken()), "Content-Type": "application/json"},
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await r.json()) as any;
  if (optional && r.status === 404) return null;
  if (!r.ok) {
    if (
      (r.status === 400 && /stored version.*required base version/i.test(data.error?.message || "")) ||
      [409, 412].includes(r.status) ||
      ["ABORTED", "FAILED_PRECONDITION", "ALREADY_EXISTS"].includes(data.error?.status)
    )
      throw new ApiError(409, "A agenda foi alterada por outra pessoa. Recarrega os dados antes de guardar.");
    if (data.error?.message?.includes("EMAIL_EXISTS"))
      throw new ApiError(409, "Já existe uma conta com este e-mail.");
    if (data.error?.message?.includes("CONFIGURATION_NOT_FOUND"))
      throw new ApiError(
        503,
        "Ativa o Firebase Authentication e o método E-mail/palavra-passe no Firebase Console.",
      );
    throw new ApiError(503, "O Firebase não permitiu esta operação. Verifica a configuração do serviço.");
  }
  return data;
}
export const docRoot = () => `projects/${project()}/databases/(default)/documents`;
export const docUrl = (path: string) => "https://firestore.googleapis.com/v1/" + docRoot() + "/" + path;
export async function readDoc(path: string) {
  const d = await google(docUrl(path), "GET", undefined, true);
  return d ? {value: JSON.parse(d.fields.json.stringValue), version: d.updateTime} : null;
}
export function writeDoc(path: string, value: unknown, version?: string | null) {
  return {
    update: {name: docRoot() + "/" + path, fields: {json: {stringValue: JSON.stringify(value)}}},
    ...(version === undefined ? {} : {currentDocument: version ? {updateTime: version} : {exists: false}}),
  };
}
export async function commit(writes: unknown[]) {
  if (writes.length)
    await google("https://firestore.googleapis.com/v1/" + docRoot() + ":commit", "POST", {writes});
}
export async function listDocs(collection: string) {
  const docs: any[] = [];
  let token = "";
  do {
    const d = await google(
      docUrl(collection) + "?pageSize=1000" + (token ? "&pageToken=" + encodeURIComponent(token) : ""),
    );
    docs.push(...(d.documents || []));
    token = d.nextPageToken || "";
  } while (token && docs.length < 20000);
  return docs.map((x: any) => ({value: JSON.parse(x.fields.json.stringValue), version: x.updateTime}));
}
export async function authRequest(action: string, body: unknown) {
  const key = setting("FIREBASE_API_KEY");
  if (!key) throw new ApiError(503, "Configuração do login em falta.");
  const r = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:" + action + "?key=" + encodeURIComponent(key),
    {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    },
  );
  const d = (await r.json()) as any;
  if (!r.ok) {
    if (
      d.error?.message?.includes("CONFIGURATION_NOT_FOUND") ||
      d.error?.message?.includes("OPERATION_NOT_ALLOWED")
    )
      throw new ApiError(503, "Ativa E-mail/palavra-passe no Firebase Authentication.");
    throw new ApiError(401, "E-mail ou palavra-passe inválidos, ou conta desativada.");
  }
  return d;
}
export async function createAuth(email: string, password: string) {
  return google("https://identitytoolkit.googleapis.com/v1/projects/" + project() + "/accounts", "POST", {
    email,
    password,
  });
}
export async function adminAuth(action: string, body: unknown) {
  return google(
    "https://identitytoolkit.googleapis.com/v1/projects/" + project() + "/accounts:" + action,
    "POST",
    body,
  );
}
export function cookies(req: Request) {
  return Object.fromEntries(
    (req.headers.get("cookie") || "")
      .split(";")
      .filter(Boolean)
      .map((p) => {
        const i = p.indexOf("=");
        return [p.slice(0, i).trim(), p.slice(i + 1)];
      }),
  );
}
export async function profileFor(uid: string): Promise<Profile> {
  const [p, owner] = await Promise.all([readDoc("users/" + uid), readDoc("system/owner")]);
  if (!p || p.value.disabled) throw new ApiError(403, "Esta conta não tem acesso à administração.");
  return {...p.value, uid, owner: owner?.value.uid === uid};
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) throw new ApiError(403, "Origem do pedido inválida.");
}
export function localSetup(req: Request) {
  return (
    (import.meta.env.DEV || setting("FIREBASE_LOCAL_SETUP") === "true") &&
    ["localhost", "127.0.0.1"].includes(new URL(req.url).hostname) &&
    !!setting("FIREBASE_OWNER_EMAIL")
  );
}
export async function setupAvailable(req: Request) {
  return localSetup(req) && !(await readDoc("system/owner"));
}
export type Session = {user: Profile; tokens?: {idToken: string; refreshToken: string}};
export async function session(req: Request): Promise<Session> {
  const c = cookies(req);
  let token = c.malta_id,
    tokens: Session["tokens"];
  if (!token && !c.malta_refresh) throw new ApiError(401, "Inicia sessão para continuar.");
  let data: any;
  try {
    if (!token) throw Error();
    data = await authRequest("lookup", {idToken: token});
  } catch {
    if (!c.malta_refresh) throw new ApiError(401, "A sessão expirou. Inicia sessão novamente.");
    const r = await fetch(
      "https://securetoken.googleapis.com/v1/token?key=" + encodeURIComponent(setting("FIREBASE_API_KEY")),
      {
        method: "POST",
        headers: {"Content-Type": "application/x-www-form-urlencoded"},
        body: new URLSearchParams({grant_type: "refresh_token", refresh_token: c.malta_refresh}),
        signal: AbortSignal.timeout(15000),
      },
    );
    const d = (await r.json()) as any;
    if (!r.ok) throw new ApiError(401, "A sessão expirou. Inicia sessão novamente.");
    tokens = {idToken: d.id_token, refreshToken: d.refresh_token};
    data = await authRequest("lookup", {idToken: d.id_token});
  }
  const user = data.users?.[0];
  if (!user || user.disabled) throw new ApiError(401, "Conta desativada.");
  return {user: await profileFor(user.localId), tokens};
}
export function response(req: Request, data: unknown, status = 200, tokens?: Session["tokens"] | null) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const u = new URL(req.url);
  const secure =
    u.protocol === "https:" || !["localhost", "127.0.0.1"].includes(u.hostname) ? "; Secure" : "";
  if (tokens !== undefined) {
    for (const [name, value, maxAge] of [
      ["malta_id", tokens?.idToken || "", tokens ? 3600 : 0],
      ["malta_refresh", tokens?.refreshToken || "", tokens ? 604800 : 0],
    ])
      headers.append(
        "Set-Cookie",
        `${name}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`,
      );
  }
  return new Response(JSON.stringify(data), {status, headers});
}
