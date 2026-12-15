# calculation-service

Berechnet den geschätzten Koffeinabbau im Körper.

**Status:** Platzhalter (Meilenstein 1) – noch keine Business-Logik.

## Geplante Aufgaben

- Koffeinabbau anhand von Menge und Zeitpunkt schätzen
- Verbleibende Koffeinmenge zu einem Zeitpunkt berechnen

## Endpunkte

| Methode | Pfad      | Beschreibung                                  |
|---------|-----------|-----------------------------------------------|
| GET     | `/health` | Liefert `{"service":"calculation-service","status":"ok"}` |

## Starten

```bash
# im Verzeichnis dieses Services
npm start            # Standardport 3003, änderbar mit PORT=...
npm test             # Health-Endpoint-Test
```

Test: `curl http://localhost:3003/health`

## Struktur

```text
calculation-service/
├── src/server.js        # HTTP-Server mit Health-Endpoint
├── test/health.test.js  # Test mit dem eingebauten Node-Test-Runner
├── package.json
└── README.md
```
