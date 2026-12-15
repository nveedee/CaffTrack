// Gesundheitsprofil: aus Alter, Grösse, Gewicht und Schwangerschaft werden Richtwerte abgeleitet.
// Quellen: EFSA 2015 (Koffein: 400 mg/Tag, 200 mg pro Einzeldosis, 3 mg/kg bei Kindern und
// Jugendlichen, 200 mg/Tag in Schwangerschaft und Stillzeit), National Sleep Foundation (Schlafbedarf),
// WHO (BMI). Es sind allgemeine Richtwerte, keine medizinische Beratung.

const CUP_MG = 95; // eine Tasse Kaffee

function minorLimit(weightKg) {
  return Number(weightKg) > 0 ? Number(weightKg) * 3 : 100;
}

export function recommendTarget({ age, weightKg, pregnant = false }) {
  if (pregnant) return 200;
  if (Number(age) > 0 && Number(age) < 18) return Math.min(400, Math.max(50, Math.round(minorLimit(weightKg) / 25) * 25));
  return 400;
}

export function recommendSingleDose({ age, weightKg, pregnant = false }) {
  if (pregnant) return 200;
  if (Number(age) > 0 && Number(age) < 18) return Math.min(200, Math.max(25, Math.round(minorLimit(weightKg) / 5) * 5));
  return 200;
}

export function sleepNeed(age) {
  const a = Number(age);
  if (a > 0 && a <= 13) return { min: 9, max: 11 };
  if (a > 0 && a <= 17) return { min: 8, max: 10 };
  if (a >= 65) return { min: 7, max: 8 };
  return { min: 7, max: 9 };
}

export function bmi({ heightCm, weightKg }) {
  const h = Number(heightCm) / 100;
  const w = Number(weightKg);
  if (!(h > 0) || !(w > 0)) return null;
  return Math.round((w / (h * h)) * 10) / 10;
}

export function bmiLabel(value) {
  if (value === null) return '';
  if (value < 18.5) return 'Untergewicht';
  if (value < 25) return 'Normalgewicht';
  if (value < 30) return 'Übergewicht';
  return 'Adipositas';
}

// Gewicht für BMI 18,5 bis 24,9 bei der angegebenen Grösse
export function normalWeightRange(heightCm) {
  const h = Number(heightCm) / 100;
  if (!(h > 0)) return null;
  return { min: Math.round(18.5 * h * h), max: Math.round(24.9 * h * h) };
}

// "HH:MM" minus Stunden
export function minusHours(hm, hours) {
  const [h, m] = hm.split(':').map(Number);
  const total = ((Math.round(h * 60 + m - hours * 60) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function healthProfile(p) {
  const targetMg = recommendTarget(p);
  const value = bmi(p);
  return {
    targetMg,
    cups: Math.floor(targetMg / CUP_MG),
    singleDoseMg: recommendSingleDose(p),
    cutoff: minusHours(p.bedtime || '22:30', 6),
    sleep: sleepNeed(p.age),
    waterL: Number(p.weightKg) > 0 ? Math.round(Number(p.weightKg) * 0.033 * 10) / 10 : null,
    bmi: value,
    bmiLabel: bmiLabel(value),
    normalWeight: normalWeightRange(p.heightCm),
  };
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

// Prüft die Eingaben des Profilformulars; liefert eine Fehlermeldung oder ''.
export function validateProfile({ name, age, heightCm, weightKg }) {
  if (!String(name).trim()) return 'Bitte gib deinen Namen an.';
  if (!(age >= 10 && age <= 110)) return 'Bitte ein Alter zwischen 10 und 110 Jahren angeben.';
  if (!(heightCm >= 100 && heightCm <= 230)) return 'Bitte eine Grösse zwischen 100 und 230 cm angeben.';
  if (!(weightKg >= 25 && weightKg <= 300)) return 'Bitte ein Gewicht zwischen 25 und 300 kg angeben.';
  return '';
}
