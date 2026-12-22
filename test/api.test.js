// Prueba las funciones contra un GitHub, un Telegram y un Claude Code simulados.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const YO = "danielduranmoya-spec", AG = `${YO}/agenda`;
Object.assign(process.env, { GITHUB_TOKEN: "t", DASHBOARD_KEY: "k", CRON_SECRET: "c", TELEGRAM_BOT_TOKEN: "b", TELEGRAM_CHAT_ID: "1", GITHUB_WEBHOOK_SECRET: "w" });
delete process.env.ANTHROPIC_API_KEY; delete process.env.VERCEL_ENV;
const issues = new Map(), tg = [], fires = []; let fallaRutina = false;
const lista = (r) => { if (!issues.has(r)) issues.set(r, []); return issues.get(r); };
const R = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
globalThis.fetch = async (u, o = {}) => {
  const url = new URL(u), body = o.body ? JSON.parse(o.body) : null;
  if (url.host === "api.telegram.org") { tg.push(body); return R({ ok: true, result: {} }); }
  if (url.host === "api.anthropic.com") { fires.push({ url: String(url), body, h: o.headers }); return fallaRutina ? R({ error: { message: "límite" } }, 429) : R({ claude_code_session_url: "https://claude.ai/code/session_1" }); }
  assert.equal(url.host, "api.github.com");
  if (url.pathname === "/user/repos") return R([{ full_name: AG, name: "agenda", description: "Agenda: Agenda", topics: [] }]);
  if (url.pathname.endsWith("/actions/runs")) return R({ workflow_runs: [] });
  let m = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)$/); if (m) return R({ private: m[1] === AG });
  m = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)\/issues(?:\/(\d+))?$/); assert.ok(m, url.pathname);
  const l = lista(m[1]);
  if (o.method === "POST") { const it = { number: l.length + 1, state: "open", user: { login: YO }, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), html_url: "https://github.com/x", assignees: [], ...body, labels: (body.labels || []).map((name) => ({ name })) }; l.push(it); return R(it, 201); }
  if (m[2]) {
    const it = l.find((x) => x.number === Number(m[2])); if (!it) return R({}, 404);
    if (o.method === "PATCH") { Object.assign(it, body, body.labels ? { labels: body.labels.map((name) => ({ name })) } : {}); if (body.state === "closed") it.closed_at = new Date().toISOString(); }
    return R(it);
  }
  const st = url.searchParams.get("state");
  return R(Number(url.searchParams.get("page") || 1) > 1 ? [] : l.filter((x) => st === "all" || x.state === st));
};
const req = (method, body, h = {}) => new Request("https://t.app/api", { method, headers: { "x-dashboard-key": "k", ...h }, body: body ? JSON.stringify(body) : undefined });
const { today, sumar } = await import("../lib/fechas.js");
const hook = async (event, p) => {
  const { POST } = await import("../api/github-webhook.js"), raw = JSON.stringify(p);
  return POST(new Request("https://t.app", { method: "POST", body: raw, headers: { "x-github-event": event, "x-hub-signature-256": "sha256=" + crypto.createHmac("sha256", "w").update(raw).digest("hex") } }));
};

test("misión recurrente: crear, completar y sin duplicados por el webhook", async () => {
  const { POST, PATCH } = await import("../api/tareas.js");
  const a = await (await POST(req("POST", { titulo: "Repasar", fecha: today(), repetir: "semanal", tipo: "entrega" }))).json();
  assert.equal(a.mision.repetir, "semanal");
  assert.equal((await POST(req("POST", { titulo: "x", fecha: "2026-02-30" }))).status, 400);
  const b = await (await PATCH(req("PATCH", { repo: AG, number: 1 }))).json();
  assert.equal(b.siguiente.due, sumar(today(), 7)); assert.equal(b.siguiente.clase, "entrega");
  await hook("issues", { action: "closed", issue: lista(AG)[0], repository: { name: "agenda", full_name: AG } });
  assert.equal(lista(AG).length, 2);
  await PATCH(req("PATCH", { repo: AG, number: 1 })); assert.equal(lista(AG).length, 2);
  await PATCH(req("PATCH", { repo: AG, number: 2, accion: "parar" }));
  assert.doesNotMatch(lista(AG)[1].body, /Repetir:/);
  // una issue ajena no genera series
  const ajena = { number: 99, title: "spam", body: "Repetir: diaria", user: { login: "otro" }, state: "closed", html_url: "https://x", labels: [] };
  await hook("issues", { action: "closed", issue: ajena, repository: { name: "agenda", full_name: AG } });
  assert.equal(lista(AG).length, 2);
});
test("horario: se guarda en la Agenda y no sale como tarea", async () => {
  const { GET, PUT } = await import("../api/horario.js");
  const h = { horario: [{ isla: "x", nombre: "Alquimia", dia: 1, inicio: "10:00", fin: "11:00", aula: "" }], pausaHasta: null };
  assert.equal((await PUT(req("PUT", h))).status, 200);
  assert.deepEqual(await (await GET(req("GET"))).json(), h);
  const s = await (await (await import("../api/state.js")).GET(req("GET"))).json();
  assert.ok(!s.islands.flatMap((i) => i.tasks).some((t) => /configuración/.test(t.title)));
});
test("agentes: lanza, sale en la isla con su personaje y deshace si Claude falla", async () => {
  const { POST } = await import("../api/agentes.js"), repo = `${YO}/crm-izone`;
  assert.equal((await POST(req("POST", { isla: "CRM iZone", titulo: "a" }))).status, 501);
  Object.assign(process.env, { CLAUDE_ROUTINE_URL: "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire", CLAUDE_ROUTINE_TOKEN: "sk" });
  assert.equal((await POST(req("POST", { isla: "CRM iZone", titulo: "a" }, { "x-dashboard-key": "mal" }))).status, 401);
  const r = await POST(req("POST", { isla: "CRM iZone", titulo: "Exportar a PDF", encargo: "Botón de exportar", personaje: "hielo" }));
  assert.equal(r.status, 201); assert.match(fires[0].body.text, /Closes #1/);
  const { readState } = await import("../lib/github.js");
  let isl = (await readState({ fresh: true })).islands.find((i) => i.name === "CRM iZone");
  assert.equal(isl.agents[0].kind, "hilo"); assert.equal(isl.agents[0].personaje, "Hielo"); assert.equal(isl.agents[0].url, "https://claude.ai/code/session_1");
  const pr = { number: 2, title: "PDF", body: "Closes #1", state: "open", pull_request: {}, user: { login: YO }, labels: [], html_url: "https://x", head: { repo: { full_name: repo } }, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  lista(repo).push(pr);
  isl = (await readState({ fresh: true })).islands.find((i) => i.name === "CRM iZone");
  assert.deepEqual(isl.agents.map((a) => [a.kind, a.personaje]), [["pr", "Hielo"]]);
  tg.length = 0; await hook("pull_request", { action: "opened", pull_request: pr, repository: { name: "crm-izone", full_name: repo } });
  assert.match(tg[0].text, /ha abierto su PR/);
  fallaRutina = true;
  assert.equal((await POST(req("POST", { isla: "CRM iZone", titulo: "Otra" }))).status, 502);
  assert.equal(lista(repo).at(-1).state_reason, "not_planned");
});
test("chat y agentes cerrados si no hay DASHBOARD_KEY", async () => {
  delete process.env.DASHBOARD_KEY;
  assert.equal((await (await import("../api/chat.js")).POST(req("POST", { mensajes: [{ de: "yo", texto: "hola" }] }))).status, 403);
  process.env.DASHBOARD_KEY = "k";
  assert.match((await (await (await import("../api/chat.js")).POST(req("POST", { mensajes: [{ de: "yo", texto: "hola" }] }))).json()).texto, /ANTHROPIC_API_KEY/);
});
test("resumen de la mañana y comandos", async () => {
  tg.length = 0;
  const { GET } = await import("../api/recordatorio.js");
  assert.equal((await GET(req("GET"))).status, 401);
  assert.equal((await GET(req("GET", null, { authorization: "Bearer c" }))).status, 200);
  assert.match(tg[0].text, /Pendiente por isla/); assert.match(tg[0].text, /Nivel/);
  process.env.TELEGRAM_WEBHOOK_SECRET = "s";
  const { POST } = await import("../api/telegram.js");
  for (const [c, re] of [["/horario", /Alquimia/], ["/nivel", /Racha/], ["/semana", /Semana del/], ["/resumen", /Vence hoy/], ["/nueva agenda Regar ~diaria", /Tarea creada/]]) {
    tg.length = 0;
    await POST(new Request("https://t.app", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "s" }, body: JSON.stringify({ message: { text: c, chat: { id: 1 } } }) }));
    assert.match(tg[0].text, re, c);
  }
  assert.match(lista(AG).at(-1).body, /Repetir: diaria/);
});
test("las vistas previas no mandan avisos", async () => {
  process.env.VERCEL_ENV = "preview"; tg.length = 0;
  await (await import("../api/avisos.js")).GET(req("GET", null, { authorization: "Bearer c" }));
  await (await import("../api/recordatorio.js")).GET(req("GET", null, { authorization: "Bearer c" }));
  assert.equal(tg.length, 0); delete process.env.VERCEL_ENV;
});
