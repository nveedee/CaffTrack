# sleep-analysis-service

Analysiert Schlafdaten und vergleicht sie mit dem Koffeinkonsum.

**Status:** Platzhalter (Meilenstein 1) – noch keine Business-Logik.

## Geplante Aufgaben

- Schlafqualität auswerten
- Koffeinkonsum und Schlafqualität vergleichen

## Endpunkte

| Methode | Pfad      | Beschreibung                                  |
|---------|-----------|-----------------------------------------------|
| GET     | `/health` | Liefert `{"service":"sleep-analysis-service","status":"ok"}` |

## Starten

```bash
# im Verzeichnis dieses Services
npm start            # Standardport 3005, änderbar mit PORT=...
npm test             # Health-Endpoint-Test
```

Test: `curl http://localhost:3005/health`

## Struktur

```text
sleep-analysis-service/
├── src/server.js        # HTTP-Server mit Health-Endpoint
├── test/health.test.js  # Test mit dem eingebauten Node-Test-Runner
├── package.json
└── README.md
```
