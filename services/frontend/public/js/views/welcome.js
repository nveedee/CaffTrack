import { bmi, bmiLabel, initials, recommendTarget, validateProfile } from '../profile.js';
import { esc } from '../util.js';

export function welcomeView({ settings }, ctx) {
  const v = (x) => (x === '' || x == null ? '' : esc(x));
  const html = `
    <section class="welcome">
      <p class="eyebrow">Willkommen</p>
      <h1>Richte dein Profil ein</h1>
      <p class="muted">Mit deinen Angaben schlägt die App ein passendes Koffein-Tagesziel vor. Die Daten bleiben in diesem Browser.</p>

      <form id="form" class="card form" novalidate>
        <label class="field"><span>Name</span><input name="name" maxlength="30" autocomplete="given-name" value="${v(settings.name)}" required></label>
        <div class="grid3">
          <label class="field"><span>Alter</span><input name="age" type="number" inputmode="numeric" min="10" max="110" value="${v(settings.age)}" required></label>
          <label class="field"><span>Grösse (cm)</span><input name="heightCm" type="number" inputmode="numeric" min="100" max="230" value="${v(settings.heightCm)}" required></label>
          <label class="field"><span>Gewicht (kg)</span><input name="weightKg" type="number" inputmode="decimal" min="25" max="300" step="0.1" value="${v(settings.weightKg)}" required></label>
        </div>
        <div id="preview" class="profile-preview" aria-live="polite"></div>
        <p id="error" class="error" role="alert" hidden></p>
        <button class="btn" type="submit">Profil erstellen</button>
        <button class="text-btn" type="button" id="skip">Später ausfüllen</button>
      </form>
    </section>`;

  return {
    html,
    mount(root) {
      const form = root.querySelector('#form');
      const f = form.elements;
      const error = root.querySelector('#error');
      const read = () => ({
        name: f.name.value.trim(),
        age: f.age.value === '' ? NaN : Number(f.age.value),
        heightCm: f.heightCm.value === '' ? NaN : Number(f.heightCm.value),
        weightKg: f.weightKg.value === '' ? NaN : Number(f.weightKg.value),
      });

      function preview() {
        const p = read();
        const ok = p.name && p.age > 0 && p.heightCm > 0 && p.weightKg > 0;
        const el = root.querySelector('#preview');
        if (!ok) { el.innerHTML = ''; return; }
        const b = bmi(p);
        el.innerHTML = `
          <span class="avatar" aria-hidden="true">${esc(initials(p.name))}</span>
          <div>
            <p class="row-title">${esc(p.name)}</p>
            <p class="sub">${p.age} Jahre · ${p.heightCm} cm · ${p.weightKg} kg · BMI ${String(b).replace('.', ',')} (${bmiLabel(b)})</p>
            <p class="sub">Empfohlenes Tagesziel: <b>${recommendTarget(p)} mg</b> Koffein</p>
          </div>`;
      }
      form.addEventListener('input', preview);

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const p = read();
        const problem = validateProfile(p);
        error.hidden = !problem;
        error.textContent = problem;
        if (problem) return;
        await ctx.api.saveSettings({ ...p, targetMg: recommendTarget(p), onboarded: true });
        ctx.toast('Profil erstellt');
        ctx.navigate('/');
      });
      root.querySelector('#skip').addEventListener('click', async () => {
        await ctx.api.saveSettings({ onboarded: true });
        ctx.navigate('/');
      });
      preview();
    },
  };
}
