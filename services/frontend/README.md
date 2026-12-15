# frontend

Frontend des Caffeine Trackers als installierbare PWA (Home-Bildschirm).

**Status:** Platzhalter (Meilenstein 1) – nur Startseite, Manifest, Service Worker und Icons.

## Endpunkte

| Methode | Pfad      | Beschreibung                                      |
|---------|-----------|---------------------------------------------------|
| GET     | `/health` | Liefert `{"service":"frontend","status":"ok"}`    |
| GET     | `/*`      | Statische Dateien aus `public/`                   |

## Starten

```bash
npm start            # Standardport 8080, änderbar mit PORT=...
npm test
```

App: <http://localhost:8080>

## Auf den Home-Bildschirm

- Installation funktioniert nur über **HTTPS** oder `localhost`. Auf dem Handy im lokalen Netz (`http://192.168.x.x:8080`) bietet der Browser sie nicht an; dafür braucht es HTTPS (z. B. Deployment oder ein Tunnel).
- Android/Chrome: Button «Zum Startbildschirm hinzufügen» oder Browser-Menü.
- iPhone/Safari: Teilen-Symbol, «Zum Home-Bildschirm».

## Struktur

```text
frontend/
├── public/              # index.html, manifest.webmanifest, sw.js, Icons
├── src/server.js        # statischer Server mit Health-Endpoint
├── test/health.test.js
└── package.json
```
