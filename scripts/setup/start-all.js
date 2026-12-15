'use strict';

// Startet alle Services lokal als getrennte Prozesse. Beenden mit Ctrl+C.
const { spawn } = require('node:child_process');
const path = require('node:path');
const services = require('../services.json');

let stopping = false;

const children = services.map(({ name, port }) => {
  const child = spawn('node', ['src/server.js'], {
    cwd: path.join(__dirname, '..', '..', 'services', name),
    env: { ...process.env, PORT: String(port) },
    stdio: 'inherit',
  });
  child.on('exit', (code) => {
    if (code && !stopping) {
      console.error(`${name} beendet mit Code ${code}. Alle Services werden gestoppt.`);
      stopAll(1);
    }
  });
  return child;
});

function stopAll(exitCode = 0) {
  stopping = true;
  children.forEach((c) => c.kill());
  process.exit(exitCode);
}
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
