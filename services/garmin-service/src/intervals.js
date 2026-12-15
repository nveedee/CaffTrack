'use strict';

// Holt Schlafdaten von intervals.icu (dort sind die Garmin-Daten synchronisiert).
// Zugangsdaten kommen nur aus Umgebungsvariablen und werden nie ausgegeben.

const DEFAULT_BASE = 'https://intervals.icu';

function config(env = process.env) {
  return {
    athleteId: (env.INTERVALS_ATHLETE_ID || '').trim(),
    apiKey: (env.INTERVALS_API_KEY || '').trim(),
    baseUrl: (env.INTERVALS_BASE_URL || DEFAULT_BASE).replace(/\/$/, ''),
  };
}

const isConfigured = (env) => {
  const c = config(env);
  return Boolean(c.athleteId && c.apiKey);
};

const dateStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Ein Wellness-Eintrag pro Tag; `id` ist das Datum. Einträge ohne Schlafdauer werden übersprungen.
function normalize(entries) {
  return entries
    .filter((e) => e && typeof e.id === 'string' && e.sleepSecs > 0)
    .map((e) => ({
      date: e.id,
      asleepMin: Math.round(e.sleepSecs / 60),
      score: e.sleepScore ?? null,
      quality: e.sleepQuality ?? null,
      restingHR: e.restingHR ?? null,
      hrv: e.hrv ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function fetchSleep(days = 30, env = process.env) {
  const { athleteId, apiKey, baseUrl } = config(env);
  const newest = new Date();
  const oldest = new Date();
  oldest.setDate(oldest.getDate() - days);
  const url = `${baseUrl}/api/v1/athlete/${encodeURIComponent(athleteId)}/wellness?oldest=${dateStr(oldest)}&newest=${dateStr(newest)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Basic ${Buffer.from(`API_KEY:${apiKey}`).toString('base64')}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const err = new Error(`intervals.icu antwortet mit ${res.status}`);
    err.upstreamStatus = res.status;
    throw err;
  }
  return normalize(await res.json());
}

module.exports = { fetchSleep, normalize, isConfigured };
