import { drinksOnDay, sumMg } from '../caffeine.js';
import { barChart } from '../charts.js';
import { addDays, dayKey, fmtDateShort, fmtDuration, startOfDay, weekdayShort } from '../util.js';

let range = 7; // bleibt beim Neuzeichnen erhalten

const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

function trend(cur, prev) {
  if (cur === null || prev === null || prev === 0) return '';
  const p = Math.round(((cur - prev) / prev) * 100);
  if (p === 0) return `<p class="sub">Unverändert zur Vorperiode</p>`;
  return `<p class="sub">${Math.abs(p)} % ${p > 0 ? 'mehr' : 'weniger'} als in der Vorperiode</p>`;
}

export function historyView({ drinks, sleep, settings }, ctx) {
  const today = startOfDay(new Date());
  const days = [];
  for (let i = range - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const mg = sumMg(drinksOnDay(drinks, day));
    const night = sleep.find((s) => s.date === dayKey(addDays(day, 1)));
    days.push({ day, mg, count: drinksOnDay(drinks, day).length, night, isToday: i === 0 });
  }

  // Auswertung nur mit abgeschlossenen Tagen (ohne heute)
  const done = days.filter((d) => !d.isToday);
  const prevDays = [];
  for (let i = range * 2; i > range; i--) {
    const day = addDays(today, -i);
    prevDays.push({ mg: sumMg(drinksOnDay(drinks, day)), night: sleep.find((s) => s.date === dayKey(addDays(day, 1))) });
  }
  const mgAvg = avg(done.map((d) => d.mg));
  const mgPrev = prevDays.some((d) => d.mg > 0) ? avg(prevDays.map((d) => d.mg)) : null;
  const sleepNow = avg(done.filter((d) => d.night).map((d) => d.night.asleepMin));
  const sleepPrevList = prevDays.filter((d) => d.night).map((d) => d.night.asleepMin);
  const sleepPrev = sleepPrevList.length >= 3 ? avg(sleepPrevList) : null;
  const over = done.filter((d) => d.mg > settings.targetMg).length;
  const maxMg = Math.max(settings.targetMg, ...days.map((d) => d.mg));

  const html = `
    <header class="page-head">
      <div><p class="eyebrow">Verlauf</p><h1>Die letzten ${range} Tage</h1></div>
      <div class="segmented" role="group" aria-label="Zeitraum">
        ${[7, 14].map((r) => `<button type="button" data-range="${r}" aria-pressed="${r === range}">${r} Tage</button>`).join('')}
      </div>
    </header>

    <section class="card flush">
      <div class="stats">
        <div class="stat"><p class="label">Ø Koffein pro Tag</p>
          <p class="value">${mgAvg === null ? '–' : Math.round(mgAvg)}<small>mg</small></p>${trend(mgAvg, mgPrev)}</div>
        <div class="stat"><p class="label">Ø Schlafdauer</p>
          <p class="value">${sleepNow === null ? '–' : fmtDuration(sleepNow)}</p>${trend(sleepNow, sleepPrev)}</div>
        <div class="stat"><p class="label">Tage über Ziel</p>
          <p class="value">${over}<small>von ${done.length}</small></p><p class="sub">Ziel ${settings.targetMg} mg</p></div>
      </div>
    </section>

    <section class="card" aria-labelledby="h-c">
      <div class="card-head"><h2 id="h-c">Koffein pro Tag</h2></div>
      <div id="chart" class="chart"></div>
    </section>

    <section class="card" aria-labelledby="h-l">
      <div class="card-head"><h2 id="h-l">Tage im Detail</h2></div>
      <ul class="list days">
        ${[...days].reverse().map((d) => `
          <li>
            <div class="day-name"><p class="row-title">${d.isToday ? 'Heute' : fmtDateShort(d.day)}</p>
              <p class="sub">${d.count} ${d.count === 1 ? 'Getränk' : 'Getränke'}</p></div>
            <div class="day-bar" aria-hidden="true"><i class="${d.mg > settings.targetMg ? 'over' : ''}" style="width:${(d.mg / maxMg) * 100}%"></i></div>
            <div class="row-end"><span class="num">${d.mg} mg</span>
              <span class="sub">${d.night ? `Nacht danach ${fmtDuration(d.night.asleepMin)}` : 'keine Schlafdaten'}</span></div>
          </li>`).join('')}
      </ul>
    </section>`;

  return {
    html,
    mount(root) {
      barChart(root.querySelector('#chart'), {
        height: 170, unit: 'mg', line: { value: settings.targetMg, label: `Ziel ${settings.targetMg} mg` },
        values: days.map((d) => ({
          label: range > 7 ? String(d.day.getDate()) : weekdayShort(d.day),
          value: d.mg,
          text: `${d.isToday ? 'Heute' : fmtDateShort(d.day)}: ${d.mg} mg in ${d.count} ${d.count === 1 ? 'Getränk' : 'Getränken'}`,
        })),
      });
      root.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
        range = Number(b.dataset.range);
        ctx.refresh();
      }));
    },
  };
}
