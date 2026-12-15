'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer } = require('../src/server');
const { normalize } = require('../src/intervals');

const listen = (server) => new Promise((resolve) => server.listen(0, () => resolve(server)));
const base = (s) => `http://127.0.0.1:${s.address().port}`;

function withEnv(vars, fn) {
  const old = {};
  for (const k of Object.keys(vars)) { old[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  return fn().finally(() => { for (const k of Object.keys(old)) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; } });
}

test('normalize: nur Tage mit Schlafdauer, sortiert, in Minuten', () => {
  const out = normalize([
    { id: '2026-12-14', sleepSecs: 27000, sleepScore: 82 },
    { id: '2026-12-12', sleepSecs: 25200 },
    { id: '2026-12-13' },
  ]);
  assert.deepEqual(out.map((e) => [e.date, e.asleepMin, e.score]), [['2026-12-12', 420, null], ['2026-12-14', 450, 82]]);
});

test('GET /sleep ohne Konfiguration liefert 503', async () => {
  await withEnv({ INTERVALS_ATHLETE_ID: undefined, INTERVALS_API_KEY: undefined }, async () => {
    const server = await listen(createServer());
    try {
      assert.equal((await fetch(`${base(server)}/sleep`)).status, 503);
      assert.deepEqual(await (await fetch(`${base(server)}/status`)).json(), { configured: false, source: 'intervals.icu' });
    } finally { server.close(); }
  });
});

test('GET /sleep ruft intervals.icu mit Basic-Auth auf und gibt normierte Daten zurück', async () => {
  let seen;
  const upstream = await listen(http.createServer((req, res) => {
    seen = { url: req.url, auth: req.headers.authorization };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([{ id: '2026-12-14', sleepSecs: 27000, sleepScore: 82 }]));
  }));
  await withEnv({ INTERVALS_ATHLETE_ID: 'i1', INTERVALS_API_KEY: 'geheim', INTERVALS_BASE_URL: base(upstream) }, async () => {
    const server = await listen(createServer());
    try {
      const body = await (await fetch(`${base(server)}/sleep?days=7`)).json();
      assert.equal(body.sleep[0].asleepMin, 450);
      assert.match(seen.url, /^\/api\/v1\/athlete\/i1\/wellness\?oldest=\d{4}-\d{2}-\d{2}&newest=\d{4}-\d{2}-\d{2}$/);
      assert.equal(seen.auth, `Basic ${Buffer.from('API_KEY:geheim').toString('base64')}`);
    } finally { server.close(); }
  });
  upstream.close();
});

test('falscher Schlüssel: 502 upstream_auth, Schlüssel erscheint nicht in der Antwort', async () => {
  const upstream = await listen(http.createServer((req, res) => { res.writeHead(401); res.end(); }));
  await withEnv({ INTERVALS_ATHLETE_ID: 'i1', INTERVALS_API_KEY: 'geheim', INTERVALS_BASE_URL: base(upstream) }, async () => {
    const server = await listen(createServer());
    try {
      const res = await fetch(`${base(server)}/sleep`);
      assert.equal(res.status, 502);
      const text = await res.text();
      assert.match(text, /upstream_auth/);
      assert.ok(!text.includes('geheim'));
    } finally { server.close(); }
  });
  upstream.close();
});
