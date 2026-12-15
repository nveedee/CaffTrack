import { healthProfile } from '../profile.js';

const de = (n) => String(n).replace('.', ',');

// Zeigt die aus dem Profil berechneten Richtwerte. `p` braucht age, heightCm, weightKg, pregnant, bedtime.
export function healthFacts(p) {
  const h = healthProfile(p);
  const minor = Number(p.age) > 0 && Number(p.age) < 18;
  const reason = p.pregnant ? 'Schwangerschaft und Stillzeit' : minor ? '3 mg pro kg Körpergewicht' : 'gesunde Erwachsene';
  return `
    <dl class="facts">
      <div><dt>Koffein pro Tag</dt><dd>bis ${h.targetMg} mg<small>${reason}, etwa ${h.cups} ${h.cups === 1 ? 'Tasse' : 'Tassen'} Kaffee</small></dd></div>
      <div><dt>Pro Einzeldosis</dt><dd>bis ${h.singleDoseMg} mg<small>nicht alles auf einmal</small></dd></div>
      <div><dt>Letztes Koffein</dt><dd>bis ${h.cutoff} Uhr<small>6 Stunden vor der Schlafenszeit</small></dd></div>
      <div><dt>Schlafbedarf</dt><dd>${h.sleep.min} bis ${h.sleep.max} Stunden<small>pro Nacht</small></dd></div>
      ${h.waterL ? `<div><dt>Trinkmenge</dt><dd>ca. ${de(h.waterL)} l<small>pro Tag, ohne Sport und Hitze</small></dd></div>` : ''}
      ${h.normalWeight ? `<div><dt>Normalgewicht</dt><dd>${h.normalWeight.min} bis ${h.normalWeight.max} kg<small>BMI 18,5 bis 24,9${h.bmi ? `, dein BMI ${de(h.bmi)}` : ''}</small></dd></div>` : ''}
    </dl>
    <p class="sub">Allgemeine Richtwerte (EFSA, National Sleep Foundation, WHO), keine medizinische Beratung. Bei Erkrankungen oder Medikamenten bitte ärztlich abklären.</p>`;
}
