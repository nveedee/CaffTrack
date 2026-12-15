// Liest den Garmin-Datenexport (Garmin Connect: Konto, Daten verwalten, Export deiner Daten).
// Die Schlafdaten liegen darin als JSON-Dateien "…_sleepData.json". Der Parser ist tolerant,
// weil Garmin Feldnamen zwischen Exportversionen ändert.
import { readZip } from './zip.js';

const SLEEP_FILE = /sleepdata.*\.json$/i;

// "2024-01-01T22:30:00.0" (GMT ohne Zone), Zahl (ms) oder Text mit Zone -> ms
function toMs(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v > 1e11 ? v : v * 1000;
  const s = String(v);
  const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`);
  return Number.isFinite(t) ? t : null;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function scoreOf(r) {
  const s = r.sleepScores;
  const v = s?.overallScore ?? s?.overall?.value ?? s?.overallScore?.value ?? r.overallSleepScore ?? r.sleepScore;
  const n = typeof v === 'object' ? v?.value : v;
  return typeof n === 'number' && n > 0 ? Math.round(n) : null;
}

export function parseSleepJson(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { entries: [], records: 0, keys: [] }; }
  const list = Array.isArray(data) ? data : Array.isArray(data?.dailySleepDTO) ? data.dailySleepDTO : [data];
  const byDate = new Map();
  let keys = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    if (!keys.length) keys = Object.keys(r);
    const bed = toMs(r.sleepStartTimestampGMT ?? r.sleepStartTimestamp ?? r.startTimeGMT);
    const wake = toMs(r.sleepEndTimestampGMT ?? r.sleepEndTimestamp ?? r.endTimeGMT);
    const deep = num(r.deepSleepSeconds), rem = num(r.remSleepSeconds), light = num(r.lightSleepSeconds), awake = num(r.awakeSleepSeconds);
    const asleepSec = deep + rem + light;
    if (!bed || !wake || wake <= bed || asleepSec < 1800) continue; // keine Messung oder kein echter Schlaf
    const date = r.calendarDate || new Date(wake).toISOString().slice(0, 10);
    const entry = {
      id: `garmin-${date}`, date, bed, wake, asleepMin: Math.round(asleepSec / 60),
      phases: asleepSec ? { deep: Math.round(deep / 60), rem: Math.round(rem / 60), light: Math.round(light / 60), awake: Math.round(awake / 60) } : null,
      score: scoreOf(r), demo: false, exported: true,
    };
    // Pro Tag zählt die längste Schlafphase (Nickerchen werden verdrängt).
    const old = byDate.get(date);
    if (!old || entry.asleepMin > old.asleepMin) byDate.set(date, entry);
  }
  return { entries: [...byDate.values()], records: list.length, keys };
}

// Dateityp ohne Datum und Konto-Nummer, z. B. "sleepData.json"
const kind = (name) => name.split('/').pop().replace(/^[\d_-]+/, '');

// Liest ZIP- oder JSON-Dateien aus einer Dateiauswahl.
export async function importFiles(files) {
  const result = { entries: [], records: 0, keys: [], types: {}, filesRead: 0, error: '' };
  const merged = new Map();
  const take = (text) => {
    const r = parseSleepJson(text);
    result.records += r.records;
    if (!result.keys.length) result.keys = r.keys;
    r.entries.forEach((e) => {
      const old = merged.get(e.date);
      if (!old || e.asleepMin > old.asleepMin) merged.set(e.date, e);
    });
    result.filesRead += 1;
  };
  try {
    for (const file of files) {
      if (/\.zip$/i.test(file.name)) {
        const { names, files: picked } = await readZip(file, (n) => SLEEP_FILE.test(n));
        names.forEach((n) => { const k = kind(n); result.types[k] = (result.types[k] || 0) + 1; });
        picked.forEach((f) => take(f.text));
      } else if (/\.json$/i.test(file.name)) {
        take(await file.text());
      }
    }
  } catch (e) {
    result.error = e.message;
  }
  result.entries = [...merged.values()].sort((a, b) => a.bed - b.bed);
  return result;
}

// Zusammenführen: Export liefert Zeiten und Phasen, intervals.icu die neuesten Nächte.
export function mergeSleep(live, imported) {
  const byDate = new Map(imported.map((e) => [e.date, e]));
  for (const l of live) {
    const e = byDate.get(l.date);
    byDate.set(l.date, e ? { ...e, score: l.score ?? e.score, live: true } : l);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
