import { bedtimeAt, levelAt } from '../caffeine.js';
import { barChart } from '../charts.js';
import { lastCoffeeAdvice } from '../insights.js';
import { sleepNeed } from '../profile.js';
import { addDays, esc, fmtDateLong, fmtDateShort, fmtDuration, fmtTime } from '../util.js';

const PHASES = [
  ['deep', 'Tiefschlaf', 'var(--phase-deep)'],
  ['rem', 'REM', 'var(--phase-rem)'],
  ['light', 'Leichtschlaf', 'var(--phase-light)'],
  ['awake', 'Wach', 'var(--phase-awake)'],
];

const DAYS = [['Montag', 1], ['Dienstag', 2], ['Mittwoch', 3], ['Donnerstag', 4], ['Freitag', 5], ['Samstag', 6], ['Sonntag', 0]];

function rhythmCard(r) {
  if (!r) {
    return `<section class="card" aria-labelledby="rh"><div class="card-head"><h2 id="rh">Dein Schlafrhythmus</h2></div>
      <p class="sub">Für Einschlaf- und Aufwachzeiten pro Wochentag braucht die App die Zeiten aus Garmin. Importiere dafür deinen Garmin-Export in den <a href="#/settings">Einstellungen</a>.</p></section>`;
  }
  const today = new Date().getDay();
  const w = r.weekend;
  const jet = w && Math.abs(w.jetlagMin) >= 15
    ? `<p class="insight">An freien Tagen liegt die Mitte deines Schlafs im Schnitt ${Math.abs(w.jetlagMin)} Minuten ${w.jetlagMin > 0 ? 'später' : 'früher'} als unter der Woche (sozialer Jetlag). ${Math.abs(w.jetlagMin) >= 60 ? 'Ab etwa einer Stunde gilt das als Belastung für den Körper.' : 'Das ist ein kleiner Unterschied.'}</p>` : '';
  const reg = r.overall.bedStdMin <= 30 ? 'sehr regelmässig' : r.overall.bedStdMin <= 60 ? 'ziemlich regelmässig' : 'unregelmässig';
  return `<section class="card" aria-labelledby="rh">
    <div class="card-head"><h2 id="rh">Dein Schlafrhythmus</h2>${r.demo ? '<span class="tag">Demo</span>' : ''}</div>
    <dl class="facts">
      <div><dt>Ø Einschlafen</dt><dd>${r.overall.bed} Uhr<small>schwankt um ± ${r.overall.bedStdMin} min, ${reg}</small></dd></div>
      <div><dt>Ø Aufwachen</dt><dd>${r.overall.wake} Uhr<small>schwankt um ± ${r.overall.wakeStdMin} min</small></dd></div>
      <div><dt>Ø Schlafdauer</dt><dd>${fmtDuration(r.overall.asleepMin)}<small>ohne Wachphasen</small></dd></div>
      ${r.phases ? `<div><dt>Ø Phasen</dt><dd>Tief ${r.phases.deep} %, REM ${r.phases.rem} %<small>Leicht ${r.phases.light} %, wach ${r.phases.awake} %</small></dd></div>` : ''}
    </dl>
    ${jet}
    <table class="week">
      <thead><tr><th scope="col">Tag</th><th scope="col">Ins Bett (Abend)</th><th scope="col">Aufstehen (Morgen)</th></tr></thead>
      <tbody>${DAYS.map(([name, i]) => `<tr ${i === today ? 'class="today"' : ''}>
        <th scope="row">${name}</th><td>${r.byDay[i].bed ?? '–'}<small>${r.byDay[i].bedN} Nächte</small></td><td>${r.byDay[i].wake ?? '–'}<small>${r.byDay[i].wakeN} Nächte</small></td></tr>`).join('')}</tbody>
    </table>
    <p class="sub spaced">Berechnet aus ${r.n} Nächten (${fmtDateShort(new Date(`${r.from}T12:00`))} bis ${fmtDateShort(new Date(`${r.to}T12:00`))}). Tage mit weniger als 3 Nächten werden nicht gezeigt. Diese Zeiten nutzt die App als deine Schlafenszeit für Koffein-Empfehlungen.</p>
  </section>`;
}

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
const bedOf = (s, settings) => s.bed ?? bedtimeAt(addDays(new Date(`${s.date}T12:00`), -1).getTime(), settings);

export function sleepView({ drinks, sleep, settings, insights, rhythm }) {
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
    ${last.live && last.bed ? `<p class="notice"><strong>Live-Daten</strong> von intervals.icu, ergänzt um Zeiten und Phasen aus deinem Garmin-Export.${hasDemoDrinks ? ' Die Koffeinwerte im Vergleich stammen teils aus Demo-Daten.' : ''}</p>` : ''}
    ${last.live && !last.bed ? `<p class="notice"><strong>Live-Daten</strong> von intervals.icu (Garmin): Dauer und Qualität. Für Schlafzeiten und Phasen <a href="#/settings">Garmin-Export importieren</a>.${hasDemoDrinks ? ' Die Koffeinwerte im Vergleich stammen teils aus Demo-Daten.' : ''}</p>` : ''}
    ${!last.live && last.exported ? `<p class="notice"><strong>Garmin-Export</strong>, letzte importierte Nacht: ${fmtDateShort(wakeDate)}. Neuere Nächte erscheinen, sobald intervals.icu sie liefert oder du einen neuen Export importierst.</p>` : ''}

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
      </ul>` : `<p class="sub spaced">Schlafphasen und Schlafzeiten liegen für diese Quelle nicht vor. Importiere deinen Garmin-Export in den <a href="#/settings">Einstellungen</a>.</p>`}
    </section>

    ${rhythmCard(rhythm)}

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
