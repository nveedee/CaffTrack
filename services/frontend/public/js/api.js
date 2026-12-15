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
import { dayKey } from './util.js';

const KEYS = { drinks: 'ct.drinks', sleep: 'ct.sleep', settings: 'ct.settings', meta: 'ct.meta' };

export const DEFAULT_SETTINGS = {
  name: '',
  weightKg: '',
  targetMg: 400,
  halfLifeH: 5,
  bedtime: '22:30',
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
    ensureSeeded();
    return read(KEYS.sleep, []).sort((a, b) => a.bed - b.bed);
  },

  async getSettings() {
    return getSettingsSync();
  },

  async saveSettings(patch) {
    const next = { ...getSettingsSync(), ...patch };
    write(KEYS.settings, next);
    return next;
  },

  // Es gibt noch keine echte Verbindung. Der Status ist bewusst immer "nicht verbunden".
  async getGarminStatus() {
    return { connected: false, available: false };
  },

  async resetDemo() {
    write(KEYS.meta, { ...read(KEYS.meta, {}), demoEnabled: true });
    ensureSeeded(true);
  },

  async clearAll() {
    write(KEYS.drinks, []);
    write(KEYS.sleep, []);
    write(KEYS.meta, { seededOn: dayKey(new Date()), demoEnabled: false });
  },
};
