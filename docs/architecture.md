# Architektur

Stand: Meilenstein 1 (Grundgerüst). Die Services enthalten noch keine Business-Logik.

## Übersicht

```text
                ┌──────────────────┐
                │   user-service   │  :3001
                └──────────────────┘
┌──────────────────┐   ┌─────────────────────┐
│ caffeine-service │──▶│ calculation-service │  :3002 → :3003
└──────────────────┘   └─────────────────────┘
                                │
┌──────────────────┐   ┌──────────────────────────┐
│  garmin-service  │──▶│ sleep-analysis-service   │  :3004 → :3005
└──────────────────┘   └──────────────────────────┘
```

Die Pfeile zeigen die **geplante** Datenrichtung. Heute gibt es noch keine Aufrufe zwischen den Services.

## Services

| Service                  | Port | Verantwortung                                          |
|--------------------------|------|--------------------------------------------------------|
| `user-service`           | 3001 | Benutzer und Profildaten                               |
| `caffeine-service`       | 3002 | Koffeinkonsum erfassen (Menge, Zeitpunkt)              |
| `calculation-service`    | 3003 | Koffeinabbau schätzen                                  |
| `garmin-service`         | 3004 | Garmin-Connect-Anbindung, Schlafdaten importieren      |
| `sleep-analysis-service` | 3005 | Schlaf auswerten und mit Koffeinkonsum vergleichen     |
| `frontend`               | 8080 | Installierbare PWA (Manifest, Service Worker, Icons)   |

## Technische Entscheidungen

- **Node.js 22 ohne externe Abhängigkeiten.** Server (`node:http`) und Tests (`node:test`) nutzen nur die Standardbibliothek. Es gibt kein `npm install` und keine `node_modules`.
- **Ein Service = ein Ordner** mit eigener `package.json`, eigener Startdatei und eigenem Test. Jeder Service kann einzeln gestartet werden.
- **Ein gemeinsames Dockerfile** im Hauptverzeichnis. Das Build-Argument `SERVICE` wählt aus, welcher Service in das Image kommt.
- **Health-Endpoint:** `GET /health` liefert `{"service":"<name>","status":"ok"}`. Er dient Tests, Docker-Healthcheck und Smoke-Test.
- **Konfiguration über Umgebungsvariablen** (`PORT`). Geheimnisse wie Garmin-Zugangsdaten werden nie eingecheckt.
- **Gemeinsame Service-Liste** in `scripts/services.json`, genutzt von Struktur-Check, Smoke-Test und `start-all`.

## Noch offen (spätere Meilensteine)

- Datenhaltung (z. B. Datenbank pro Service)
- Kommunikation zwischen den Services
- Anbindung an Garmin Connect
- Frontend
