import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import { createControlServer } from '../src/controlServer.js';

async function readUntil(reader, pattern) {
  const decoder = new TextDecoder();
  let text = '';
  while (!pattern.test(text)) {
    const chunk = await reader.read();
    if (chunk.done) break;
    text += decoder.decode(chunk.value);
  }
  return text;
}

async function startTestServer(options = {}) {
  const server = createControlServer({ rootDir: new URL('..', import.meta.url), ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}


test('defaults to the welcome scene for new sessions', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const response = await fetch(`${baseUrl}/state`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      sceneId: 'welcome',
      picks: [],
      pending: null,
    });
  } finally {
    await close();
  }
});

test('broadcasts tablet commands over server-sent events', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const events = await fetch(`${baseUrl}/events`);
    const reader = events.body.getReader();

    const response = await fetch(`${baseUrl}/command`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'select', patient: 'D' }),
    });

    assert.equal(response.status, 200);
    const text = await readUntil(reader, /event: command/);
    assert.match(text, /event: command/);
    assert.match(text, /"patient":"D"/);
    await reader.cancel();
  } finally {
    await close();
  }
});

test('stores latest scenario state for reconnecting tablet clients', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const update = await fetch(`${baseUrl}/state`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sceneId: 'challenge', picks: ['E'], pending: 'C' }),
    });

    assert.equal(update.status, 200);
    const response = await fetch(`${baseUrl}/state`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      sceneId: 'challenge',
      picks: ['E'],
      pending: 'C',
    });
  } finally {
    await close();
  }
});

test('routes namespaced instructor API through injected handler', async () => {
  const calls = [];
  const { baseUrl, close } = await startTestServer({
    instructorApi: async (req, res, url) => {
      if (url.pathname !== '/api/instructor/status') return false;
      calls.push({ method: req.method, pathname: url.pathname });
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, data: { urls: { instructorDashboard: '/instructor/' } } }));
      return true;
    },
  });
  try {
    const response = await fetch(`${baseUrl}/api/instructor/status`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).ok, true);
    assert.deepEqual(calls, [{ method: 'GET', pathname: '/api/instructor/status' }]);
  } finally {
    await close();
  }
});
