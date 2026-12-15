import { esc } from '../util.js';
import { garminHint } from './dashboard.js';
import { importFiles } from '../garmin-import.js';
import { fmtDateShort } from '../util.js';
import { bmi, bmiLabel, initials, recommendTarget } from '../profile.js';
import { healthFacts } from './health-card.js';

const SOURCES = {
  manual: 'von dir festgelegt',
  personal: 'aus deinem Schlaf berechnet',
  profile: 'Grundwert für dein Profil (Rauchen bzw. Schwangerschaft)',
  default: 'Grundwert für gesunde Erwachsene (3 bis 7 Stunden möglich)',
};
const halfLifeNote = (s, insights) => `Aktuell verwendet: ${String(s.halfLifeH).replace('.', ',')} Stunden, ${SOURCES[s.halfLifeSource]}.${
  s.halfLifeSource !== 'personal' && s.halfLifeMode !== 'manual' ? ` Sobald ${insights.needed} Nächte mit eigenen Getränkeeinträgen vorliegen, passt die App den Wert an deinen Schlaf an (bisher ${insights.nights}).` : ''}`;

const healthBlock = (s) => (s.age && s.heightCm && s.weightKg
  ? healthFacts(s)
  : '<p class="sub">Trage Alter, Grösse und Gewicht ein, dann berechnet die App deine Richtwerte.</p>');

export function settingsView({ settings, garmin, insights, rhythm, importInfo }, ctx) {
  const s = settings;
  const b = bmi(s);
  const rec = recommendTarget(s);
  const radio = (key, value, label) =>
    `<label><input type="radio" name="${key}" data-key="${key}" value="${value}" ${s[key] === value ? 'checked' : ''}><span>${label}</span></label>`;
  const toggle = (key, title, sub) => `
    <label class="switch-row"><span><b>${title}</b><small>${sub}</small></span>
      <input type="checkbox" role="switch" data-key="${key}" ${s[key] ? 'checked' : ''}></label>`;

  const html = `
    <header class="page-head"><div><p class="eyebrow">Einstellungen</p><h1>Dein Profil</h1></div></header>

    <section class="card form" aria-labelledby="s-profile">
      <h2 id="s-profile">Benutzerprofil</h2>
      <div class="profile-preview">
        <span class="avatar" aria-hidden="true">${esc(initials(s.name))}</span>
        <div>
          <p class="row-title">${s.name ? esc(s.name) : 'Kein Name'}</p>
          <p class="sub">${[s.age ? `${esc(s.age)} Jahre` : '', s.heightCm ? `${esc(s.heightCm)} cm` : '', s.weightKg ? `${esc(s.weightKg)} kg` : '', b ? `BMI ${String(b).replace('.', ',')} (${bmiLabel(b)})` : ''].filter(Boolean).join(' · ') || 'Noch keine Angaben'}</p>
        </div>
      </div>
      <label class="field"><span>Name</span><input data-key="name" maxlength="30" autocomplete="given-name" value="${esc(s.name)}"></label>
      <div class="grid3">
        <label class="field"><span>Alter</span><input data-key="age" type="number" inputmode="numeric" min="10" max="110" value="${esc(s.age)}"></label>
        <label class="field"><span>Grösse (cm)</span><input data-key="heightCm" type="number" inputmode="numeric" min="100" max="230" value="${esc(s.heightCm)}"></label>
        <label class="field"><span>Gewicht (kg)</span><input data-key="weightKg" type="number" inputmode="decimal" min="25" max="300" step="0.1" value="${esc(s.weightKg)}"></label>
      </div>
      ${toggle('pregnant', 'Schwanger oder stillend', 'Optional. Dann gilt ein niedrigeres Koffeinlimit.')}
      ${toggle('smoker', 'Rauchen', 'Optional. Verkürzt die Koffein-Halbwertszeit auf etwa 3 bis 4 Stunden.')}
    </section>

    <section class="card form" aria-labelledby="s-health">
      <h2 id="s-health">Dein Gesundheitsprofil</h2>
      <div id="health">${healthBlock(s)}</div>
    </section>

    <section class="card form" aria-labelledby="s-caf">
      <h2 id="s-caf">Koffein</h2>
      <label class="field"><span>Tagesziel: <b id="target-out">${s.targetMg} mg</b></span>
        <input data-key="targetMg" type="range" min="100" max="600" step="25" value="${s.targetMg}"></label>
      <p class="sub" id="hl-note">${halfLifeNote(s, insights)}</p>
      <p class="sub">Richtwert für dein Profil: ${rec} mg. Gesunde Erwachsene gelten bis etwa 400 mg pro Tag als unbedenklich, bei Schwangerschaft gelten etwa 200 mg.</p>
      ${s.targetMg !== rec ? `<button class="btn secondary" type="button" id="use-rec">Richtwert übernehmen (${rec} mg)</button>` : ''}
      <div class="grid2">
        <label class="field"><span>Halbwertszeit</span>
          <select data-key="halfLifeSel"><option value="auto" ${s.halfLifeMode !== 'manual' ? 'selected' : ''}>Automatisch (empfohlen)</option>${[3, 4, 5, 6, 7, 8, 9, 10].map((h) => `<option value="${h}" ${s.halfLifeMode === 'manual' && s.halfLifeManual === h ? 'selected' : ''}>${h} Stunden</option>`).join('')}</select></label>
        <label class="field"><span>Übliche Schlafenszeit</span><input data-key="bedtime" type="time" value="${esc(s.bedtimeManual ?? s.bedtime)}"></label>
      </div>
      ${toggle('bedtimeAuto', 'Schlafenszeit aus Garmin-Daten', 'Nutzt deinen Durchschnitt pro Wochentag, sobald mindestens 5 Nächte mit Zeiten vorliegen')}
      <p class="sub">${s.bedtimeSource === 'garmin' ? `Aktuell aus deinen Garmin-Daten: Ø ${esc(s.bedtime)} Uhr, pro Wochentag leicht unterschiedlich.` : 'Aktuell gilt die eingestellte Zeit. Mit importierten Garmin-Zeiten wird sie automatisch berechnet.'}</p>
    </section>

    <section class="card form" aria-labelledby="s-look">
      <h2 id="s-look">Darstellung</h2>
      <div class="segmented wide" role="radiogroup" aria-label="Farbschema">
        ${radio('theme', 'auto', 'Automatisch')}${radio('theme', 'light', 'Hell')}${radio('theme', 'dark', 'Dunkel')}
      </div>
    </section>

    <section class="card form" aria-labelledby="s-notify">
      <h2 id="s-notify">Benachrichtigungen</h2>
      ${toggle('notifyLimit', 'Tagesziel erreicht', 'Hinweis, sobald das Koffein-Tagesziel überschritten wird')}
      ${toggle('notifyBedtime', 'Vor dem Schlafen', 'Hinweis, wenn der Spiegel zur Schlafenszeit noch hoch ist')}
      <p class="sub">Die Auswahl wird gespeichert. Mitteilungen werden mit dem Backend aktiviert.</p>
    </section>

    <section class="card form" aria-labelledby="s-garmin">
      <h2 id="s-garmin">Garmin Connect</h2>
      <p class="status"><span class="dot ${garmin.connected ? 'on' : ''}"></span>${garmin.connected ? 'Verbunden über intervals.icu' : 'Nicht verbunden'}</p>
      <p class="sub">${garminHint(garmin)}</p>
      <div class="import">
        <p class="row-title">Garmin-Export importieren</p>
        <p class="sub">Für Einschlaf- und Aufwachzeiten, Schlafphasen und die Auswertung nach Wochentag. Garmin-Daten anfordern: Konto bei Garmin, Datenverwaltung, «Export deiner Daten». Garmin schickt dir einen Download-Link per E-Mail, das kann dauern. Wähle danach die ZIP-Datei (oder einzelne <code>…_sleepData.json</code>). Sie wird nur in deinem Browser gelesen und nicht hochgeladen.</p>
        <label class="btn secondary file-btn">Export-Datei wählen<input type="file" id="garmin-file" accept=".zip,.json" multiple hidden></label>
        <p id="import-status" class="sub" role="status" aria-live="polite">${importInfo.count ? `Importiert: ${importInfo.count} Nächte (${fmtDateShort(new Date(`${importInfo.from}T12:00`))} bis ${fmtDateShort(new Date(`${importInfo.to}T12:00`))}).` : ''}</p>
        ${importInfo.count ? '<button class="btn danger" id="import-clear" type="button">Importierte Garmin-Daten löschen</button>' : ''}
      </div>
      ${garmin.connected ? '' : '<p class="sub">Die Garmin-Daten kommen über intervals.icu. Schlüssel dort unter Settings, Developer Settings erzeugen und in der Datei .env eintragen (Vorlage: .env.example), dann den garmin-service neu starten.</p>'}
    </section>

    <section class="card form" aria-labelledby="s-app">
      <h2 id="s-app">App</h2>
      ${ctx.install.event
        ? `<p class="sub">Installiere den Caffeine Tracker auf diesem Gerät.</p><button class="btn secondary" id="install" type="button">App installieren</button>`
        : `<p class="sub">Android (Chrome): Menü, «App installieren». iPhone (Safari): Teilen, «Zum Home-Bildschirm». Die Installation braucht HTTPS oder localhost.</p>`}
    </section>

    <section class="card form" aria-labelledby="s-data">
      <h2 id="s-data">Daten</h2>
      <p class="sub">Alle Daten liegen nur in diesem Browser. Demo-Daten sind als solche gekennzeichnet.</p>
      <div class="btn-row">
        <button class="btn secondary" id="reset" type="button">Demo-Daten neu erzeugen</button>
        <button class="btn danger" id="clear" type="button">Alle Daten löschen</button>
      </div>
    </section>`;

  return {
    html,
    mount(root) {
      root.querySelectorAll('[data-key]').forEach((el) => {
        el.addEventListener('change', async () => {
          if (el.type === 'radio' && !el.checked) return;
          const key = el.dataset.key;
          let value = el.value;
          if (el.type === 'checkbox') value = el.checked;
          else if (['weightKg', 'age', 'heightCm'].includes(key)) value = value === '' ? '' : Number(value);
          else if (key === 'targetMg') value = Number(value);
          else if (key === 'bedtime' && !value) return;
          else if (key === 'name') value = value.trim();
          const patch = key === 'halfLifeSel'
            ? (value === 'auto' ? { halfLifeMode: 'auto' } : { halfLifeMode: 'manual', halfLifeH: Number(value) })
            : { [key]: value };
          const next = await ctx.api.saveSettings(patch);
          if (key === 'halfLifeSel') ctx.refresh();
          if (key === 'theme') ctx.applyTheme(next);
          if (['age', 'heightCm', 'weightKg', 'pregnant', 'bedtime'].includes(key)) root.querySelector('#health').innerHTML = healthBlock(next);
          ctx.toast('Gespeichert');
        });
      });
      const range = root.querySelector('[data-key=targetMg]');
      range.addEventListener('input', () => { root.querySelector('#target-out').textContent = `${range.value} mg`; });

      root.querySelector('#use-rec')?.addEventListener('click', async () => {
        await ctx.api.saveSettings({ targetMg: rec });
        ctx.toast('Tagesziel angepasst');
        ctx.refresh();
      });
      const status = root.querySelector('#import-status');
      root.querySelector('#garmin-file').addEventListener('change', async (e) => {
        const files = [...e.target.files];
        if (!files.length) return;
        status.textContent = 'Lese Datei …';
        const res = await importFiles(files);
        if (res.error) { status.textContent = `Fehler: ${res.error}`; return; }
        if (!res.entries.length) {
          const types = Object.entries(res.types).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} (${n})`).join(', ');
          status.textContent = `Keine Schlafnächte gefunden. ${res.filesRead} Schlaf-Datei(en) gelesen, ${res.records} Einträge.`
            + (types ? ` Dateien im Export: ${types}.` : ' Im Export wurde keine Datei «sleepData» gefunden.')
            + (res.keys.length ? ` Felder des ersten Eintrags: ${res.keys.slice(0, 25).join(', ')}.` : '');
          return;
        }
        const total = await ctx.api.importGarmin(res.entries);
        ctx.toast(`${res.entries.length} Nächte importiert`);
        status.textContent = `${res.entries.length} Nächte importiert, insgesamt ${total}.`;
        ctx.refresh();
      });
      root.querySelector('#import-clear')?.addEventListener('click', async () => {
        await ctx.api.clearGarminImport();
        ctx.toast('Import gelöscht');
        ctx.refresh();
      });
      root.querySelector('#install')?.addEventListener('click', () => {
        ctx.install.event.prompt();
        ctx.install.event = null;
        ctx.refresh();
      });
      root.querySelector('#reset').addEventListener('click', async () => {
        await ctx.api.resetDemo();
        ctx.toast('Demo-Daten erneuert');
      });
      const clear = root.querySelector('#clear');
      let armed = null;
      clear.addEventListener('click', async () => {
        if (!armed) {
          clear.textContent = 'Wirklich alles löschen?';
          armed = setTimeout(() => { armed = null; clear.textContent = 'Alle Daten löschen'; }, 4000);
          return;
        }
        clearTimeout(armed);
        armed = null;
        await ctx.api.clearAll();
        clear.textContent = 'Alle Daten löschen';
        ctx.toast('Alle Daten gelöscht');
      });
    },
  };
}
