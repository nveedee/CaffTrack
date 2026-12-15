import { bedtimeAt, levelAt } from '../caffeine.js';
import { barChart } from '../charts.js';
import { lastCoffeeAdvice } from '../insights.js';
import { sleepNeed } from '../profile.js';
import { addDays, esc, fmtDateLong, fmtDuration, fmtTime } from '../util.js';

const PHASES = [
  ['deep', 'Tiefschlaf', 'var(--phase-deep)'],
  ['rem', 'REM', 'var(--phase-rem)'],
  ['light', 'Leichtschlaf', 'var(--phase-light)'],
  ['awake', 'Wach', 'var(--phase-awake)'],
];

const de = (n, d = 0) => Number(n).toFixed(d).replace('.', ',');

function personalCard(i, settings) {
  const note = '<p class="sub spaced">Statistischer Zusammenhang in deinen Daten, kein Beweis für eine Ursache. Tage ohne Getränkeeintrag zählen nicht.</p>';
  if (i.status === 'demo') return '<p class="sub">Mit Demo-Daten wird nichts berechnet. Sobald echte Schlafdaten und deine eigenen Getränke vorliegen, lernt die App deinen Schlaf kennen.</p>';
  if (i.status === 'learning') {
    return `<p>Die App lernt gerade, wie Koffein deinen Schlaf beeinflusst.</p>
      <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${i.needed}" aria-valuenow="${i.nights}"><i style="width:${Math.min(100, (i.nights / i.needed) * 100)}%"></i></div>
      <p class="sub">${i.nights} von ${i.needed} Nächten mit eigenen Getränkeeinträgen am Vortag. Danach berechnet sie deine persönliche Halbwertszeit und Koffeingrenze. Bis dahin gelten die allgemeinen Richtwerte.</p>`;
  }
  if (i.status === 'no-effect') {
    return `<p>Aus ${i.nights} Nächten ist kein klarer Zusammenhang zwischen Koffein und deinem Schlaf erkennbar.</p>
      <p class="sub">Es gelten weiter die allgemeinen Richtwerte (Halbwertszeit ${de(i.baseHalfLifeH, 1)} Stunden, letzter Kaffee 6 Stunden vor dem Schlafen).</p>${note}`;
  }
  const a = lastCoffeeAdvice(settings, i);
  return `<dl class="facts">
      <div><dt>Deine Halbwertszeit</dt><dd>ca. ${de(i.halfLifeH, 1)} Stunden<small>Grundwert ${de(i.baseHalfLifeH, 1)} Stunden</small></dd></div>
      <div><dt>Wirkung pro 100 mg beim Einschlafen</dt><dd>${i.scorePer100 != null ? `${de(i.scorePer100)} Punkte` : `${de(i.minutesPer100)} Minuten`}<small>${i.scorePer100 != null ? `Schlafwert, etwa ${de(i.minutesPer100)} Minuten Schlaf` : 'Schlafdauer'}</small></dd></div>
      <div><dt>Deine Grenze</dt><dd>ca. ${i.limitMg} mg<small>beim Einschlafen, ab hier sinkt der Schlafwert merklich</small></dd></div>
      <div><dt>Letzter Kaffee</dt><dd>bis ${a.time} Uhr<small>${de(i.cutoffHoursBefore, 1)} Stunden vor dem Schlafen</small></dd></div>
    </dl>
    <p class="sub">Berechnet aus ${i.nights} Nächten (Zusammenhang r = ${de(i.r, 2)}).</p>${note}`;
}

const scoreWord = (s) => (s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 55 ? 'Mittel' : 'Schwach');
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// Ohne gemessene Einschlafzeit wird die übliche Schlafenszeit des Vortags angenommen.
const bedOf = (s, settings) => s.bed ?? bedtimeAt(addDays(new Date(`${s.date}T12:00`), -1).getTime(), settings.bedtime);

export function sleepView({ drinks, sleep, settings, insights }) {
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
  const need = sleepNeed(settings.age);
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

    <section class="card" aria-labelledby="pers">
      <div class="card-head"><h2 id="pers">Deine persönliche Auswertung</h2></div>
      ${personalCard(insights, settings)}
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
        height: 140, unit: 'h', decimals: 1, line: { value: need.min, label: `${need.min} h` },
        values: withLevel.map((s) => ({ label: dayLabel(s), value: s.asleepMin / 60, text: `${fmtDateLong(new Date(`${s.date}T12:00`))}: ${fmtDuration(s.asleepMin)}${s.score != null ? `, Qualität ${s.score}` : ''}` })),
      });
      barChart(root.querySelector('#c-caf'), {
        height: 140, unit: 'mg', line: { value: 50, label: '50 mg' },
        values: withLevel.map((s) => ({ label: dayLabel(s), value: s.level, text: `${fmtDateLong(new Date(`${s.date}T12:00`))}: ${Math.round(s.level)} mg um ${fmtTime(s.bedTs)}` })),
      });
    },
  };
}
