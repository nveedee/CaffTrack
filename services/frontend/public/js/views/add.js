import { levelAt, nextBedtime, drinksOnDay, sumMg } from '../caffeine.js';
import { recommendSingleDose } from '../profile.js';
import { DRINK_TYPES, typeById } from '../presets.js';
import { esc, fmtTime, toLocalInput } from '../util.js';

export function addView({ drinks, settings }, ctx) {
  const now = new Date();
  now.setSeconds(0, 0);
  const first = typeById('coffee');

  const html = `
    <header class="page-head">
      <div><p class="eyebrow">Koffein erfassen</p><h1>Was hast du getrunken?</h1></div>
    </header>

    <form id="form" class="card form" novalidate>
      <fieldset class="chips" aria-label="Getränketyp">
        ${DRINK_TYPES.map((t) => `<label class="chip"><input type="radio" name="type" value="${t.id}" ${t.id === 'coffee' ? 'checked' : ''}><span>${t.label}</span></label>`).join('')}
      </fieldset>

      <label class="field" id="name-field" hidden>
        <span>Name des Getränks</span>
        <input name="label" maxlength="40" placeholder="z. B. Mate">
      </label>

      <div class="grid2">
        <label class="field"><span>Menge (ml)</span>
          <input name="ml" type="number" inputmode="numeric" min="1" max="2000" step="5" value="${first.ml}" required></label>
        <label class="field"><span>Koffein (mg)</span>
          <input name="mg" type="number" inputmode="numeric" min="0" max="1000" step="1" value="${first.mg}" required></label>
      </div>

      <label class="field"><span>Zeitpunkt</span>
        <input name="time" type="datetime-local" value="${toLocalInput(now)}" max="${toLocalInput(new Date(now.getTime() + 86400000))}" required></label>

      <p id="error" class="error" role="alert" hidden></p>
      <div id="preview" class="preview" aria-live="polite"></div>

      <button class="btn" type="submit">Hinzufügen</button>
    </form>`;

  return {
    html,
    mount(root) {
      const form = root.querySelector('#form');
      const f = form.elements;
      const error = root.querySelector('#error');
      const nameField = root.querySelector('#name-field');
      let mgTouched = false;

      const selected = () => typeById(f.type.value);

      function preview() {
        const time = new Date(f.time.value).getTime();
        const mg = Number(f.mg.value);
        if (!Number.isFinite(time) || !(mg >= 0)) { root.querySelector('#preview').innerHTML = ''; return; }
        const all = [...drinks, { time, mg }];
        const peak = levelAt(all, time + 30 * 60000, settings.halfLifeH);
        const bed = nextBedtime(time, settings.bedtime);
        const bedLevel = levelAt(all, bed, settings.halfLifeH);
        const warn = bedLevel >= 50;
        const notes = [];
        const single = recommendSingleDose(settings);
        if (mg > single) notes.push(`Mehr als ${single} mg auf einmal übersteigen den Richtwert für eine Einzeldosis.`);
        if (sumMg(drinksOnDay(drinks, time)) + mg > settings.targetMg) notes.push(`Damit liegst du über deinem Tagesziel von ${settings.targetMg} mg.`);
        if (bed - time < 6 * 3600000) notes.push('Weniger als 6 Stunden bis zur Schlafenszeit: Das kann den Schlaf verkürzen.');
        root.querySelector('#preview').innerHTML = `
          <div><p class="label">Spitze nach 30 Minuten</p><p class="value">${Math.round(peak)}<small>mg</small></p></div>
          <div><p class="label">Zur Schlafenszeit (${fmtTime(bed)})</p><p class="value ${warn ? 'warn' : ''}">${Math.round(bedLevel)}<small>mg</small></p></div>
          ${warn ? '<p class="sub full">Über 50 mg beim Einschlafen können den Schlaf stören.</p>' : ''}
          ${notes.map((n) => `<p class="sub full warn-text">${n}</p>`).join('')}`;
      }

      form.querySelectorAll('input[name=type]').forEach((r) => r.addEventListener('change', () => {
        const t = selected();
        nameField.hidden = t.id !== 'custom';
        f.ml.value = t.ml;
        f.mg.value = t.mg;
        mgTouched = false;
        preview();
      }));
      f.ml.addEventListener('input', () => {
        const t = selected();
        if (!mgTouched && t.id !== 'custom') f.mg.value = Math.round((t.mg * Number(f.ml.value)) / t.ml);
        preview();
      });
      f.mg.addEventListener('input', () => { mgTouched = true; preview(); });
      f.time.addEventListener('input', preview);

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const t = selected();
        const ml = Number(f.ml.value);
        const mg = Number(f.mg.value);
        const time = new Date(f.time.value).getTime();
        const label = t.id === 'custom' ? f.label.value.trim() || 'Eigenes Getränk' : t.label;
        const problem = !(ml > 0 && ml <= 2000) ? 'Bitte eine Menge zwischen 1 und 2000 ml angeben.'
          : !(mg >= 0 && mg <= 1000 && f.mg.value !== '') ? 'Bitte eine Koffeinmenge zwischen 0 und 1000 mg angeben.'
          : !Number.isFinite(time) ? 'Bitte einen gültigen Zeitpunkt wählen.' : '';
        error.hidden = !problem;
        error.textContent = problem;
        if (problem) return;
        await ctx.api.addDrink({ type: t.id, label, ml, mg, time });
        ctx.toast(`${esc(label)} hinzugefügt`);
        ctx.navigate('/');
      });

      preview();
    },
  };
}
