import { drinksOnDay, levelAt, levelLabel, nextBedtime, bedtimeAt, sumMg, timeBelow } from '../caffeine.js';
import { lastCoffeeAdvice } from '../insights.js';
import { caffeineChart } from '../charts.js';
import { esc, fmtDateLong, fmtDuration, fmtTime, fmtWhen, startOfDay } from '../util.js';

function greeting(hour) {
  if (hour < 5) return 'Gute Nacht';
  if (hour < 11) return 'Guten Morgen';
  if (hour < 17) return 'Guten Tag';
  return 'Guten Abend';
}

function statusText(level, below, now) {
  if (level < 50) return 'Kein relevanter Einfluss auf den Schlaf.';
  if (!below) return 'Der Spiegel sinkt in den nächsten Stunden.';
  const tomorrow = startOfDay(below).getTime() !== startOfDay(now).getTime();
  return `Unter 50 mg ${tomorrow ? 'morgen ' : ''}ab ca. ${fmtTime(below)} Uhr.`;
}

export function garminHint(g) {
  if (g.connected) return 'Schlafdaten live über intervals.icu.';
  if (g.state === 'upstream_auth') return 'intervals.icu lehnt den Zugang ab. Athleten-ID und API-Schlüssel in .env prüfen.';
  if (g.state === 'upstream_error') return 'intervals.icu ist gerade nicht erreichbar. Es werden Demo-Daten gezeigt.';
  if (g.state === 'offline') return 'Der garmin-service ist nicht erreichbar. Es werden Demo-Daten gezeigt.';
  return 'Noch nicht eingerichtet: INTERVALS_ATHLETE_ID und INTERVALS_API_KEY in .env eintragen. Bis dahin Demo-Daten.';
}

export function dashboardView({ drinks, sleep, settings, garmin, insights }, ctx) {
  const now = new Date();
  const h = settings.halfLifeH;
  const today = drinksOnDay(drinks, now);
  const total = sumMg(today);
  const level = levelAt(drinks, now.getTime(), h);
  const bed = nextBedtime(now.getTime(), settings);
  const bedLevel = levelAt(drinks, bed, h);
  const pct = Math.min(100, (total / settings.targetMg) * 100);
  const recent = [...drinks].filter((d) => d.time <= now.getTime() + 3600000).sort((a, b) => b.time - a.time).slice(0, 5);
  const last = sleep[sleep.length - 1];
  const name = settings.name.trim();
  const advice = lastCoffeeAdvice(settings, insights);
  const bedToday = bedtimeAt(now.getTime(), settings);
  const noMore = now.getTime() > bedToday - advice.hours * 3600000 && now.getTime() < bedToday;
  const left = Math.max(0, settings.targetMg - total);
  const learn = insights.status === 'ready' ? `Persönlich berechnet aus ${insights.nights} Nächten.`
    : insights.status === 'learning' ? `Allgemeiner Richtwert. Die App lernt aus deinem Schlaf: ${insights.nights} von ${insights.needed} Nächten.`
    : 'Allgemeiner Richtwert.';

  const html = `
    <header class="page-head">
      <div>
        <p class="eyebrow">${fmtDateLong(now)}</p>
        <h1>${greeting(now.getHours())}${name ? `, ${esc(name)}` : ''}</h1>
      </div>
    </header>

    <section class="card hero" aria-labelledby="lvl">
      <div class="hero-top">
        <div>
          <p class="label" id="lvl">Geschätzter Koffeinspiegel</p>
          <p class="big">${Math.round(level)}<small>mg</small></p>
        </div>
        <div class="hero-note">
          <p class="pill">${levelLabel(level)}</p>
          <p class="muted">${statusText(level, timeBelow(drinks, now.getTime(), 50, h), now)}</p>
        </div>
      </div>
      <div id="chart" class="chart"></div>
      <div class="stats">
        <div class="stat">
          <p class="label">Heute konsumiert</p>
          <p class="value">${total}<small>mg</small></p>
          <div class="meter ${total > settings.targetMg ? 'over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${settings.targetMg}" aria-valuenow="${total}"><i style="width:${pct}%"></i></div>
          <p class="sub">Tagesziel ${settings.targetMg} mg</p>
        </div>
        <div class="stat">
          <p class="label">Getränke heute</p>
          <p class="value">${today.length}</p>
          <p class="sub">${today.length === 1 ? 'Eintrag' : 'Einträge'}</p>
        </div>
        <div class="stat">
          <p class="label">Zur Schlafenszeit</p>
          <p class="value">${Math.round(bedLevel)}<small>mg</small></p>
          <p class="sub">geschätzt um ${fmtTime(bed)}</p>
        </div>
      </div>
    </section>

    <div class="cols">
      <section class="card" aria-labelledby="recent-h">
        <div class="card-head">
          <h2 id="recent-h">Letzte Getränke</h2>
          <a class="link" href="#/add">Erfassen</a>
        </div>
        ${recent.length ? `<ul class="list">${recent.map((d) => `
          <li>
            <div>
              <p class="row-title">${esc(d.label)}</p>
              <p class="sub">${d.ml} ml · ${fmtWhen(d.time, now)}</p>
            </div>
            <div class="row-end">
              <span class="num">${d.mg} mg</span>
              <button class="icon-btn" data-remove="${esc(d.id)}" aria-label="${esc(d.label)} um ${fmtTime(d.time)} löschen">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
              </button>
            </div>
          </li>`).join('')}</ul>` : `<p class="empty">Noch kein Getränk erfasst.</p>`}
      </section>

      <div class="stack">
        <section class="card" aria-labelledby="advice-h">
          <div class="card-head"><h2 id="advice-h">Empfehlung</h2></div>
          <p class="value">${noMore ? 'Heute kein Koffein mehr' : `Letzter Kaffee bis ${advice.time} Uhr`}</p>
          <p class="sub">${noMore ? `Bis zur Schlafenszeit (${fmtTime(bedToday)}) bleiben weniger als ${String(advice.hours).replace('.', ',')} Stunden.` : left > 0 ? `Heute sind noch bis zu ${left} mg im Rahmen deines Tagesziels.` : 'Dein Tagesziel ist für heute erreicht.'}</p>
          <p class="sub">Schlafenszeit heute ca. ${fmtTime(bedToday)}${settings.bedtimeSource === 'garmin' ? ' (Durchschnitt deiner Garmin-Daten für diesen Wochentag)' : ''}.</p>
          <p class="sub">${learn}</p>
        </section>

        <section class="card" aria-labelledby="sleep-h">
          <div class="card-head">
            <h2 id="sleep-h">Letzte Nacht</h2>
            ${last && last.demo ? '<span class="tag">Demo</span>' : ''}
          </div>
          ${last ? `
            <p class="value">${fmtDuration(last.asleepMin)}</p>
            <p class="sub">${[last.score != null ? `Qualität ${last.score} von 100` : '', last.bed ? `${fmtTime(last.bed)} bis ${fmtTime(last.wake)}` : fmtDateLong(new Date(`${last.date}T12:00`))].filter(Boolean).join(' · ')}</p>
            <a class="link" href="#/sleep">Schlafanalyse ansehen</a>`
          : `<p class="empty">Keine Schlafdaten vorhanden.</p>`}
        </section>

        <section class="card" aria-labelledby="garmin-h">
          <div class="card-head"><h2 id="garmin-h">Garmin Connect</h2></div>
          <p class="status"><span class="dot ${garmin.connected ? 'on' : ''}"></span>${garmin.connected ? 'Verbunden' : 'Nicht verbunden'}</p>
          <p class="sub">${garminHint(garmin)}</p>
          <a class="link" href="#/settings">Zu den Einstellungen</a>
        </section>
      </div>
    </div>`;

  return {
    html,
    mount(root) {
      caffeineChart(root.querySelector('#chart'), { drinks, now, bedtimeTs: bedtimeAt(now.getTime(), settings), halfLifeH: h });
      root.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', async () => {
        await ctx.api.removeDrink(b.dataset.remove);
        ctx.toast('Getränk gelöscht');
        ctx.refresh();
      }));
    },
  };
}
