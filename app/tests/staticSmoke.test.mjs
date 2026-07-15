import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

import { createControlServer } from '../src/controlServer.js';
import { SCENE_IMAGES, INSPECT_IMAGES } from '../src/sceneGraph.js';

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

    const instructor = await fetch(`${baseUrl}/instructor/`);
    assert.equal(instructor.status, 200);
    assert.match(await instructor.text(), /Instructor Dashboard/);
  });
});

test('serves every Git-tracked equirectangular scene image', async () => {
  await withServer(async (baseUrl) => {
    const sources = [SCENE_IMAGES.room, ...Object.values(INSPECT_IMAGES)];

    for (const src of sources) {
      const asset = await fetch(new URL(`/app/${src}`, baseUrl));
      assert.equal(asset.status, 200, `${src} must be served`);
      assert.match(asset.headers.get('content-type') || '', /^image\/jpeg/);
      const bytes = (await asset.arrayBuffer()).byteLength;
      assert.ok(bytes > 100_000, `${src} must contain a full scene frame`);
    }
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

    const instructor = await fetch(`${baseUrl}/instructor`, { redirect: 'manual' });
    assert.equal(instructor.status, 301);
    assert.equal(instructor.headers.get('location'), '/instructor/');
  });
});
