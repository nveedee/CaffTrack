'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', 'public');

test('Koffeinmodell: Aufnahme, Halbwertszeit und Summe', async () => {
  const { levelAt, timeBelow } = await import('../public/js/caffeine.js');
  const t0 = Date.UTC(2026, 0, 1, 8);
  const drinks = [{ time: t0, mg: 100 }];
  assert.equal(levelAt(drinks, t0 - 1), 0, 'vor der Einnahme');
  const afterHalfLife = levelAt(drinks, t0 + 5 * 3600000, 5);
  assert.ok(Math.abs(afterHalfLife - 50) < 0.5, `nach einer Halbwertszeit ca. 50 mg, war ${afterHalfLife}`);
  const below = timeBelow(drinks, t0 + 3600000, 25, 5);
  assert.ok(below > t0 + 9 * 3600000 && below < t0 + 11 * 3600000);
  assert.equal(timeBelow(drinks, t0 + 20 * 3600000, 25, 5), null);
});

test('Demo-Daten sind stabil und plausibel', async () => {
  const { createDemoDrinks, createDemoSleep } = await import('../public/js/demo-data.js');
  const now = new Date(2026, 11, 15, 15, 0);
  const drinks = createDemoDrinks(now);
  assert.ok(drinks.length > 15);
  assert.ok(drinks.every((d) => d.demo && d.time <= now.getTime() && d.mg > 0));
  assert.deepEqual(createDemoDrinks(now), drinks, 'gleiche Eingabe, gleiche Daten');
  const sleep = createDemoSleep(drinks, now);
  assert.ok(sleep.length >= 10);
  for (const s of sleep) {
    const p = s.phases;
    assert.equal(p.deep + p.rem + p.light, s.asleepMin);
    assert.ok(s.score >= 40 && s.score <= 98);
    assert.ok(s.wake > s.bed && s.wake <= now.getTime());
  }
});

test('Service Worker listet nur vorhandene Dateien', () => {
  const sw = fs.readFileSync(path.join(PUBLIC, 'sw.js'), 'utf8');
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  for (const p of shell) {
    const file = p === '/' ? 'index.html' : p.slice(1);
    assert.ok(fs.existsSync(path.join(PUBLIC, file)), `${p} fehlt`);
  }
});

test('Alle importierten JS-Module existieren', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const file of walk(path.join(PUBLIC, 'js'))) {
    const src = fs.readFileSync(file, 'utf8');
    for (const [, spec] of src.matchAll(/from '(\.[^']+)'/g)) {
      assert.ok(fs.existsSync(path.resolve(path.dirname(file), spec)), `${path.basename(file)} importiert ${spec}`);
    }
  }
});

test('Profil: Tagesziel, BMI, Initialen und Validierung', async () => {
  const { recommendTarget, bmi, bmiLabel, initials, validateProfile } = await import('../public/js/profile.js');
  assert.equal(recommendTarget({ age: 30, weightKg: 70 }), 400);
  assert.equal(recommendTarget({ age: 15, weightKg: 50 }), 150);
  assert.equal(recommendTarget({ age: 12, weightKg: 20 }), 50, 'Untergrenze');
  assert.equal(bmi({ heightCm: 180, weightKg: 81 }), 25);
  assert.equal(bmiLabel(22), 'Normalgewicht');
  assert.equal(bmi({ heightCm: '', weightKg: 70 }), null);
  assert.equal(initials('anna maria meier'), 'AM');
  assert.equal(initials(''), '?');
  assert.equal(validateProfile({ name: 'A', age: 30, heightCm: 180, weightKg: 70 }), '');
  assert.match(validateProfile({ name: '', age: 30, heightCm: 180, weightKg: 70 }), /Name/);
  assert.match(validateProfile({ name: 'A', age: 5, heightCm: 180, weightKg: 70 }), /Alter/);
  assert.match(validateProfile({ name: 'A', age: 30, heightCm: NaN, weightKg: 70 }), /Grösse/);
});

test('Gesundheitsprofil: Koffeinlimits, Schlafbedarf, Trinkmenge, Normalgewicht', async () => {
  const { healthProfile, recommendSingleDose, sleepNeed, minusHours, normalWeightRange } = await import('../public/js/profile.js');
  const adult = healthProfile({ age: 30, heightCm: 180, weightKg: 75, bedtime: '22:30' });
  assert.equal(adult.targetMg, 400);
  assert.equal(adult.cups, 4);
  assert.equal(adult.singleDoseMg, 200);
  assert.equal(adult.cutoff, '16:30');
  assert.deepEqual(adult.sleep, { min: 7, max: 9 });
  assert.equal(adult.waterL, 2.5);
  assert.deepEqual(adult.normalWeight, { min: 60, max: 81 });
  assert.equal(healthProfile({ age: 30, heightCm: 170, weightKg: 60, pregnant: true }).targetMg, 200);
  assert.equal(recommendSingleDose({ age: 15, weightKg: 50 }), 150);
  assert.deepEqual(sleepNeed(15), { min: 8, max: 10 });
  assert.deepEqual(sleepNeed(70), { min: 7, max: 8 });
  assert.equal(minusHours('03:00', 6), '21:00');
  assert.equal(normalWeightRange(''), null);
});

// Künstliche Daten mit bekannter Halbwertszeit, um die Auswertung zu prüfen.
async function synth({ nights, trueHalfLife, effectPerMg, noise = 1.5 }) {
  const { levelAt } = await import('../public/js/caffeine.js');
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const drinks = [];
  const sleep = [];
  const now = new Date(2026, 11, 15, 12, 0);
  for (let i = nights; i >= 1; i--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const at = (h) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(h), Math.round((h % 1) * 60)).getTime();
    drinks.push({ id: `a${i}`, time: at(8), mg: 95, demo: false });
    drinks.push({ id: `b${i}`, time: at(15 + rnd() * 6), mg: 60 + Math.round(rnd() * 200), demo: false });
  }
  for (let i = nights - 1; i >= 0; i--) {
    const wake = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${wake.getFullYear()}-${String(wake.getMonth() + 1).padStart(2, '0')}-${String(wake.getDate()).padStart(2, '0')}`;
    const prev = new Date(wake.getFullYear(), wake.getMonth(), wake.getDate() - 1, 22, 30).getTime();
    const level = levelAt(drinks, prev, trueHalfLife);
    sleep.push({ date: key, asleepMin: 440 - level * 0.3, score: 88 - effectPerMg * level + (rnd() - 0.5) * 2 * noise, demo: false });
  }
  return { drinks, sleep, settings: { bedtime: '22:30', smoker: false, pregnant: false } };
}

test('Auswertung: findet Halbwertszeit und Wirkung in künstlichen Daten', async () => {
  const { analyze } = await import('../public/js/insights.js');
  const data = await synth({ nights: 30, trueHalfLife: 7, effectPerMg: 0.12 });
  const r = analyze(data);
  assert.equal(r.status, 'ready');
  assert.ok(r.halfLifeH >= 6 && r.halfLifeH <= 8, `Halbwertszeit ${r.halfLifeH}`);
  assert.ok(r.scorePer100 < -8 && r.scorePer100 > -16, `Wirkung ${r.scorePer100}`);
  assert.ok(r.cutoffHoursBefore >= 3 && r.cutoffHoursBefore <= 12);
});

test('Auswertung: zu wenig Nächte, Demo-Daten und fehlender Zusammenhang', async () => {
  const { analyze, effectiveHalfLife, lastCoffeeAdvice, baseHalfLife } = await import('../public/js/insights.js');
  const few = await synth({ nights: 6, trueHalfLife: 5, effectPerMg: 0.12 });
  const rf = analyze(few);
  assert.equal(rf.status, 'learning');
  assert.equal(rf.nights, 6);
  assert.equal(effectiveHalfLife({ halfLifeMode: 'auto' }, rf).h, 5);
  assert.equal(lastCoffeeAdvice({ bedtime: '22:30' }, rf).time, '16:30', 'Richtwert 6 h vor dem Schlafen');

  const demo = await synth({ nights: 20, trueHalfLife: 5, effectPerMg: 0.12 });
  assert.equal(analyze({ ...demo, sleep: demo.sleep.map((s) => ({ ...s, demo: true })) }).status, 'demo');
  assert.equal(analyze({ ...demo, drinks: demo.drinks.map((d) => ({ ...d, demo: true })) }).nights, 0, 'Demo-Getränke zählen nicht');

  const none = await synth({ nights: 30, trueHalfLife: 5, effectPerMg: 0, noise: 10 });
  assert.notEqual(analyze(none).status, 'ready', 'ohne Wirkung keine Behauptung');

  assert.equal(effectiveHalfLife({ halfLifeMode: 'manual', halfLifeH: 4 }, rf).source, 'manual');
  assert.equal(baseHalfLife({ smoker: true }), 3.5);
  assert.equal(baseHalfLife({ pregnant: true }), 9);
});
