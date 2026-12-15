import { bedtimeAt, levelAt } from '../caffeine.js';
import { barChart } from '../charts.js';
import { addDays, esc, fmtDateLong, fmtDuration, fmtTime } from '../util.js';

const PHASES = [
  ['deep', 'Tiefschlaf', 'var(--phase-deep)'],
  ['rem', 'REM', 'var(--phase-rem)'],
  ['light', 'Leichtschlaf', 'var(--phase-light)'],
  ['awake', 'Wach', 'var(--phase-awake)'],
];

const scoreWord = (s) => (s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 55 ? 'Mittel' : 'Schwach');
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// Ohne gemessene Einschlafzeit wird die übliche Schlafenszeit des Vortags angenommen.
const bedOf = (s, settings) => s.bed ?? bedtimeAt(addDays(new Date(`${s.date}T12:00`), -1).getTime(), settings.bedtime);

export function sleepView({ drinks, sleep, settings }) {
  if (!sleep.length) {
    return {
      html: `<header class="page-head"><div><p class="eyebrow">Schlafanalyse</p><h1>Keine Schlafdaten</h1></div></header>
        <section class="card"><p class="empty">Garmin Connect ist noch nicht verbunden. Sobald Daten vorliegen, erscheinen sie hier.</p></section>`,
      mount() {},
    };
  }

  const last = sleep[sleep.length - 1];
  const total = last.phases ? last.asleepMin + last.phases.awake : null;
  const recent = sleep.slice(-14);
  const withLevel = recent.map((s) => ({ ...s, bedTs: bedOf(s, settings), level: levelAt(drinks, bedOf(s, settings), settings.halfLifeH) }));
  const high = withLevel.filter((s) => s.level >= 60);
  const low = withLevel.filter((s) => s.level < 60);
  let insight = 'Für einen Vergleich braucht es mehr Nächte mit und ohne Koffein am Abend.';
  if (high.length >= 2 && low.length >= 2) {
    const diff = Math.round(avg(low.map((s) => s.asleepMin)) - avg(high.map((s) => s.asleepMin)));
    insight = `In Nächten mit mindestens 60 mg Koffein beim Einschlafen (${high.length}) schliefst du im Schnitt ${Math.abs(diff)} Minuten ${diff >= 0 ? 'kürzer' : 'länger'} als in den übrigen (${low.length}).`;
  }
  const dayLabel = (s) => String(Number(s.date.slice(8)));
  const wakeDate = new Date(`${last.date}T12:00`);
  const hasDemoDrinks = drinks.some((d) => d.demo);

  const html = `
    <header class="page-head">
      <div><p class="eyebrow">Schlafanalyse</p><h1>${fmtDateLong(wakeDate)}</h1></div>
    </header>

    ${last.demo ? `<p class="notice"><strong>Demo-Daten.</strong> Es besteht keine Verbindung zu Garmin Connect. Alle Schlafwerte sind erfunden.</p>` : ''}
    ${last.live ? `<p class="notice"><strong>Live-Daten</strong> von intervals.icu (Garmin). Übernommen werden Dauer und Qualität.${hasDemoDrinks ? ' Die Koffeinwerte im Vergleich stammen teils aus Demo-Daten.' : ''}</p>` : ''}

    <section class="card" aria-label="Letzte Nacht">
      <div class="sleep-top">
        <div><p class="label">Schlafdauer</p><p class="big">${fmtDuration(last.asleepMin)}</p></div>
        <div><p class="label">Schlafqualität</p><p class="big">${last.score ?? '–'}${last.score != null ? `<small>${scoreWord(last.score)}</small>` : ''}</p></div>
      </div>
      ${last.bed ? `<dl class="times">
        <div><dt>Eingeschlafen</dt><dd>${fmtTime(last.bed)}</dd></div>
        <div><dt>Aufgewacht</dt><dd>${fmtTime(last.wake)}</dd></div>
        <div><dt>Im Bett</dt><dd>${fmtDuration(total)}</dd></div>
      </dl>` : ''}
      ${last.phases ? `<div class="phases" role="img" aria-label="Schlafphasen">
        ${PHASES.map(([k, , c]) => `<i style="flex:${last.phases[k]};background:${c}"></i>`).join('')}
      </div>
      <ul class="legend">
        ${PHASES.map(([k, name, c]) => `<li><span class="swatch" style="background:${c}"></span>${name}<b>${fmtDuration(last.phases[k])}</b></li>`).join('')}
      </ul>` : `<p class="sub spaced">Schlafphasen und Schlafzeiten liegen für diese Quelle nicht vor.</p>`}
    </section>

    <section class="card" aria-labelledby="cmp">
      <div class="card-head"><h2 id="cmp">Schlaf und Koffein im Vergleich</h2><span class="tag">Letzte ${recent.length} Nächte</span></div>
      <p class="insight">${esc(insight)}</p>
      <p class="label">Schlafdauer (Stunden)</p>
      <div id="c-sleep" class="chart"></div>
      <p class="label spaced">Koffein beim Einschlafen (mg)</p>
      <div id="c-caf" class="chart"></div>
    </section>`;

  return {
    html,
    mount(root) {
      barChart(root.querySelector('#c-sleep'), {
        height: 140, unit: 'h', decimals: 1, line: { value: 7, label: '7 h' },
        values: withLevel.map((s) => ({ label: dayLabel(s), value: s.asleepMin / 60, text: `${fmtDateLong(new Date(`${s.date}T12:00`))}: ${fmtDuration(s.asleepMin)}${s.score != null ? `, Qualität ${s.score}` : ''}` })),
      });
      barChart(root.querySelector('#c-caf'), {
        height: 140, unit: 'mg', line: { value: 50, label: '50 mg' },
        values: withLevel.map((s) => ({ label: dayLabel(s), value: s.level, text: `${fmtDateLong(new Date(`${s.date}T12:00`))}: ${Math.round(s.level)} mg um ${fmtTime(s.bedTs)}` })),
      });
    },
  };
}
