'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const SERVICE_NAME = 'frontend';
const PORT = Number(process.env.PORT) || 8080;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// Leitet /api/garmin/* an den garmin-service weiter, damit der Browser nur diesen Server anspricht
// (kein CORS, und der garmin-service muss nicht nach aussen erreichbar sein).
const PROXY = { '/api/sleep': '/sleep', '/api/garmin/status': '/status' };

async function proxy(req, res, target, search) {
  const base = (process.env.GARMIN_SERVICE_URL || 'http://localhost:3004').replace(/\/$/, '');
  try {
    const up = await fetch(`${base}${target}${search}`, { signal: AbortSignal.timeout(10000) });
    res.writeHead(up.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(await up.text());
  } catch {
    sendJson(res, 502, { error: 'garmin-service nicht erreichbar' });
  }
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method Not Allowed' });
    const [rawPath, ...q] = req.url.split('?');
    const urlPath = decodeURIComponent(rawPath);
    if (PROXY[urlPath]) return proxy(req, res, PROXY[urlPath], q.length ? `?${q.join('?')}` : '');
    if (urlPath === '/health') {
      return sendJson(res, 200, { service: SERVICE_NAME, status: 'ok' });
    }
    const file = path.normalize(path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath));
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return sendJson(res, 404, { error: 'Not Found' });
    fs.readFile(file, (err, data) => {
      if (err) return sendJson(res, 404, { error: 'Not Found' });
      const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' };
      // Service Worker darf nie veraltet aus dem Cache kommen.
      if (path.basename(file) === 'sw.js') headers['Cache-Control'] = 'no-cache';
      res.writeHead(200, headers);
      res.end(data);
    });
  });
}

// Nur starten, wenn die Datei direkt ausgeführt wird (nicht beim Import in Tests).
if (require.main === module) {
  const server = createServer();
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`${SERVICE_NAME}: Port ${PORT} ist schon belegt. Anderen Prozess beenden oder PORT=... setzen.`);
    } else {
      console.error(`${SERVICE_NAME}: ${err.message}`);
    }
    process.exit(1);
  });
  server.listen(PORT, () => {
    console.log(`${SERVICE_NAME} läuft auf Port ${PORT}`);
  });
}

module.exports = { createServer, SERVICE_NAME };
