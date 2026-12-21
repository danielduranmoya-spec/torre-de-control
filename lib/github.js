// Lectura del estado de tus proyectos desde la API REST de GitHub.
// Cada repositorio es una "isla"; las issues abiertas son las tareas pendientes,
// las PRs abiertas y los workflows en marcha son los "agentes", y las personas
// asignadas son los "trabajadores".

const API = "https://api.github.com";
const BLOCK_LABELS = ["bloqueado", "bloqueada", "blocked"];
const DOING_LABELS = ["en curso", "en-curso", "in progress", "in-progress", "doing"];

function token() {
  const t = process.env.GITHUB_TOKEN;
  if (!t) throw new Error("Falta la variable GITHUB_TOKEN");
  return t;
}

export async function gh(path, { method = "GET", body } = {}) {
  const res = await fetch(path.startsWith("http") ? path : API + path, {
    method,
    headers: {
      Authorization: `Bearer ${token()}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "torre-de-control",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`GitHub ${res.status} en ${path}: ${text.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const rate = {
    remaining: Number(res.headers.get("x-ratelimit-remaining")),
    limit: Number(res.headers.get("x-ratelimit-limit")),
  };
  const data = res.status === 204 ? null : await res.json();
  return { data, rate };
}

const lower = (labels) => labels.map((l) => (typeof l === "string" ? l : l.name).toLowerCase());
export const isBlocked = (labels) => lower(labels).some((l) => BLOCK_LABELS.includes(l));
const isDoing = (labels) => lower(labels).some((l) => DOING_LABELS.includes(l));
const isBotLogin = (u) => !!u && (u.type === "Bot" || /claude|\[bot\]|copilot|codex/i.test(u.login));

// Lista de repos que forman el mapa: GOTHAM_REPOS="dueño/repo,dueño/otro",
// o, si no está, los repos tuyos con actividad en los últimos 60 días (máx. 8).
export async function listIslandRepos() {
  const fixed = (process.env.GOTHAM_REPOS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (fixed.length) return fixed;
  const { data } = await gh("/user/repos?affiliation=owner&sort=pushed&per_page=30");
  const cutoff = Date.now() - 60 * 864e5;
  return data
    .filter((r) => !r.fork && !r.archived && new Date(r.pushed_at).getTime() > cutoff)
    .slice(0, Number(process.env.GOTHAM_MAX_ISLANDS || 8))
    .map((r) => r.full_name);
}

async function readIsland(full) {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const [repo, open, closed, runs] = await Promise.all([
    gh(`/repos/${full}`),
    gh(`/repos/${full}/issues?state=open&per_page=100`),
    gh(`/repos/${full}/issues?state=closed&since=${since}&per_page=50`),
    gh(`/repos/${full}/actions/runs?status=in_progress&per_page=10`).catch(() => ({ data: { workflow_runs: [] } })),
  ]);

  const tasks = [];
  const agents = [];
  const workers = new Map();
  const addWorker = (u, item) => {
    if (!u) return;
    const w = workers.get(u.login) || { login: u.login, bot: isBotLogin(u), tasks: 0, doing: [] };
    w.tasks++;
    if (item) w.doing.push(item);
    workers.set(u.login, w);
  };

  for (const it of open.data) {
    if (it.pull_request) {
      // Una PR abierta es un agente trabajando (o una persona, si no es un bot).
      agents.push({
        kind: "pr",
        number: it.number,
        title: it.title,
        url: it.html_url,
        by: it.user?.login,
        bot: isBotLogin(it.user),
        draft: !!it.draft,
        blocked: isBlocked(it.labels),
      });
      continue;
    }
    const t = {
      number: it.number,
      title: it.title,
      url: it.html_url,
      labels: lower(it.labels),
      assignees: (it.assignees || []).map((a) => a.login),
      blocked: isBlocked(it.labels),
      doing: isDoing(it.labels) || (it.assignees || []).length > 0,
      createdAt: it.created_at,
      updatedAt: it.updated_at,
    };
    tasks.push(t);
    for (const a of it.assignees || []) addWorker(a, `#${t.number} ${t.title}`);
  }

  for (const run of runs.data.workflow_runs || []) {
    agents.push({
      kind: "workflow",
      title: run.display_title || run.name,
      name: run.name,
      url: run.html_url,
      by: run.actor?.login,
      bot: true,
      status: run.status,
    });
  }

  const done = closed.data
    .filter((it) => it.closed_at && it.closed_at >= since && it.state_reason !== "not_planned")
    .filter((it) => !it.pull_request || it.pull_request.merged_at)
    .map((it) => ({
      number: it.number,
      title: it.title,
      url: it.html_url,
      type: it.pull_request ? "pr" : "issue",
      closedAt: it.closed_at,
      by: it.closed_by?.login || it.user?.login,
    }));

  tasks.sort((a, b) => b.blocked - a.blocked || b.doing - a.doing || a.createdAt.localeCompare(b.createdAt));

  return {
    island: {
      id: full,
      name: repo.data.name,
      url: repo.data.html_url,
      description: repo.data.description || "",
      private: repo.data.private,
      pushedAt: repo.data.pushed_at,
      tasks,
      agents,
      workers: [...workers.values()],
      done,
    },
    rate: runs.rate || closed.rate,
  };
}

// Caché corta en memoria: evita gastar la cuota de GitHub si hay varias pestañas o mensajes seguidos.
let cache = { at: 0, value: null };

export async function readState({ fresh = false } = {}) {
  if (!fresh && cache.value && Date.now() - cache.at < 25000) return cache.value;
  const value = await readStateUncached();
  cache = { at: Date.now(), value };
  return value;
}

async function readStateUncached() {
  const repos = await listIslandRepos();
  const results = await Promise.allSettled(repos.map(readIsland));
  const islands = [];
  const errors = [];
  let rate = null;
  results.forEach((r, i) => {
    if (r.status === "fulfilled") {
      islands.push(r.value.island);
      rate = r.value.rate || rate;
    } else errors.push({ repo: repos[i], error: String(r.reason?.message || r.reason) });
  });
  const totals = {
    open: islands.reduce((n, i) => n + i.tasks.length, 0),
    blocked: islands.reduce((n, i) => n + i.tasks.filter((t) => t.blocked).length + i.agents.filter((a) => a.blocked).length, 0),
    done7d: islands.reduce((n, i) => n + i.done.length, 0),
    agents: islands.reduce((n, i) => n + i.agents.length, 0),
    workers: new Set(islands.flatMap((i) => i.workers.map((w) => w.login))).size,
  };
  return {
    generatedAt: new Date().toISOString(),
    weeklyGoal: Number(process.env.GOTHAM_WEEKLY_GOAL || 10),
    islands,
    totals,
    rate,
    errors,
  };
}

// Acciones que el bot puede hacer sobre GitHub.
export async function createIssue(full, title, body = "") {
  const { data } = await gh(`/repos/${full}/issues`, { method: "POST", body: { title, body } });
  return data;
}

export async function closeIssue(full, number) {
  const { data } = await gh(`/repos/${full}/issues/${number}`, {
    method: "PATCH",
    body: { state: "closed", state_reason: "completed" },
  });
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

// Resuelve "repo" o "dueño/repo" contra las islas conocidas.
export function resolveRepo(name, islands) {
  if (!name) return null;
  const n = name.toLowerCase();
  const hit = islands.find((i) => i.id.toLowerCase() === n || i.name.toLowerCase() === n);
  return hit ? hit.id : name.includes("/") ? name : null;
}
