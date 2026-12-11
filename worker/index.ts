import handler from "vinext/server/fetch-handler";

// Cabeçalhos de segurança em todas as respostas (clickjacking, sniffing, referrer, HTTPS).
const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
function secure(response: Response) {
  const res = new Response(response.body, response);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "same-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  // Em dev o Vite injeta scripts e websockets próprios; a CSP e o HSTS só valem na build.
  if (!import.meta.env.DEV) {
    res.headers.set("Content-Security-Policy", CSP);
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return res;
}

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    return handler.fetch(request, env, ctx).then(secure);
  },
};

export default worker;
