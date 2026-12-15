# Caffeine Tracker

Koffein-Tracker mit Garmin-Schlafanalyse, umgesetzt als Microservices-Projekt.

**Modul 321 – Projekt Microservices · Gruppe 7**

## Gruppenmitglieder

- Noel von Däniken
- Ron Holti
- Philipp Egger

## Projektbeschreibung

Der Caffeine Tracker soll Koffeinkonsum erfassen, den Koffeinabbau schätzen und die Daten mit Schlafdaten aus Garmin Connect vergleichen.

**Stand Meilenstein 1:** Das Repository enthält ein lauffähiges Grundgerüst. Alle Services starten und beantworten `GET /health`, enthalten aber noch keine Business-Logik.

## Projektziele

- Koffeinkonsum erfassen (Kaffee, Energy-Drinks usw.)
- Menge und Zeitpunkt der Einnahme speichern
- Koffeinabbau schätzen
- Garmin Connect anbinden und Schlafdaten importieren
- Koffeinkonsum und Schlafqualität vergleichen

## Microservices

| Service                  | Port | Aufgabe (geplant)                                  |
|--------------------------|------|----------------------------------------------------|
| `user-service`           | 3001 | Benutzer und Profildaten                           |
| `caffeine-service`       | 3002 | Koffeinkonsum erfassen                             |
| `calculation-service`    | 3003 | Koffeinabbau berechnen                             |
| `garmin-service`         | 3004 | Garmin-Connect-Anbindung, Schlafdaten importieren  |
| `sleep-analysis-service` | 3005 | Schlaf analysieren und mit Koffein vergleichen     |
| `frontend`               | 8080 | Installierbare PWA (Home-Bildschirm), Platzhalter  |

Mehr dazu in [docs/architecture.md](docs/architecture.md).

## Verzeichnisstruktur

```text
caffeine-tracker/
├── services/
│   ├── user-service/
│   ├── caffeine-service/
│   ├── calculation-service/
│   ├── garmin-service/
│   └── sleep-analysis-service/     # je: src/server.js, test/, package.json, README.md
├── scripts/
│   ├── ci/                         # Struktur-Check und Smoke-Test (von der Pipeline genutzt)
│   ├── setup/                      # Umgebungs-Check und lokaler Start aller Services
│   └── services.json               # Liste der Services und Ports
├── .github/workflows/ci.yml        # GitHub-Actions-Pipeline
├── docs/architecture.md
├── Dockerfile                      # gemeinsames Dockerfile für alle Services
├── docker-compose.yml
├── package.json                    # Skripte für das Gesamtprojekt
├── .gitignore
└── README.md
```

## Voraussetzungen

- [Node.js](https://nodejs.org/) 22 oder neuer
- [Docker](https://www.docker.com/) mit Docker Compose (nur für den Docker-Betrieb)
- Git

## Installation

Es gibt keine externen Abhängigkeiten, also kein `npm install`.

```bash
git clone <URL-des-Repositories>
cd caffeine-tracker
npm run setup      # prüft Node.js und Docker
```

## Starten (lokal ohne Docker)

Alle Services gemeinsam (Beenden mit Ctrl+C):

```bash
npm run start:all
```

Einen einzelnen Service:

```bash
cd services/user-service
npm start                  # Port 3001, änderbar mit PORT=4000 npm start
```

Prüfen, ob die Services laufen:

```bash
curl http://localhost:3001/health
# {"service":"user-service","status":"ok"}

npm run smoke              # prüft alle fünf Health-Endpoints
```

## Tests

```bash
npm run check              # Struktur-Check (Dateien, Ports, docker-compose.yml)
npm test                   # Tests aller Services
```

## Docker

```bash
docker compose up --build -d              # alle Services bauen und starten
docker compose up --build user-service    # nur einen Service (im Vordergrund)
docker compose ps                         # Status und Healthchecks
docker compose logs -f                    # Logs
npm run smoke                             # Health-Endpoints prüfen
docker compose down                       # stoppen und entfernen
```

Alle Services verwenden das gemeinsame `Dockerfile`. Das Build-Argument `SERVICE` legt fest, welcher Service ins Image kommt. Die Ports 3001–3005 werden auf den Host gemappt.

## Pipeline (GitHub Actions)

Datei: [.github/workflows/ci.yml](.github/workflows/ci.yml). Sie startet bei jedem **Push** und jedem **Pull Request**.

| Job      | Schritte                                                                                  |
|----------|-------------------------------------------------------------------------------------------|
| `test`   | `npm run check` (Service-Struktur), `npm test` (Tests aller Services)                     |
| `docker` | `docker compose config`, Images bauen und starten, `npm run smoke` (Health-Endpoints)     |

Der Job `docker` läuft erst, wenn `test` erfolgreich war. Den Status zeigt GitHub als grünen Haken oder rotes Kreuz am Commit bzw. Pull Request, Details im Tab **Actions**.

Die gleichen Schritte lassen sich lokal ausführen: `npm run check`, `npm test`, `docker compose up --build -d`, `npm run smoke`.

## Hinweise

- Zugangsdaten (z. B. für Garmin) kommen später in Umgebungsvariablen bzw. eine `.env`-Datei. Diese ist in `.gitignore` ausgeschlossen und darf nie eingecheckt werden.
