// Datenzugriff der Oberfläche. Die Views kennen nur dieses Modul.
//
// Heute: Demo-Anbieter, der alles im localStorage des Browsers hält.
// Später: dieselben Funktionen rufen per fetch die Microservices auf, z. B.
//   listDrinks / addDrink / removeDrink  -> caffeine-service     (Port 3002)
//   getSettings / saveSettings           -> user-service         (Port 3001)
//   listSleep                            -> sleep-analysis-service (Port 3005)
//   getGarminStatus                      -> garmin-service       (Port 3004)
// Die Signaturen bleiben gleich, die Views müssen nicht angepasst werden.
import { createDemoDrinks, createDemoSleep } from './demo-data.js';
import { mergeSleep } from './garmin-import.js';
import { dayKey } from './util.js';

const KEYS = { drinks: 'ct.drinks', sleep: 'ct.sleep', settings: 'ct.settings', meta: 'ct.meta', garmin: 'ct.garmin' };

export const DEFAULT_SETTINGS = {
  onboarded: false,
  name: '',
  age: '',
  heightCm: '',
  weightKg: '',
  pregnant: false,
  smoker: false,
  targetMg: 400,
  halfLifeMode: 'auto', // auto = aus Profil und eigenem Schlaf berechnet, manual = fester Wert
  halfLifeH: 5,
  bedtime: '22:30',
  bedtimeAuto: true, // Schlafenszeit aus den Garmin-Daten berechnen, sobald genug Nächte vorliegen
  theme: 'auto',
  notifyLimit: true,
  notifyBedtime: true,
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Speicher voll oder gesperrt: Die App läuft weiter, nur ohne Speichern.
  }
}

const getSettingsSync = () => ({ ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) });

// Demo-Daten einmal pro Tag erneuern. Selbst erfasste Getränke bleiben erhalten.
function ensureSeeded(force = false) {
  const meta = read(KEYS.meta, {});
  const today = dayKey(new Date());
  if (meta.demoEnabled === false && !force) return;
  if (meta.seededOn === today && !force) return;
  const own = read(KEYS.drinks, []).filter((d) => !d.demo);
  const demo = createDemoDrinks(new Date());
  write(KEYS.drinks, [...own, ...demo]);
  write(KEYS.sleep, createDemoSleep(demo, new Date(), 14, getSettingsSync().halfLifeH));
  write(KEYS.meta, { seededOn: today, demoEnabled: true });
}

// Live-Schlafdaten über den Proxy des Frontend-Servers (-> garmin-service -> intervals.icu).
// Ergebnis wird kurz zwischengespeichert, damit Schlaf und Status dieselbe Antwort nutzen.
let liveCache = { at: 0, promise: null };

function loadLive() {
  if (liveCache.promise && Date.now() - liveCache.at < 30000) return liveCache.promise;
  liveCache.at = Date.now();
  liveCache.promise = (async () => {
    try {
      const res = await fetch('/api/sleep?days=30', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (res.ok) return { state: 'ok', sleep: body.sleep || [] };
      return { state: body.error || 'upstream_error', sleep: [] };
    } catch {
      return { state: 'offline', sleep: [] };
    }
  })();
  return liveCache.promise;
}

// intervals.icu liefert nur Dauer und Qualität; Zeiten und Phasen fehlen (null).
const fromLive = (e) => ({
  id: `live-${e.date}`, date: e.date, asleepMin: e.asleepMin, score: e.score,
  bed: null, wake: null, phases: null, demo: false, live: true,
});

export const api = {
  async listDrinks() {
    ensureSeeded();
    return read(KEYS.drinks, []).sort((a, b) => a.time - b.time);
  },

  async addDrink({ type, label, ml, mg, time }) {
    const drinks = read(KEYS.drinks, []);
    const drink = { id: `u-${Date.now()}`, type, label, ml, mg, time, demo: false };
    write(KEYS.drinks, [...drinks, drink]);
    return drink;
  },

  async removeDrink(id) {
    write(KEYS.drinks, read(KEYS.drinks, []).filter((d) => d.id !== id));
  },

  async listSleep() {
    const live = await loadLive();
    const liveEntries = live.state === 'ok' ? live.sleep.map(fromLive) : [];
    const imported = read(KEYS.garmin, []);
    // Echte Daten: intervals.icu (neu, nur Dauer und Wert) plus Garmin-Export (Zeiten und Phasen)
    if (liveEntries.length || imported.length) return mergeSleep(liveEntries, imported);
    ensureSeeded();
    return read(KEYS.sleep, []).sort((a, b) => a.bed - b.bed);
  },

  // Importierte Nächte aus dem Garmin-Export; ein neuer Import ersetzt gleiche Tage.
  async importGarmin(entries) {
    const byDate = new Map(read(KEYS.garmin, []).map((e) => [e.date, e]));
    entries.forEach((e) => byDate.set(e.date, e));
    const all = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
    write(KEYS.garmin, all);
    return all.length;
  },

  async garminImportInfo() {
    const all = read(KEYS.garmin, []);
    return { count: all.length, from: all[0]?.date ?? null, to: all[all.length - 1]?.date ?? null };
  },

  async clearGarminImport() {
    write(KEYS.garmin, []);
  },

  async getSettings() {
    return getSettingsSync();
  },

  async saveSettings(patch) {
    const next = { ...getSettingsSync(), ...patch };
    write(KEYS.settings, next);
    return next;
  },

  // state: ok | not_configured | upstream_auth | upstream_error | offline
  async getGarminStatus() {
    const live = await loadLive();
    return { connected: live.state === 'ok', state: live.state, source: 'intervals.icu' };
  },

  async resetDemo() {
    write(KEYS.meta, { ...read(KEYS.meta, {}), demoEnabled: true });
    ensureSeeded(true);
  },

  async clearAll() {
    write(KEYS.drinks, []);
    write(KEYS.sleep, []);
    write(KEYS.garmin, []);
    write(KEYS.meta, { seededOn: dayKey(new Date()), demoEnabled: false });
  },
};
