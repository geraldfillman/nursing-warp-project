import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeCommand, normalizeState } from './controlProtocol.js';

const DEFAULT_STATE = Object.freeze({ sceneId: 'challenge', picks: Object.freeze([]), pending: null });
const MIME = Object.freeze({
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mov': 'video/quicktime',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
});

function toPath(value) {
  return value instanceof URL ? fileURLToPath(value) : value;
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function writeEvent(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function isInside(rootDir, filePath) {
  const relative = path.relative(rootDir, filePath);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}

async function serveStatic(req, res, rootDir) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);
  const safePath = pathname === '/' ? '/tablet/index.html' : pathname;
  let filePath = path.resolve(rootDir, `.${safePath}`);

  if (!isInside(rootDir, filePath)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      // Redirect bare directory requests (e.g. /app) to the trailing-slash
      // form (/app/). Relative URLs in the served index.html — the "three"
      // import map, ./src/main.js, the tablet's ./app.js — resolve against the
      // document base URL. Without the trailing slash that base is the parent
      // directory, so ./vendor/three.module.js 404s and the app never boots.
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { location: `${url.pathname}/${url.search}`, 'cache-control': 'no-store' });
        res.end();
        return;
      }
      filePath = path.join(filePath, 'index.html');
    }
    const fileInfo = info.isDirectory() ? await stat(filePath) : info;
    if (!fileInfo.isFile()) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    createReadStream(filePath).pipe(res);
  } catch {
    sendJson(res, 404, { error: 'Not found' });
  }
}

async function readManifestStatus(rootDir) {
  const manifestPath = path.join(rootDir, 'deploy', 'assets.manifest.json');
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    const entries = Object.entries(manifest.assets || {});
    const missing = [];
    const wrongSize = [];

    for (const [rel, expected] of entries) {
      try {
        const info = await stat(path.join(rootDir, rel));
        if (typeof expected.bytes === 'number' && info.size !== expected.bytes) {
          wrongSize.push({ path: rel, expected: expected.bytes, actual: info.size });
        }
      } catch {
        missing.push(rel);
      }
    }

    return {
      present: true,
      version: manifest.version ?? null,
      assetCount: entries.length,
      missing,
      wrongSize,
    };
  } catch (error) {
    return {
      present: false,
      version: null,
      assetCount: 0,
      missing: [],
      wrongSize: [],
      error: error.message || 'manifest unavailable',
    };
  }
}

async function diagnostics(req, rootDir, clients, latestState) {
  const host = req.headers.host || 'localhost:8080';
  const baseUrl = `http://${host}`;
  const manifest = await readManifestStatus(rootDir);

  return {
    ok: manifest.present && manifest.missing.length === 0 && manifest.wrongSize.length === 0,
    state: latestState,
    sseClients: clients.size,
    manifest,
    urls: {
      cylinder: `${baseUrl}/app/index.html?igloo=1`,
      cylinderDebug: `${baseUrl}/app/index.html?igloo=1&debug=1`,
      tablet: `${baseUrl}/tablet/`,
      state: `${baseUrl}/state`,
      events: `${baseUrl}/events`,
    },
  };
}

export function createControlServer({ rootDir = new URL('../..', import.meta.url) } = {}) {
  const clients = new Set();
  let latestState = DEFAULT_STATE;
  const resolvedRoot = path.resolve(toPath(rootDir));

  function broadcast(event, data) {
    for (const res of clients) writeEvent(res, event, data);
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      if (req.method === 'GET' && url.pathname === '/events') {
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store',
          connection: 'keep-alive',
        });
        res.flushHeaders?.();
        res.write(': connected\n\n');
        clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/command') {
        const command = normalizeCommand(await readJson(req));
        broadcast('command', command);
        sendJson(res, 200, { ok: true, command });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/state') {
        sendJson(res, 200, latestState);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/diagnostics') {
        sendJson(res, 200, await diagnostics(req, resolvedRoot, clients, latestState));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/state') {
        latestState = normalizeState(await readJson(req));
        broadcast('state', latestState);
        sendJson(res, 200, { ok: true, state: latestState });
        return;
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        await serveStatic(req, res, resolvedRoot);
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed' });
    } catch (error) {
      sendJson(res, 400, { error: error.message || 'Bad request' });
    }
  });
}
