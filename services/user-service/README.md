# user-service

Verwaltet die Benutzer des Caffeine Trackers.

**Status:** Platzhalter (Meilenstein 1) – noch keine Business-Logik.

## Geplante Aufgaben

- Benutzer registrieren und verwalten
- Profildaten speichern (z. B. Körpergewicht für die Koffeinberechnung)

## Endpunkte

| Methode | Pfad      | Beschreibung                                  |
|---------|-----------|-----------------------------------------------|
| GET     | `/health` | Liefert `{"service":"user-service","status":"ok"}` |

## Starten

```bash
# im Verzeichnis dieses Services
npm start            # Standardport 3001, änderbar mit PORT=...
npm test             # Health-Endpoint-Test
```

Test: `curl http://localhost:3001/health`

## Struktur

```text
user-service/
├── src/server.js        # HTTP-Server mit Health-Endpoint
├── test/health.test.js  # Test mit dem eingebauten Node-Test-Runner
├── package.json
└── README.md
```
