# garmin-service

Bindet Garmin Connect an und importiert Schlafdaten.

**Status:** Platzhalter (Meilenstein 1) – noch keine Business-Logik.

## Geplante Aufgaben

- Anbindung an Garmin Connect
- Schlafdaten importieren

**Hinweis:** Zugangsdaten und API-Schlüssel gehören nie ins Repository, sondern in Umgebungsvariablen (siehe `.gitignore`).

## Endpunkte

| Methode | Pfad      | Beschreibung                                  |
|---------|-----------|-----------------------------------------------|
| GET     | `/health` | Liefert `{"service":"garmin-service","status":"ok"}` |

## Starten

```bash
# im Verzeichnis dieses Services
npm start            # Standardport 3004, änderbar mit PORT=...
npm test             # Health-Endpoint-Test
```

Test: `curl http://localhost:3004/health`

## Struktur

```text
garmin-service/
├── src/server.js        # HTTP-Server mit Health-Endpoint
├── test/health.test.js  # Test mit dem eingebauten Node-Test-Runner
├── package.json
└── README.md
```

## Schlafdaten von intervals.icu

`GET /sleep?days=30` liefert die Schlafdaten aus intervals.icu (dort sind die Garmin-Daten synchronisiert), `GET /status` zeigt, ob der Zugang eingerichtet ist.

Einrichten: In intervals.icu unter Settings, Developer Settings einen API-Schlüssel erzeugen. Im Projektstamm `.env.example` nach `.env` kopieren und `INTERVALS_ATHLETE_ID` und `INTERVALS_API_KEY` eintragen. `.env` wird nicht ins Git übernommen. Ohne Zugangsdaten antwortet `/sleep` mit 503, und das Frontend zeigt Demo-Daten. Übernommen werden Dauer und Qualität pro Nacht.
