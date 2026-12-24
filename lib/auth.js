import crypto from "node:crypto";

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });

export function safeEqual(a = "", b = "") {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// El panel pide una clave si DASHBOARD_KEY está definida (recomendado: tus repos pueden ser privados).
export function dashboardAllowed(request) {
  const key = process.env.DASHBOARD_KEY;
  if (!key) return true;
  return safeEqual(request.headers.get("x-dashboard-key") || "", key) || sesionDe(request) > 0;
}

// Sesión recordada: una cookie firmada con DASHBOARD_KEY. No contiene la clave, y al cambiar la clave deja de valer.
export const firma = (texto) => crypto.createHmac("sha256", process.env.DASHBOARD_KEY).update(texto).digest("hex").slice(0, 40);
const caduca = (tipo, ms) => { const exp = Date.now() + ms; return `${exp}.${firma(`${tipo}:${exp}`)}`; };
function vigente(tipo, valor) { // milisegundos que le quedan, o 0
  const [exp, f] = String(valor).split(".");
  return process.env.DASHBOARD_KEY && /^\d+$/.test(exp) && safeEqual(f || "", firma(`${tipo}:${exp}`)) ? Math.max(0, Number(exp) - Date.now()) : 0;
}
const DIAS = 365;
const sesionDe = (request) => vigente("sesion", (request.headers.get("cookie") || "").match(/(?:^|;\s*)torre=([^;]+)/)?.[1] || "");
export const cookieSesion = () => `torre=${caduca("sesion", DIAS * 864e5)}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Lax`;
// Para una petición ya autorizada: crea la sesión, o la renueva cuando le queda menos de medio año.
export const recordar = (request) => (process.env.DASHBOARD_KEY && sesionDe(request) < (DIAS / 2) * 864e5 ? { "Set-Cookie": cookieSesion() } : {});
export const nuevoEnlace = () => caduca("enlace", 10 * 60e3);
export const enlaceValido = (t) => vigente("enlace", t) > 0;

// Para lo que gasta dinero o lanza trabajo (chat y agentes): sin DASHBOARD_KEY definida no se abre a nadie.
export function privado(request) {
  if (!process.env.DASHBOARD_KEY) return json({ error: "Define DASHBOARD_KEY en Vercel para usar esta función: sin clave, cualquiera podría gastar tu cuota." }, 403);
  return dashboardAllowed(request) ? null : json({ error: "clave incorrecta" }, 401);
}

export function cronAllowed(request) {
  const secret = process.env.CRON_SECRET;
  return !!secret && safeEqual(request.headers.get("authorization") || "", `Bearer ${secret}`);
}

export function verifyGithubSignature(raw, header, secret) {
  if (!secret || !header) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  return safeEqual(header, expected);
}
