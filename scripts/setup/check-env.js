'use strict';

// Prüft die lokalen Voraussetzungen (Node.js ist Pflicht, Docker optional).
const { spawnSync } = require('node:child_process');

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(`Node.js 22 oder neuer erforderlich (gefunden: ${process.versions.node})`);
  process.exit(1);
}
console.log(`Node.js ${process.versions.node}: OK`);

const docker = spawnSync('docker', ['compose', 'version'], { encoding: 'utf8' });
if (docker.status === 0) {
  console.log(`Docker Compose: OK (${docker.stdout.trim()})`);
} else {
  console.log('Docker Compose: nicht gefunden (nur für den Docker-Betrieb nötig)');
}
