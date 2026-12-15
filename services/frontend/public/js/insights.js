// Persönliche Auswertung: lernt aus echten Schlafdaten und selbst erfassten Getränken.
//
// Grundwert der Halbwertszeit (Literatur): ca. 5 h bei gesunden Erwachsenen (Spannweite 3 bis 7 h),
// bei Rauchern verkürzt auf ca. 3 bis 4 h (Abernethy & Todd 1985), in der Schwangerschaft verlängert
// auf ca. 9 bis 11 h (Aldridge et al. 1981). Wirkung auf den Schlaf: 400 mg sechs Stunden vor dem
// Zubettgehen verkürzten den Schlaf um etwa eine Stunde (Drake et al. 2013, J Clin Sleep Med).
//
// Aus den eigenen Daten wird nur etwas abgeleitet, wenn genug Nächte vorliegen UND der Zusammenhang
// klar ist. Sonst bleibt es beim Grundwert. Ein Zusammenhang in den Daten ist kein Beweis für eine Ursache.
import { bedtimeAt, drinksOnDay, hmFor, levelAt } from './caffeine.js';
import { minusHours } from './profile.js';
import { addDays, clamp } from './util.js';

export const MIN_NIGHTS = 14;
export const DEFAULT_CUTOFF_H = 6;
const CANDIDATES = [3, 4, 5, 6, 7, 8, 9, 10];
const COFFEE_MG = 95;

export function baseHalfLife({ smoker = false, pregnant = false } = {}) {
  if (pregnant) return 9;
  if (smoker) return 3.5;
  return 5;
}

function pearson(x, y) {
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

function slope(x, y) {
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
  return sxx ? sxy / sxx : 0;
}

// Einschlafzeit: gemessen, sonst die übliche Schlafenszeit am Vorabend.
function bedOf(s, settings) {
  if (s.bed) return s.bed;
  return bedtimeAt(addDays(new Date(`${s.date}T12:00`), -1).getTime(), settings);
}

export function analyze({ drinks, sleep, settings }) {
  const base = baseHalfLife(settings);
  const result = { status: 'learning', nights: 0, needed: MIN_NIGHTS, baseHalfLifeH: base, halfLifeH: null,
    r: null, scorePer100: null, minutesPer100: null, limitMg: null, cutoffHoursBefore: null };

  if (sleep.length && sleep.every((s) => s.demo)) return { ...result, status: 'demo' };

  // Nur echte Daten. Tage ohne Getränkeeintrag zählen nicht (unbekannt, nicht "kein Koffein").
  const own = drinks.filter((d) => !d.demo);
  const nights = sleep
    .filter((s) => !s.demo && (s.score != null || s.asleepMin > 0))
    .map((s) => ({ s, bed: bedOf(s, settings), prev: addDays(new Date(`${s.date}T12:00`), -1) }))
    .filter((n) => drinksOnDay(own, n.prev).length > 0);
  result.nights = nights.length;
  if (nights.length < MIN_NIGHTS) return result;

  const useScore = nights.filter((n) => n.s.score != null).length >= nights.length * 0.8;
  const y = nights.map((n) => (useScore ? n.s.score ?? 0 : n.s.asleepMin));
  const rOf = (h) => pearson(nights.map((n) => levelAt(own, n.bed, h)), y);

  const rBase = rOf(CANDIDATES.includes(base) ? base : 5);
  let bestH = base, bestR = rBase;
  for (const h of CANDIDATES) {
    const r = rOf(h);
    if (r < bestR) { bestR = r; bestH = h; }
  }
  // Zum Grundwert zurück, wenn die Verbesserung klein ist (verhindert Überanpassung bei wenig Daten):
  // Der unerklärte Anteil der Streuung (1 - r²) muss um mindestens 20 % sinken.
  if (1 - bestR ** 2 > 0.8 * (1 - rBase ** 2)) { bestH = base; bestR = rBase; }

  if (bestR > -0.3) return { ...result, status: 'no-effect', r: bestR };

  const x = nights.map((n) => levelAt(own, n.bed, bestH));
  const perMg = slope(x, y);
  const minPerMg = slope(x, nights.map((n) => n.s.asleepMin));
  const limitMg = clamp(5 / Math.abs(perMg || 1e-9), 25, 150); // ab hier sinkt der Schlafwert um ca. 5 Punkte
  const hoursBefore = COFFEE_MG > limitMg ? clamp(bestH * Math.log2(COFFEE_MG / limitMg), 3, 12) : 3;

  return {
    ...result, status: 'ready', halfLifeH: bestH, r: bestR,
    scorePer100: useScore ? perMg * 100 : null,
    minutesPer100: minPerMg * 100,
    limitMg: Math.round(limitMg),
    cutoffHoursBefore: Math.round(hoursBefore * 2) / 2,
  };
}

// Welche Halbwertszeit gilt und woher sie kommt.
export function effectiveHalfLife(settings, insights) {
  if (settings.halfLifeMode === 'manual') return { h: settings.halfLifeH, source: 'manual' };
  if (insights.status === 'ready' && insights.halfLifeH) return { h: insights.halfLifeH, source: 'personal' };
  return { h: insights.baseHalfLifeH, source: settings.smoker || settings.pregnant ? 'profile' : 'default' };
}

// Empfehlung für den letzten Kaffee: persönlich, sonst allgemeiner Richtwert (6 h vor dem Schlafen).
export function lastCoffeeAdvice(settings, insights) {
  const hours = insights.cutoffHoursBefore ?? DEFAULT_CUTOFF_H;
  return { hours, time: minusHours(hmFor(settings, new Date()) || '22:30', hours), personal: insights.cutoffHoursBefore != null };
}
