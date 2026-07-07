import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';

import {
  createInstructorDashboardServer,
  dashboardUrls,
} from '../../tools/instructor-dashboard.mjs';

async function withDashboard(options, run) {
  const server = createInstructorDashboardServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('dashboard exposes instructor start and stop controls', async () => {
  let running = false;
  const controller = {
    status: async () => ({ running, pid: running ? 123 : null }),
    start: async () => { running = true; return { running, pid: 123 }; },
    stop: async () => { running = false; return { running, pid: null }; },
  };

  await withDashboard({ simulationPort: 18080, controller }, async (baseUrl) => {
    const page = await fetch(`${baseUrl}/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /Start Server/);
    assert.match(html, /Open Tablet/);

    const initial = await (await fetch(`${baseUrl}/api/status`)).json();
    assert.equal(initial.running, false);
    assert.equal(initial.urls.tablet, 'http://localhost:18080/tablet/');

    const started = await (await fetch(`${baseUrl}/api/start`, { method: 'POST' })).json();
    assert.equal(started.running, true);
    assert.equal(started.pid, 123);

    const stopped = await (await fetch(`${baseUrl}/api/stop`, { method: 'POST' })).json();
    assert.equal(stopped.running, false);
  });
});

test('dashboard exposes system health warnings', async () => {
  const controller = {
    status: async () => ({ running: true, pid: 123 }),
    start: async () => ({ running: true, pid: 123 }),
    stop: async () => ({ running: false, pid: null }),
  };
  const healthProvider = async () => ({
    level: 'warn',
    summary: '1 warning',
    checks: [
      { level: 'ok', label: 'Server', detail: 'Simulation server is reachable.' },
      { level: 'warn', label: 'Memory', detail: 'System memory is 84% used.' },
    ],
  });

  await withDashboard({ simulationPort: 18080, controller, healthProvider }, async (baseUrl) => {
    const page = await fetch(`${baseUrl}/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /System Health/);
    assert.match(html, /health-list/);

    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.level, 'warn');
    assert.equal(health.summary, '1 warning');
    assert.equal(health.checks[1].label, 'Memory');
  });
});

test('dashboard URLs point at the simulation server', () => {
  assert.deepEqual(dashboardUrls(8080), {
    igloo: 'http://localhost:8080/app/index.html?igloo=1',
    iglooDebug: 'http://localhost:8080/app/index.html?igloo=1&debug=1',
    tablet: 'http://localhost:8080/tablet/',
    diagnostics: 'http://localhost:8080/diagnostics',
  });
});

test('double-click launcher starts the instructor dashboard script', async () => {
  const cmd = await readFile(new URL('../../instructor-dashboard.cmd', import.meta.url), 'utf8');
  assert.match(cmd, /node\s+tools\\instructor-dashboard\.mjs/i);
});
