# caffeine-service

Erfasst Koffeinkonsum (Getränk, Menge, Zeitpunkt).

**Status:** Platzhalter (Meilenstein 1) – noch keine Business-Logik.

## Geplante Aufgaben

- Koffeineinträge erfassen, ändern und löschen
- Menge und Zeitpunkt der Einnahme speichern
- Einträge pro Benutzer abfragen

## Endpunkte

| Methode | Pfad      | Beschreibung                                  |
|---------|-----------|-----------------------------------------------|
| GET     | `/health` | Liefert `{"service":"caffeine-service","status":"ok"}` |

## Starten

```bash
# im Verzeichnis dieses Services
npm start            # Standardport 3002, änderbar mit PORT=...
npm test             # Health-Endpoint-Test
```

Test: `curl http://localhost:3002/health`

## Struktur

```text
caffeine-service/
├── src/server.js        # HTTP-Server mit Health-Endpoint
├── test/health.test.js  # Test mit dem eingebauten Node-Test-Runner
├── package.json
└── README.md
```
