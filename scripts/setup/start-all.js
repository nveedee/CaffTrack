'use strict';

// Startet alle Services lokal als getrennte Prozesse. Beenden mit Ctrl+C.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const services = require('../services.json');

// Optionale Zugangsdaten aus .env im Projektstamm (siehe .env.example) in die Umgebung laden.
function loadDotEnv() {
  const file = path.join(__dirname, '..', '..', '.env');
  if (!fs.existsSync(file)) return {};
  const vars = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !line.trim().startsWith('#')) vars[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return vars;
}
const dotEnv = loadDotEnv();

let stopping = false;

const children = services.map(({ name, port }) => {
  const child = spawn('node', ['src/server.js'], {
    cwd: path.join(__dirname, '..', '..', 'services', name),
    env: { ...dotEnv, ...process.env, PORT: String(port) },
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
