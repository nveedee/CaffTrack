'use strict';

// Prüft, ob jeder Service die erwartete Struktur hat und in docker-compose.yml eingetragen ist.
const fs = require('node:fs');
const path = require('node:path');
const services = require('../services.json');

const root = path.join(__dirname, '..', '..');
const requiredFiles = ['README.md', 'package.json', 'src/server.js', 'test/health.test.js'];
const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');

const errors = [];

for (const { name, port } of services) {
  for (const file of requiredFiles) {
    if (!fs.existsSync(path.join(root, 'services', name, file))) {
      errors.push(`${name}: Datei fehlt: ${file}`);
    }
  }
  if (!compose.includes(`${name}:`)) {
    errors.push(`${name}: fehlt in docker-compose.yml`);
  }
  if (!compose.includes(`"${port}:${port}"`)) {
    errors.push(`${name}: Port ${port} nicht in docker-compose.yml gemappt`);
  }
  const server = fs.readFileSync(path.join(root, 'services', name, 'src/server.js'), 'utf8');
  if (!server.includes(`|| ${port}`)) {
    errors.push(`${name}: Standardport in server.js ist nicht ${port}`);
  }
}

const onDisk = fs.readdirSync(path.join(root, 'services'), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);
for (const dir of onDisk) {
  if (!services.some((s) => s.name === dir)) {
    errors.push(`${dir}: Ordner ist nicht in scripts/services.json eingetragen`);
  }
}

if (errors.length > 0) {
  console.error('Service-Check fehlgeschlagen:');
  errors.forEach((e) => console.error(` - ${e}`));
  process.exit(1);
}
console.log(`Service-Check OK (${services.length} Services)`);
