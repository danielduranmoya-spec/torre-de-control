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
  return safeEqual(request.headers.get("x-dashboard-key") || "", key);
}

export function verifyGithubSignature(raw, header, secret) {
  if (!secret || !header) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  return safeEqual(header, expected);
}
