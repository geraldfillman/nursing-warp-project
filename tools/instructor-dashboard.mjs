import http from 'node:http';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DEFAULT_DASHBOARD_PORT = 8090;
const DEFAULT_SIMULATION_PORT = 8080;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function dashboardUrls(port = DEFAULT_SIMULATION_PORT) {
  const base = `http://localhost:${port}`;
  return {
    igloo: `${base}/app/index.html?igloo=1`,
    iglooDebug: `${base}/app/index.html?igloo=1&debug=1`,
    tablet: `${base}/tablet/`,
    diagnostics: `${base}/diagnostics`,
  };
}

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function html(res, body) {
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(body);
}

function dashboardHtml(simulationPort) {
  const urls = dashboardUrls(simulationPort);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Nursing Simulation Instructor Dashboard</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, Segoe UI, Arial, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #071018; color: #eef6ff; }
    main { max-width: 920px; margin: 0 auto; padding: 32px 24px; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 28px; }
    .status { padding: 10px 14px; border-radius: 6px; background: #14283f; border: 1px solid #2b4a6b; }
    .status.ok { border-color: #29cc7a; color: #9ff0c5; }
    .status.warn { border-color: #d97706; color: #ffd596; }
    .status.bad { border-color: #f87171; color: #fecaca; }
    .status.off { border-color: #d97706; color: #ffd596; }
    section { padding: 18px; border: 1px solid #24384d; border-radius: 8px; background: #0d1b2a; margin: 14px 0; }
    h2 { margin: 0 0 12px; font-size: 20px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; }
    button, a.button { appearance: none; border: 1px solid #315276; background: #17314c; color: #eef6ff; padding: 12px 16px; border-radius: 6px; font: inherit; cursor: pointer; text-decoration: none; }
    button.primary { background: #1f6feb; border-color: #1f6feb; font-weight: 700; }
    button.danger { background: #7f1d1d; border-color: #b91c1c; }
    button:disabled { opacity: .45; cursor: not-allowed; }
    code { background: #071018; padding: 2px 6px; border-radius: 4px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
    .small { color: #9fb3cc; font-size: 14px; line-height: 1.45; }
    .health-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .health-list { display: grid; gap: 8px; }
    .check { display: grid; grid-template-columns: 84px 1fr; gap: 10px; align-items: start; padding: 10px 12px; border-radius: 6px; border: 1px solid #24384d; background: #081522; }
    .check strong { font-size: 14px; }
    .check p { margin: 2px 0 0; }
    .check.ok strong { color: #9ff0c5; }
    .check.warn strong { color: #ffd596; }
    .check.issue strong { color: #fecaca; }
  </style>
</head>
<body>
<main>
  <header>
    <div>
      <h1>Nursing Simulation Instructor Dashboard</h1>
      <p class="small">Start the local control server, then open the Tablet or Igloo view.</p>
    </div>
    <div id="status" class="status off">Checking...</div>
  </header>

  <section>
    <h2>Server</h2>
    <div class="actions">
      <button id="start" class="primary">Start Server</button>
      <button id="stop" class="danger">Stop Server</button>
      <button id="refresh">Refresh Status</button>
    </div>
    <p id="message" class="small"></p>
  </section>

  <section>
    <div class="health-head">
      <h2>System Health</h2>
      <div id="health-status" class="status off">Checking...</div>
    </div>
    <div id="health-list" class="health-list"></div>
  </section>

  <section>
    <h2>Open Views</h2>
    <div class="grid">
      <a class="button" href="${urls.tablet}" target="_blank" rel="noreferrer">Open Tablet</a>
      <a class="button" href="${urls.igloo}" target="_blank" rel="noreferrer">Open Igloo</a>
      <a class="button" href="${urls.iglooDebug}" target="_blank" rel="noreferrer">Open Debug View</a>
      <a class="button" href="${urls.diagnostics}" target="_blank" rel="noreferrer">Open Diagnostics</a>
    </div>
  </section>

  <section>
    <h2>URLs</h2>
    <p class="small">Tablet: <code>${urls.tablet}</code></p>
    <p class="small">Igloo: <code>${urls.igloo}</code></p>
  </section>
</main>
<script>
const statusEl = document.getElementById('status');
const messageEl = document.getElementById('message');
const startBtn = document.getElementById('start');
const stopBtn = document.getElementById('stop');
const healthStatusEl = document.getElementById('health-status');
const healthListEl = document.getElementById('health-list');

async function api(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Request failed');
  return body;
}

function paint(status) {
  statusEl.textContent = status.running ? 'Server running' : 'Server stopped';
  statusEl.className = 'status ' + (status.running ? 'ok' : 'off');
  startBtn.disabled = status.running;
  stopBtn.disabled = !status.running;
  messageEl.textContent = status.pid ? 'Server PID: ' + status.pid : '';
}

function paintHealth(health) {
  const level = health.level === 'issue' ? 'bad' : health.level === 'warn' ? 'warn' : 'ok';
  healthStatusEl.textContent = health.summary || 'Health unavailable';
  healthStatusEl.className = 'status ' + level;
  healthListEl.replaceChildren(...(health.checks || []).map((check) => {
    const row = document.createElement('div');
    row.className = 'check ' + (check.level || 'warn');
    const label = document.createElement('strong');
    label.textContent = check.label || 'Check';
    const detail = document.createElement('p');
    detail.className = 'small';
    detail.textContent = check.detail || '';
    row.append(label, detail);
    return row;
  }));
}

async function refresh() {
  try {
    const [status, health] = await Promise.all([api('/api/status'), api('/api/health')]);
    paint(status);
    paintHealth(health);
  }
  catch (error) { messageEl.textContent = error.message; }
}

startBtn.addEventListener('click', async () => {
  messageEl.textContent = 'Starting server...';
  try { paint(await api('/api/start', { method: 'POST' })); await refresh(); }
  catch (error) { messageEl.textContent = error.message; }
});

stopBtn.addEventListener('click', async () => {
  messageEl.textContent = 'Stopping server...';
  try { paint(await api('/api/stop', { method: 'POST' })); await refresh(); }
  catch (error) { messageEl.textContent = error.message; }
});

document.getElementById('refresh').addEventListener('click', refresh);
refresh();
setInterval(refresh, 3000);
</script>
</body>
</html>`;
}

function defaultController({ projectRoot = ROOT, simulationPort = DEFAULT_SIMULATION_PORT } = {}) {
  let child = null;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function probe() {
    try {
      const response = await fetch(dashboardUrls(simulationPort).diagnostics, {
        signal: AbortSignal.timeout(800),
        cache: 'no-store',
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  return {
    async status() {
      if (child && child.exitCode == null) return { running: true, pid: child.pid };
      return { running: await probe(), pid: null };
    },

    async start() {
      const current = await this.status();
      if (current.running) return current;

      const logDir = path.join(projectRoot, 'logs');
      mkdirSync(logDir, { recursive: true });
      const out = openSync(path.join(logDir, 'instructor-server.out.log'), 'a');
      const err = openSync(path.join(logDir, 'instructor-server.err.log'), 'a');

      child = spawn(process.execPath, ['app/server.mjs'], {
        cwd: projectRoot,
        env: { ...process.env, PORT: String(simulationPort) },
        stdio: ['ignore', out, err],
        windowsHide: true,
      });
      child.once('exit', () => { child = null; });

      for (let i = 0; i < 20; i += 1) {
        if (await probe()) return { running: true, pid: child?.pid ?? null };
        await delay(150);
      }
      throw new Error('Server did not answer on port ' + simulationPort);
    },

    async stop() {
      if (child && child.exitCode == null) {
        const exiting = new Promise((resolve) => child.once('exit', resolve));
        child.kill();
        await Promise.race([exiting, delay(1500)]);
        child = null;
      }
      for (let i = 0; i < 10; i += 1) {
        if (!(await probe())) return { running: false, pid: null };
        await delay(100);
      }
      return { running: true, pid: null };
    },
  };
}

function formatGb(bytes) {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function summarizeChecks(checks) {
  const issues = checks.filter((check) => check.level === 'issue').length;
  const warnings = checks.filter((check) => check.level === 'warn').length;
  if (issues) return { level: 'issue', summary: `${issues} issue${issues === 1 ? '' : 's'}${warnings ? `, ${warnings} warning${warnings === 1 ? '' : 's'}` : ''}` };
  if (warnings) return { level: 'warn', summary: `${warnings} warning${warnings === 1 ? '' : 's'}` };
  return { level: 'ok', summary: 'All checks healthy' };
}

async function readDiagnostics(simulationPort) {
  const response = await fetch(dashboardUrls(simulationPort).diagnostics, {
    signal: AbortSignal.timeout(1000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Diagnostics returned HTTP ${response.status}`);
  return response.json();
}

export async function buildHealthReport({ controller, simulationPort = DEFAULT_SIMULATION_PORT } = {}) {
  const checks = [];
  const status = await controller.status();

  checks.push(status.running
    ? { level: 'ok', label: 'Server', detail: `Simulation server is reachable${status.pid ? ` (PID ${status.pid})` : ''}.` }
    : { level: 'issue', label: 'Server', detail: `Simulation server is not listening on port ${simulationPort}.` });

  let diagnostics = null;
  if (status.running) {
    try {
      diagnostics = await readDiagnostics(simulationPort);
      checks.push(diagnostics.ok
        ? { level: 'ok', label: 'Diagnostics', detail: 'Diagnostics endpoint is healthy.' }
        : { level: 'issue', label: 'Diagnostics', detail: 'Diagnostics endpoint reports a problem.' });
    } catch (error) {
      checks.push({ level: 'issue', label: 'Diagnostics', detail: error.message || 'Diagnostics endpoint is unreachable.' });
    }
  }

  if (diagnostics?.manifest) {
    const manifest = diagnostics.manifest;
    const missing = manifest.missing?.length || 0;
    const wrongSize = manifest.wrongSize?.length || 0;
    if (!manifest.present) {
      checks.push({ level: 'issue', label: 'Assets', detail: 'Asset manifest is missing.' });
    } else if (missing || wrongSize) {
      checks.push({ level: 'issue', label: 'Assets', detail: `${missing} missing asset(s), ${wrongSize} wrong-size asset(s).` });
    } else {
      checks.push({ level: 'ok', label: 'Assets', detail: `${manifest.assetCount} manifest assets verified.` });
    }
  } else {
    checks.push({ level: status.running ? 'warn' : 'issue', label: 'Assets', detail: 'Asset manifest status is unavailable.' });
  }

  if (diagnostics && diagnostics.sseClients === 0) {
    checks.push({ level: 'warn', label: 'Views', detail: 'No Tablet or Igloo views are connected yet.' });
  } else if (diagnostics) {
    checks.push({ level: 'ok', label: 'Views', detail: `${diagnostics.sseClients} live connection(s) to the server.` });
  }

  const total = os.totalmem();
  const free = os.freemem();
  const usedPercent = total > 0 ? Math.round(((total - free) / total) * 100) : 0;
  const memoryLevel = usedPercent >= 90 ? 'issue' : usedPercent >= 80 ? 'warn' : 'ok';
  checks.push({
    level: memoryLevel,
    label: 'Memory',
    detail: `${usedPercent}% used (${formatGb(free)} free of ${formatGb(total)}).`,
  });

  return { ...summarizeChecks(checks), checks };
}

export function createInstructorDashboardServer({
  projectRoot = ROOT,
  simulationPort = DEFAULT_SIMULATION_PORT,
  controller,
  healthProvider,
} = {}) {
  const activeController = controller || defaultController({ projectRoot, simulationPort });
  const activeHealthProvider = healthProvider || (() => buildHealthReport({ controller: activeController, simulationPort }));

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/') {
        html(res, dashboardHtml(simulationPort));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/status') {
        json(res, 200, { ...(await activeController.status()), urls: dashboardUrls(simulationPort) });
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/health') {
        json(res, 200, await activeHealthProvider());
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/start') {
        json(res, 200, { ...(await activeController.start()), urls: dashboardUrls(simulationPort) });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/api/stop') {
        json(res, 200, { ...(await activeController.stop()), urls: dashboardUrls(simulationPort) });
        return;
      }
      json(res, 404, { error: 'Not found' });
    } catch (error) {
      json(res, 500, { error: error.message || 'Dashboard error' });
    }
  });
}

function openBrowser(url) {
  const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.DASHBOARD_PORT || DEFAULT_DASHBOARD_PORT);
  const simulationPort = Number(process.env.PORT || DEFAULT_SIMULATION_PORT);
  const server = createInstructorDashboardServer({ simulationPort });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log(`Instructor dashboard listening on ${url}`);
    console.log(`Simulation server target: http://localhost:${simulationPort}/`);
    openBrowser(url);
  });
}
