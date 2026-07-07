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

async function startTestServer() {
  const server = createControlServer({ rootDir: new URL('..', import.meta.url) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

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

test('diagnostics reports state, SSE clients, and manifest readiness', async () => {
  const server = createControlServer({ rootDir: new URL('../..', import.meta.url) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fetch(`${baseUrl}/state`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sceneId: 'review', picks: ['E', 'C', 'D', 'B', 'A'], pass: 1 }),
    });

    const response = await fetch(`${baseUrl}/diagnostics`);
    assert.equal(response.status, 200);
    const body = await response.json();

    assert.equal(body.ok, true);
    assert.deepEqual(body.state, { sceneId: 'review', picks: ['E', 'C', 'D', 'B', 'A'], pending: null });
    assert.equal(body.sseClients, 0);
    assert.equal(body.manifest.present, true);
    assert.ok(body.manifest.assetCount >= 8);
    assert.deepEqual(body.manifest.missing, []);
    assert.ok(body.urls.cylinder.includes('/app/index.html?igloo=1'));
    assert.ok(body.urls.tablet.endsWith('/tablet/'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
