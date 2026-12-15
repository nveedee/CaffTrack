'use strict';

const http = require('node:http');
const { fetchSleep, isConfigured } = require('./intervals');

const SERVICE_NAME = 'garmin-service';
const PORT = Number(process.env.PORT) || 3004;

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function handleSleep(url, res) {
  if (!isConfigured()) return sendJson(res, 503, { error: 'not_configured' });
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 30));
  try {
    return sendJson(res, 200, { source: 'intervals.icu', sleep: await fetchSleep(days) });
  } catch (err) {
    const auth = err.upstreamStatus === 401 || err.upstreamStatus === 403;
    console.error(`${SERVICE_NAME}: ${err.message}`);
    return sendJson(res, 502, { error: auth ? 'upstream_auth' : 'upstream_error' });
  }
}

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { service: SERVICE_NAME, status: 'ok' });
    }
    if (req.method === 'GET' && url.pathname === '/status') {
      return sendJson(res, 200, { configured: isConfigured(), source: 'intervals.icu' });
    }
    if (req.method === 'GET' && url.pathname === '/sleep') {
      return handleSleep(url, res);
    }
    return sendJson(res, 404, { error: 'Not Found' });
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
