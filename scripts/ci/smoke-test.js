'use strict';

// Ruft /health aller Services auf (z. B. nach "docker compose up" oder "npm run start:all").
// Wiederholt den Versuch bis zu 30 Sekunden, damit Container Zeit zum Starten haben.
const services = require('../services.json');

const host = process.env.HOST || 'localhost';
const timeoutMs = 30000;

async function waitForHealth({ name, port }) {
  const url = `http://${host}:${port}/health`;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      const body = await res.json();
      if (res.ok && body.status === 'ok') {
        console.log(`OK    ${name} (${url})`);
        return true;
      }
    } catch {
      // Service noch nicht erreichbar, erneut versuchen
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.error(`FEHLER ${name} (${url}) antwortet nicht`);
  return false;
}

(async () => {
  const results = await Promise.all(services.map(waitForHealth));
  process.exit(results.every(Boolean) ? 0 : 1);
})();
