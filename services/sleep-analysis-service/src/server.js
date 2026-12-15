'use strict';

const http = require('node:http');

const SERVICE_NAME = 'sleep-analysis-service';
const PORT = Number(process.env.PORT) || 3005;

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      return sendJson(res, 200, { service: SERVICE_NAME, status: 'ok' });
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
