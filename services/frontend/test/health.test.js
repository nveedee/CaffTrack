'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, SERVICE_NAME } = require('../src/server');

function start() {
  return new Promise((resolve) => {
    const server = createServer().listen(0, () => resolve(server));
  });
}

test('GET /health liefert Status ok', async () => {
  const server = await start();
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { service: SERVICE_NAME, status: 'ok' });
  } finally {
    server.close();
  }
});

test('PWA-Dateien werden ausgeliefert', async () => {
  const server = await start();
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const p of ['/', '/manifest.webmanifest', '/sw.js', '/css/style.css', '/js/main.js', '/icons/icon-192.png', '/icons/icon-512.png']) {
      assert.equal((await fetch(base + p)).status, 200, p);
    }
    const manifest = await (await fetch(`${base}/manifest.webmanifest`)).json();
    assert.equal(manifest.display, 'standalone');
  } finally {
    server.close();
  }
});

test('Pfad ausserhalb von public/ und unbekannter Pfad liefern 404', async () => {
  const server = await start();
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    assert.equal((await fetch(`${base}/gibt-es-nicht`)).status, 404);
    assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 404);
  } finally {
    server.close();
  }
});

test('/api/sleep wird an den garmin-service weitergeleitet, bei Ausfall 502', async () => {
  const http = require('node:http');
  const upstream = await new Promise((r) => {
    const s = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ via: req.url })); });
    s.listen(0, () => r(s));
  });
  const server = await start();
  const old = process.env.GARMIN_SERVICE_URL;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    process.env.GARMIN_SERVICE_URL = `http://127.0.0.1:${upstream.address().port}`;
    assert.deepEqual(await (await fetch(`${base}/api/sleep?days=7`)).json(), { via: '/sleep?days=7' });
    upstream.close();
    process.env.GARMIN_SERVICE_URL = 'http://127.0.0.1:1';
    assert.equal((await fetch(`${base}/api/sleep`)).status, 502);
  } finally {
    if (old === undefined) delete process.env.GARMIN_SERVICE_URL; else process.env.GARMIN_SERVICE_URL = old;
    server.close();
    upstream.close();
  }
});
