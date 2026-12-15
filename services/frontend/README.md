# frontend

Frontend des Caffeine Trackers: installierbare PWA mit Übersicht, Erfassen, Schlafanalyse, Verlauf und Einstellungen.

**Status:** vollständig bedienbar, arbeitet mit lokalen Demo-Daten (Backend-Anbindung folgt).

## Technik

Kein Framework, kein Build-Schritt, keine Abhängigkeiten. Der Service liefert die statischen Dateien aus `public/` aus (ES-Module, SVG-Diagramme). Dadurch bleiben `npm install`, Dockerfile und CI unverändert.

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

## Daten und Backend-Anbindung

Alle Views greifen nur über `public/js/api.js` auf Daten zu. Heute speichert dieses Modul im `localStorage` des Browsers und erzeugt Demo-Daten (`demo-data.js`). Diese sind in der Oberfläche als «Demo» gekennzeichnet. Eine Garmin-Verbindung wird nicht simuliert: Der Status ist immer «Nicht verbunden».

Später ersetzt man die Funktionen in `api.js` durch `fetch`-Aufrufe (Getränke: caffeine-service, Profil: user-service, Schlaf: sleep-analysis-service, Garmin: garmin-service). Die Views bleiben unverändert.

Das Koffeinmodell (`caffeine.js`) ist eine Schätzung: Aufnahme über 30 Minuten, danach Abbau mit einstellbarer Halbwertszeit (Standard 5 Stunden).

## Garmin-Export importieren (Schlafzeiten, Phasen, Wochentage)

intervals.icu liefert nur Schlafdauer und Schlafwert. Für Einschlaf- und Aufwachzeiten sowie Schlafphasen liest die App den Datenexport von Garmin ein (Einstellungen, Garmin Connect). Die Datei wird nur im Browser gelesen (`js/zip.js`, `js/garmin-import.js`) und im `localStorage` gespeichert, nichts wird hochgeladen. Aus den Zeiten berechnet `js/rhythm.js` Durchschnitt, Regelmässigkeit, sozialen Jetlag und die Zeiten pro Wochentag. Die Schlafenszeit pro Wochentag fliesst in die Koffein-Empfehlungen ein.

Das Format (`…_sleepData.json`) ist aus der Dokumentation bekannt, aber nicht mit einem echten Export geprüft. Findet der Import keine Nächte, zeigt die App an, welche Dateien und Felder sie gesehen hat.

## Auf den Home-Bildschirm

- Installation funktioniert nur über **HTTPS** oder `localhost`. Auf dem Handy im lokalen Netz (`http://192.168.x.x:8080`) bietet der Browser sie nicht an.
- Android/Chrome: Browser-Menü, «App installieren» (oder Button unter Einstellungen).
- iPhone/Safari: Teilen-Symbol, «Zum Home-Bildschirm».

## Struktur

```text
frontend/
├── public/
│   ├── index.html, manifest.webmanifest, sw.js, icons/
│   ├── css/style.css            # Design (helles und dunkles Schema)
│   └── js/
│       ├── main.js              # Router, Navigation
│       ├── api.js               # Datenzugriff (heute Demo, später Microservices)
│       ├── demo-data.js         # erfundene Demo-Daten
│       ├── caffeine.js          # Koffeinmodell
│       ├── charts.js            # SVG-Diagramme
│       └── views/               # dashboard, add, sleep, history, settings
├── src/server.js                # statischer Server mit Health-Endpoint
└── test/                        # Server-, Modell- und Struktur-Tests
```
