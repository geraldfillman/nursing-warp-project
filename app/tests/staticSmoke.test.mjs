import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import { createControlServer } from '../src/controlServer.js';

async function withServer(run) {
  const server = createControlServer({ rootDir: new URL('../..', import.meta.url) });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('serves the tablet dashboard and Igloo WebView HTML', async () => {
  await withServer(async (baseUrl) => {
    const tablet = await fetch(`${baseUrl}/tablet/`);
    assert.equal(tablet.status, 200);
    assert.match(await tablet.text(), /Nursing Prioritization Tablet/);

    const igloo = await fetch(`${baseUrl}/app/index.html?igloo=1&debug=1`);
    assert.equal(igloo.status, 200);
    assert.match(await igloo.text(), /debug-readout/);
  });
});

test('served inspect surfaces do not include removed review-video controls', async () => {
  await withServer(async (baseUrl) => {
    const tabletJs = await fetch(`${baseUrl}/tablet/app.js`);
    assert.equal(tabletJs.status, 200);
    const tabletSource = await tabletJs.text();
    assert.doesNotMatch(tabletSource, /Play review on Igloo|Stop review video|type:\s*['"]clip['"]/);

    const appJs = await fetch(`${baseUrl}/app/src/main.js`);
    assert.equal(appJs.status, 200);
    const appSource = await appJs.text();
    assert.doesNotMatch(appSource, /clip-overlay|syncClipOverlay|YouTube|iframe|type:\s*['"]clip['"]/);
  });
});

test('redirects bare directory routes to the trailing-slash form', async () => {
  await withServer(async (baseUrl) => {
    // /app must 301 to /app/ so the "three" import map resolves; following the
    // redirect must land on the operator HTML that loads ./src/main.js.
    const bare = await fetch(`${baseUrl}/app`, { redirect: 'manual' });
    assert.equal(bare.status, 301);
    assert.equal(bare.headers.get('location'), '/app/');

    // The query string (?igloo=1) must survive the redirect.
    const withQuery = await fetch(`${baseUrl}/app?igloo=1`, { redirect: 'manual' });
    assert.equal(withQuery.status, 301);
    assert.equal(withQuery.headers.get('location'), '/app/?igloo=1');

    // Following the redirect serves the operator app, import map intact.
    const followed = await fetch(`${baseUrl}/app`);
    assert.equal(followed.status, 200);
    const html = await followed.text();
    assert.match(html, /"three": "\.\/vendor\/three\.module\.js"/);
    assert.match(html, /\.\/src\/main\.js/);

    // Same footgun affected the tablet mount at /tablet vs /tablet/.
    const tablet = await fetch(`${baseUrl}/tablet`, { redirect: 'manual' });
    assert.equal(tablet.status, 301);
    assert.equal(tablet.headers.get('location'), '/tablet/');
  });
});
