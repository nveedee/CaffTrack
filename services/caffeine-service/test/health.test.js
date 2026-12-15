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

test('unbekannter Pfad liefert 404', async () => {
  const server = await start();
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/gibt-es-nicht`);
    assert.equal(res.status, 404);
  } finally {
    server.close();
  }
});
