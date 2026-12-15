// Profilberechnungen: aus Alter, Grösse und Gewicht wird ein Richtwert für das Tagesziel abgeleitet.
// Die Werte sind allgemeine Richtwerte (EFSA), keine medizinische Beratung.

export function recommendTarget({ age, weightKg }) {
  if (Number(age) > 0 && Number(age) < 18 && Number(weightKg) > 0) {
    // Kinder und Jugendliche: höchstens ca. 3 mg pro kg Körpergewicht
    return Math.min(400, Math.max(50, Math.round((3 * Number(weightKg)) / 25) * 25));
  }
  return 400;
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
