// Lectura del estado de tus proyectos desde la API REST de GitHub.
// Cada proyecto es una "isla" (definidas en islas.json). Sus repos aportan las tareas
// (issues abiertas), los agentes (PRs abiertas y workflows en marcha), los trabajadores
// (personas asignadas) y el calendario (fechas límite).
import fs from "node:fs";
import path from "node:path";
import { reglaDe } from "./repetir.js";

const API = "https://api.github.com";
export const BLOCK_LABELS = ["bloqueado", "bloqueada", "blocked"];
export const DOING_LABELS = ["en curso", "en-curso", "in progress", "in-progress", "doing"];
export const TIPOS = ["ciudad", "bosque", "puerto", "fabrica", "laboratorio", "catedral", "nieve", "jardin"];

function token() {
  const t = process.env.GITHUB_TOKEN;
  if (!t) throw new Error("Falta la variable GITHUB_TOKEN");
  return t;
}

// Caché de ETags: una respuesta 304 de GitHub no gasta cuota.
const etags = new Map();
let lastRate = null;

export async function gh(p, { method = "GET", body } = {}) {
  const url = p.startsWith("http") ? p : API + p;
  const cached = method === "GET" ? etags.get(url) : null;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token()}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "torre-de-control",
      ...(cached ? { "If-None-Match": cached.etag } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const remaining = res.headers.get("x-ratelimit-remaining");
  if (remaining) lastRate = { remaining: Number(remaining), limit: Number(res.headers.get("x-ratelimit-limit")) };
  if (res.status === 304 && cached) return { data: cached.data, rate: lastRate };
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`GitHub ${res.status} en ${p}: ${text.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const data = res.status === 204 ? null : await res.json();
  const etag = res.headers.get("etag");
  if (method === "GET" && etag) etags.set(url, { etag, data });
  return { data, rate: lastRate };
}

export const lower = (labels) => labels.map((l) => (typeof l === "string" ? l : l.name).toLowerCase());
export const isBlocked = (labels) => lower(labels).some((l) => BLOCK_LABELS.includes(l));
const isDoing = (labels) => lower(labels).some((l) => DOING_LABELS.includes(l));
const isBotLogin = (u) => !!u && (u.type === "Bot" || /claude|\[bot\]|copilot|codex/i.test(u.login));

// Fecha límite: el milestone de la issue, o una línea "Fecha límite: 2026-12-31" en su texto.
const DUE_RE = /(?:fecha\s*l[ií]mite|vence|deadline|due|📅)\s*[:=]?\s*(\d{4}-\d{2}-\d{2})/i;
export function dueOf(it) {
  const m = (it.body || "").match(DUE_RE);
  if (m) return m[1];
  if (it.milestone?.due_on) return it.milestone.due_on.slice(0, 10);
  return null;
}
// La issue donde la torre guarda su configuración (horario): no es una tarea y no se muestra.
export const TITULO_CONFIG = "⚙️ Torre de control: configuración";
export const esSistema = (it) => it.title === TITULO_CONFIG;
// Clase de misión: por la línea "Tipo:" o la etiqueta; en las asignaturas también por el título.
export function claseOf(it, asignatura = false) {
  const m = (it.body || "").match(/^\s*tipo\s*:\s*(tarea|evento|examen|entrega)\b/im);
  if (m) return m[1].toLowerCase();
  const l = lower(it.labels).find((x) => ["evento", "examen", "entrega"].includes(x));
  if (l) return l;
  if (asignatura && /\b(examen|parcial)\b/i.test(it.title)) return "examen";
  if (asignatura && /\b(entrega|entregar)\b|pr[aá]ctica/i.test(it.title)) return "entrega";
  return "tarea";
}
const lineaOf = (it, k) => { const m = (it.body || "").match(new RegExp(`^\\s*${k}\\s*:\\s*(\\S.*?)\\s*$`, "im")); return m ? m[1] : null; };
// Eventos (citas, exámenes...) creados desde la web: etiqueta "evento" o línea "Tipo: evento".
export const isEvento = (it) => ["evento", "examen"].includes(claseOf(it));
const HORA_RE = /^\s*hora\s*:\s*([01]?\d|2[0-3]):([0-5]\d)/im;
export function horaOf(it) { const m = (it.body || "").match(HORA_RE); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null; }
// "Closes #12", "arregla #12"... enlaza una PR con su tarea.
const LINK_RE = /(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?|cierra|arregla|resuelve)\s+#(\d+)/gi;
export const linkedIssues = (text = "") => [...String(text).matchAll(LINK_RE)].map((m) => Number(m[1]));

const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function guessTipo(name) {
  const n = name.toLowerCase();
  if (/crm|app|mcp|api|bot|lab|ia|ai/.test(n)) return "laboratorio";
  if (/taller|gimnasio|fabri|asador/.test(n)) return "fabrica";
  if (/cafe|bodega|bar|bocater|puerto|mar/.test(n)) return "puerto";
  if (/flor|jardin|yoga|pasteler|life/.test(n)) return "jardin";
  if (/foto|santuario|iglesia|arte/.test(n)) return "catedral";
  return TIPOS[[...n].reduce((h, c) => h + c.charCodeAt(0), 0) % TIPOS.length];
}

function readConfig() {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), "islas.json"), "utf8");
    const cfg = JSON.parse(raw);
    return Array.isArray(cfg.islas) ? { islas: cfg.islas, grupos: Array.isArray(cfg.grupos) ? cfg.grupos : [] } : null;
  } catch {
    return null;
  }
}

// Grupos automáticos: cada repo tuyo con el tema (topic) indicado, o cuya descripción empieza
// por el prefijo indicado, es una isla del grupo.
// Así los repos privados no se nombran en este repositorio público: se descubren con el token.
async function groupIslands(grupos, taken) {
  if (!grupos.length) return [];
  let repos;
  try { repos = (await gh("/user/repos?affiliation=owner&sort=full_name&per_page=100")).data; } catch { return []; }
  const out = [];
  for (const g of grupos) {
    const topic = String(g.tema || "").toLowerCase(), pre = String(g.prefijo || "").toLowerCase();
    if (!topic && !pre) continue;
    for (const r of repos) {
      const desc = (r.description || "").trim();
      const byPre = pre && desc.toLowerCase().startsWith(pre);
      if (r.archived || taken.has(r.full_name) || !(byPre || (topic && (r.topics || []).includes(topic)))) continue;
      const clean = byPre ? desc.slice(pre.length).trim() : desc;
      const name = clean && clean.length <= 40 ? clean : r.name.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
      out.push({ id: slug(name), name, repos: [r.full_name], tipo: TIPOS.includes(g.tipo) ? g.tipo : guessTipo(name), description: desc, grupo: g.nombre || "Grupo" });
      taken.add(r.full_name);
    }
  }
  return out;
}

// Lista de islas. Con islas.json manda el archivo; sin él, cada repo tuyo (no fork, no archivado) es una isla.
export async function listIslands() {
  const env = (process.env.GOTHAM_REPOS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const cfg = readConfig();
  if (cfg && !env.length) {
    const fixed = cfg.islas.map((c) => ({
      id: slug(c.nombre || c.repos?.[0] || "isla"),
      name: c.nombre || c.repos?.[0]?.split("/")[1] || "Isla",
      repos: c.repos || [],
      tipo: TIPOS.includes(c.tipo) ? c.tipo : guessTipo(c.nombre || ""),
      description: c.descripcion || "",
      grupo: c.grupo || "Proyectos",
    }));
    return fixed.concat(await groupIslands(cfg.grupos, new Set(fixed.flatMap((i) => i.repos))));
  }
  let repos = env;
  if (!repos.length) {
    const { data } = await gh("/user/repos?affiliation=owner&sort=pushed&per_page=100");
    repos = data.filter((r) => !r.fork && !r.archived).map((r) => r.full_name);
  }
  return repos.slice(0, Number(process.env.GOTHAM_MAX_ISLANDS || 40)).map((full) => {
    const name = full.split("/")[1];
    return { id: slug(name), name, repos: [full], tipo: guessTipo(name), description: "" };
  });
}

export async function listIslandRepos() {
  return [...new Set((await listIslands()).flatMap((i) => i.repos))];
}

async function readRepo(full, asignatura) {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const [open, closed, runs] = await Promise.all([
    gh(`/repos/${full}/issues?state=open&per_page=100`),
    gh(`/repos/${full}/issues?state=closed&since=${since}&per_page=50`),
    gh(`/repos/${full}/actions/runs?status=in_progress&per_page=10`).catch(() => ({ data: { workflow_runs: [] } })),
  ]);
  const repoName = full.split("/")[1];
  const tasks = [], agents = [];
  for (const it of open.data) {
    if (esSistema(it)) continue;
    if (it.pull_request) {
      agents.push({
        kind: "pr", repo: full, number: it.number, title: it.title, url: it.html_url,
        by: it.user?.login, bot: isBotLogin(it.user), draft: !!it.draft, blocked: isBlocked(it.labels),
        tasks: linkedIssues(`${it.title} ${it.body || ""}`).map((n) => `${full}#${n}`),
      });
      continue;
    }
    tasks.push({
      key: `${full}#${it.number}`, repo: full, repoName, number: it.number, title: it.title, url: it.html_url,
      labels: lower(it.labels), assignees: (it.assignees || []).map((a) => a.login),
      blocked: isBlocked(it.labels), doing: isDoing(it.labels) || (it.assignees || []).length > 0,
      due: dueOf(it), hora: horaOf(it), evento: isEvento(it), clase: claseOf(it, asignatura), repetir: reglaDe(it.body),
      agente: lower(it.labels).includes("agente") ? { personaje: lineaOf(it, "agente"), sesion: (lineaOf(it, "sesi[oó]n") || "").match(/^https:\/\/claude\.ai\/\S+$/)?.[0] || null } : null,
      createdAt: it.created_at, updatedAt: it.updated_at,
    });
  }
  for (const run of runs.data.workflow_runs || []) {
    agents.push({ kind: "workflow", repo: full, title: run.display_title || run.name, name: run.name, url: run.html_url, by: run.actor?.login, bot: true, status: run.status, tasks: [] });
  }
  // Agentes lanzados desde la torre: trabajan en su isla hasta que abren la PR (que hereda su personaje).
  for (const t of tasks) if (t.agente) {
    const pr = agents.find((a) => a.kind === "pr" && a.tasks.includes(t.key));
    if (pr) pr.personaje = t.agente.personaje;
    else if (Date.now() - Date.parse(t.updatedAt) < 48 * 3600e3)
      agents.push({ kind: "hilo", repo: full, number: t.number, title: t.title, url: t.agente.sesion || t.url, by: "claude", bot: true, tasks: [t.key], personaje: t.agente.personaje });
  }
  const done = closed.data
    .filter((it) => !esSistema(it))
    .filter((it) => it.closed_at && it.closed_at >= since && it.state_reason !== "not_planned")
    .filter((it) => !it.pull_request || it.pull_request.merged_at)
    .map((it) => ({ number: it.number, repo: full, title: it.title, url: it.html_url, type: it.pull_request ? "pr" : "issue", closedAt: it.closed_at, repetir: !it.pull_request && !!reglaDe(it.body), by: it.closed_by?.login || it.user?.login }));
  return { tasks, agents, done };
}

async function readIsland(isl) {
  const parts = await Promise.allSettled(isl.repos.map((r) => readRepo(r, isl.grupo === "Asignaturas")));
  const tasks = [], agents = [], done = [], errors = [];
  parts.forEach((p, i) => {
    if (p.status === "fulfilled") { tasks.push(...p.value.tasks); agents.push(...p.value.agents); done.push(...p.value.done); }
    else errors.push({ repo: isl.repos[i], error: String(p.reason?.message || p.reason) });
  });
  const workers = new Map();
  for (const t of tasks) for (const login of t.assignees) {
    const w = workers.get(login) || { login, bot: /claude|\[bot\]|copilot|codex/i.test(login), tasks: 0, doing: [], taskKeys: [] };
    w.tasks++; w.doing.push(`#${t.number} ${t.title}`); w.taskKeys.push(t.key);
    workers.set(login, w);
  }
  tasks.sort((a, b) => b.blocked - a.blocked || b.doing - a.doing || (a.due || "9").localeCompare(b.due || "9") || a.createdAt.localeCompare(b.createdAt));
  done.sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  const first = isl.repos[0];
  return {
    island: {
      id: isl.id, name: isl.name, tipo: isl.tipo, repos: isl.repos, grupo: isl.grupo || "Proyectos",
      url: first ? `https://github.com/${first}` : "", description: isl.description || (first || "Sin repositorio"),
      tasks, agents, workers: [...workers.values()], done,
    },
    errors,
  };
}

// Caché corta en memoria: evita gastar la cuota de GitHub si hay varias pestañas o mensajes seguidos.
let cache = { at: 0, value: null };
export let cambios = 0; // sube con cada escritura: así el progreso sabe que su caché ya no vale
export const invalidar = () => { cache.at = 0; cambios++; };

export async function readState({ fresh = false } = {}) {
  if (!fresh && cache.value && Date.now() - cache.at < 60000) return cache.value;
  const value = await readStateUncached();
  cache = { at: Date.now(), value };
  return value;
}

async function readStateUncached() {
  const list = await listIslands();
  const results = await Promise.all(list.map(readIsland));
  const islands = results.map((r) => r.island);
  const errors = results.flatMap((r) => r.errors);
  const totals = {
    open: islands.reduce((n, i) => n + i.tasks.length, 0),
    blocked: islands.reduce((n, i) => n + i.tasks.filter((t) => t.blocked).length + i.agents.filter((a) => a.blocked).length, 0),
    done7d: islands.reduce((n, i) => n + i.done.length, 0),
    agents: islands.reduce((n, i) => n + i.agents.length, 0),
    workers: new Set(islands.flatMap((i) => i.workers.map((w) => w.login))).size,
    due: islands.reduce((n, i) => n + i.tasks.filter((t) => t.due).length, 0),
  };
  return {
    generatedAt: new Date().toISOString(),
    weeklyGoal: Number(process.env.GOTHAM_WEEKLY_GOAL || 10),
    islands, totals, rate: lastRate, errors,
  };
}

// Tareas con fecha límite, de la más urgente a la más lejana.
export function calendar(state) {
  return state.islands
    .flatMap((i) => i.tasks.filter((t) => t.due).map((t) => ({ ...t, island: i.name })))
    .sort((a, b) => a.due.localeCompare(b.due));
}

// Acciones que el bot puede hacer sobre GitHub.
export async function createIssue(full, title, body = "", labels) {
  const { data } = await gh(`/repos/${full}/issues`, { method: "POST", body: labels?.length ? { title, body, labels } : { title, body } });
  invalidar();
  return data;
}

export async function editIssue(full, number, body) {
  const { data } = await gh(`/repos/${full}/issues/${number}`, { method: "PATCH", body });
  invalidar();
  return data;
}

export async function closeIssue(full, number) {
  const { data } = await gh(`/repos/${full}/issues/${number}`, { method: "PATCH", body: { state: "closed", state_reason: "completed" } });
  invalidar();
  return data;
}

export async function ensureRepoWebhook(full, url, secret) {
  const { data: hooks } = await gh(`/repos/${full}/hooks`);
  const existing = hooks.find((h) => h.config?.url === url);
  const config = { url, content_type: "json", secret, insecure_ssl: "0" };
  const events = ["issues", "pull_request", "workflow_run"];
  if (existing) {
    await gh(`/repos/${full}/hooks/${existing.id}`, { method: "PATCH", body: { config, events, active: true } });
    return "actualizado";
  }
  await gh(`/repos/${full}/hooks`, { method: "POST", body: { name: "web", config, events, active: true } });
  return "creado";
}

// Busca una isla por su nombre, su slug o el nombre de uno de sus repos.
export function findIsland(name, islands) {
  if (!name) return null;
  const n = slug(name);
  return islands.find((i) => i.id === n || slug(i.name) === n)
    || islands.find((i) => i.repos.some((r) => r.toLowerCase() === name.toLowerCase() || slug(r.split("/")[1]) === n))
    || islands.find((i) => i.id.startsWith(n))
    || null;
}

// Resuelve el nombre de una isla, de un repo o "dueño/repo" al repo donde crear o cerrar tareas.
export function resolveRepo(name, islands) {
  if (!name) return null;
  const isl = findIsland(name, islands);
  if (isl?.repos.length) {
    const n = name.toLowerCase();
    return isl.repos.find((r) => r.toLowerCase() === n || r.split("/")[1].toLowerCase() === n) || isl.repos[0];
  }
  return name.includes("/") ? name : null;
}
