// Koffeinmodell: lineare Aufnahme über 30 Minuten, danach exponentieller Abbau
// mit einstellbarer Halbwertszeit. Es handelt sich um eine Schätzung, nicht um eine Messung.
import { startOfDay } from './util.js';

const MIN = 60000;
const ABSORPTION = 30 * MIN;

export function levelAt(drinks, t, halfLifeH = 5) {
  const halfLife = halfLifeH * 3600000;
  let sum = 0;
  for (const d of drinks) {
    const dt = t - d.time;
    if (dt <= 0) continue;
    sum += d.mg * Math.min(1, dt / ABSORPTION) * Math.pow(0.5, dt / halfLife);
  }
  return sum;
}

export const sumMg = (drinks) => drinks.reduce((s, d) => s + d.mg, 0);

export function drinksOnDay(drinks, day) {
  const from = startOfDay(day).getTime();
  return drinks.filter((d) => d.time >= from && d.time < from + 86400000);
}

// Zeitpunkt, ab dem der Spiegel unter die Schwelle fällt (null, wenn er schon darunter liegt).
export function timeBelow(drinks, from, threshold, halfLifeH = 5) {
  if (levelAt(drinks, from, halfLifeH) < threshold) return null;
  for (let t = from + 5 * MIN; t < from + 48 * 3600000; t += 5 * MIN) {
    if (levelAt(drinks, t, halfLifeH) < threshold) return t;
  }
  return null;
}

// Schlafenszeit ("HH:MM") für den Abend des Tages von `date`. `spec` ist ein "HH:MM"-Text oder die
// Einstellungen: dann gilt die Zeit des Wochentags (settings.bedtimeByDay, Index = Date.getDay()),
// sonst settings.bedtime.
export function hmFor(spec, date) {
  if (typeof spec === 'string') return spec;
  return spec.bedtimeByDay?.[new Date(date).getDay()] ?? spec.bedtime;
}

// Zeitpunkt der Schlafenszeit am Abend des Tages von `ref`. Zeiten vor 12 Uhr (z. B. 00:30) gelten
// für die Nacht nach diesem Abend.
export function bedtimeAt(ref, spec) {
  const [h, m] = hmFor(spec, ref).split(':').map(Number);
  const t = startOfDay(ref);
  t.setHours(h, m, 0, 0);
  return t.getTime() + (h < 12 ? 86400000 : 0);
}

// Nächste Schlafenszeit ab `now` (heute Abend oder, wenn vorbei, morgen Abend).
export function nextBedtime(now, spec) {
  const t = bedtimeAt(now, spec);
  if (t > now) return t;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return bedtimeAt(tomorrow.getTime(), spec);
}

export function levelLabel(mg) {
  if (mg < 50) return 'Niedrig';
  if (mg < 150) return 'Moderat';
  if (mg < 250) return 'Erhöht';
  return 'Hoch';
}
