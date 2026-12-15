// Schlafrhythmus: wann du ins Bett gehst und aufstehst, pro Wochentag und im Schnitt.
// Zeiten um Mitternacht werden auf einer verschobenen Skala gemittelt (Einschlafen ab 12:00,
// Aufwachen ab 18:00), sonst ergäbe der Mittelwert von 23:30 und 00:30 fälschlich 12:00.

const MIN = 60000;
const minutesOfDay = (ts) => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
const bedScale = (ts) => (minutesOfDay(ts) - 720 + 1440) % 1440;
const wakeScale = (ts) => (minutesOfDay(ts) - 1080 + 1440) % 1440;
const fromBed = (m) => (Math.round(m) + 720) % 1440;
const fromWake = (m) => (Math.round(m) + 1080) % 1440;
const hm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const std = (a) => {
  if (a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
};

// Wochentag des Abends, an dem die Nacht begann (nach Mitternacht eingeschlafen: Vortag)
function eveningDay(ts) {
  const d = new Date(ts);
  if (d.getHours() < 12) d.setDate(d.getDate() - 1);
  return d.getDay();
}

export const MIN_PER_DAY = 3;

export function analyzeRhythm(sleep) {
  const nights = sleep.filter((s) => s.bed && s.wake && s.wake - s.bed > 2 * 60 * MIN && s.wake - s.bed < 16 * 60 * MIN);
  if (!nights.length) return null;

  const bedAll = nights.map((s) => bedScale(s.bed));
  const wakeAll = nights.map((s) => wakeScale(s.wake));
  const dur = nights.map((s) => s.asleepMin);

  const byDay = Array.from({ length: 7 }, () => ({ bed: [], wake: [] }));
  for (const s of nights) {
    byDay[eveningDay(s.bed)].bed.push(bedScale(s.bed));
    byDay[new Date(s.wake).getDay()].wake.push(wakeScale(s.wake));
  }
  const days = byDay.map((d) => ({
    bed: d.bed.length >= MIN_PER_DAY ? hm(fromBed(mean(d.bed))) : null, bedN: d.bed.length,
    wake: d.wake.length >= MIN_PER_DAY ? hm(fromWake(mean(d.wake))) : null, wakeN: d.wake.length,
  }));

  // Sozialer Jetlag: Mitte des Schlafs an freien Tagen (Aufwachen Sa/So) gegenüber Arbeitstagen
  const mid = (s) => bedScale(s.bed) + (s.wake - s.bed) / MIN / 2;
  const free = nights.filter((s) => [0, 6].includes(new Date(s.wake).getDay()));
  const work = nights.filter((s) => ![0, 6].includes(new Date(s.wake).getDay()));
  const weekend = free.length >= MIN_PER_DAY && work.length >= MIN_PER_DAY
    ? {
        jetlagMin: Math.round(mean(free.map(mid)) - mean(work.map(mid))),
        bedDiffMin: Math.round(mean(free.map((s) => bedScale(s.bed))) - mean(work.map((s) => bedScale(s.bed)))),
        wakeDiffMin: Math.round(mean(free.map((s) => wakeScale(s.wake))) - mean(work.map((s) => wakeScale(s.wake)))),
      }
    : null;

  const withPhases = nights.filter((s) => s.phases);
  const phaseTotal = (s) => s.phases.deep + s.phases.rem + s.phases.light + s.phases.awake;
  const phases = withPhases.length
    ? Object.fromEntries(['deep', 'rem', 'light', 'awake'].map((k) => [k, Math.round(mean(withPhases.map((s) => (s.phases[k] / phaseTotal(s)) * 100)))]))
    : null;

  return {
    n: nights.length,
    from: nights[0].date, to: nights[nights.length - 1].date,
    demo: nights.every((s) => s.demo),
    overall: {
      bed: hm(fromBed(mean(bedAll))), wake: hm(fromWake(mean(wakeAll))),
      bedStdMin: Math.round(std(bedAll) ?? 0), wakeStdMin: Math.round(std(wakeAll) ?? 0),
      asleepMin: Math.round(mean(dur)),
    },
    byDay: days, // Index = Date.getDay() (0 = Sonntag)
    weekend, phases,
  };
}
