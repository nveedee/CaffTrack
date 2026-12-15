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

// ---- Garmin-Export: ZIP, Parser, Rhythmus ----
const zlib = require('node:zlib');

function buildZip(files, { zip64 = false } = {}) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data, deflate } of files) {
    const nameBuf = Buffer.from(name);
    const raw = Buffer.from(data);
    const body = deflate ? zlib.deflateRawSync(raw) : raw;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(deflate ? 8 : 0, 8);
    lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nameBuf.length, 26);
    parts.push(lh, nameBuf, body);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(45, 4); cd.writeUInt16LE(45, 6); cd.writeUInt16LE(deflate ? 8 : 0, 10);
    cd.writeUInt16LE(nameBuf.length, 28);
    let extra = Buffer.alloc(0);
    if (zip64) {
      cd.writeUInt32LE(0xffffffff, 20); cd.writeUInt32LE(0xffffffff, 24); cd.writeUInt32LE(0xffffffff, 42);
      extra = Buffer.alloc(28);
      extra.writeUInt16LE(1, 0); extra.writeUInt16LE(24, 2);
      extra.writeBigUInt64LE(BigInt(raw.length), 4); extra.writeBigUInt64LE(BigInt(body.length), 12); extra.writeBigUInt64LE(BigInt(offset), 20);
      cd.writeUInt16LE(extra.length, 30);
    } else {
      cd.writeUInt32LE(body.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt32LE(offset, 42);
    }
    central.push(cd, nameBuf, extra);
    offset += 30 + nameBuf.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  let z64 = Buffer.alloc(0);
  if (zip64) {
    eocd.writeUInt16LE(0xffff, 10); eocd.writeUInt32LE(0xffffffff, 12); eocd.writeUInt32LE(0xffffffff, 16);
    const rec = Buffer.alloc(56);
    rec.writeUInt32LE(0x06064b50, 0); rec.writeBigUInt64LE(44n, 4);
    rec.writeBigUInt64LE(BigInt(files.length), 24); rec.writeBigUInt64LE(BigInt(files.length), 32);
    rec.writeBigUInt64LE(BigInt(cdBuf.length), 40); rec.writeBigUInt64LE(BigInt(offset + cdBuf.length - cdBuf.length), 48);
    const loc = Buffer.alloc(20);
    loc.writeUInt32LE(0x07064b50, 0); loc.writeBigUInt64LE(BigInt(offset + cdBuf.length), 8); loc.writeUInt32LE(1, 16);
    z64 = Buffer.concat([rec, loc]);
  } else {
    eocd.writeUInt16LE(files.length, 8); eocd.writeUInt16LE(files.length, 10);
    eocd.writeUInt32LE(cdBuf.length, 12); eocd.writeUInt32LE(offset, 16);
  }
  return Buffer.concat([...parts, cdBuf, z64, eocd]);
}

const sleepRecord = (date, startGmt, endGmt, extra = {}) => ({
  sleepStartTimestampGMT: startGmt, sleepEndTimestampGMT: endGmt, calendarDate: date,
  deepSleepSeconds: 5400, lightSleepSeconds: 16200, remSleepSeconds: 5400, awakeSleepSeconds: 1200,
  sleepScores: { overallScore: 81 }, ...extra,
});

test('ZIP-Leser: Deflate, Stored, nur gewählte Dateien, auch ZIP64', async () => {
  const { readZip } = await import('../public/js/zip.js');
  const files = [
    { name: 'DI_CONNECT/DI-Connect-Wellness/2024-01-01_2024-03-01_123_sleepData.json', data: '[{"a":1}]', deflate: true },
    { name: 'DI_CONNECT/DI-Connect-Fitness/activities.json', data: '{"x":2}', deflate: false },
    { name: 'DI_CONNECT/DI-Connect-Wellness/', data: '', deflate: false },
  ];
  for (const zip64 of [false, true]) {
    const blob = new Blob([buildZip(files, { zip64 })]);
    const { names, files: picked } = await readZip(blob, (n) => /sleepdata/i.test(n));
    assert.equal(names.length, 2, `zip64=${zip64}: Verzeichnisse zählen nicht`);
    assert.equal(picked.length, 1);
    assert.equal(picked[0].text, '[{"a":1}]');
    const other = await readZip(blob, (n) => /activities/.test(n));
    assert.equal(other.files[0].text, '{"x":2}');
  }
  await assert.rejects(() => readZip(new Blob(['kein zip']), () => true), /ZIP/);
});

test('Garmin-Parser: Zeiten, Phasen, Wert, Nickerchen und Ungültiges', async () => {
  const { parseSleepJson, importFiles, mergeSleep } = await import('../public/js/garmin-import.js');
  const json = JSON.stringify([
    sleepRecord('2024-03-02', '2024-03-01T22:30:00.0', '2024-03-02T06:30:00.0'),
    sleepRecord('2024-03-02', '2024-03-02T13:00:00.0', '2024-03-02T13:40:00.0', { deepSleepSeconds: 0, lightSleepSeconds: 2400, remSleepSeconds: 0, awakeSleepSeconds: 0 }),
    sleepRecord('2024-03-03', '2024-03-02T23:00:00.0', '2024-03-03T07:00:00.0', { sleepScores: { overall: { value: 77 } } }),
    { calendarDate: '2024-03-04' },
    sleepRecord('2024-03-05', '2024-03-05T06:00:00.0', '2024-03-05T05:00:00.0'),
  ]);
  const r = parseSleepJson(json);
  assert.equal(r.records, 5);
  assert.equal(r.entries.length, 2, 'Nickerchen, leere und unlogische Einträge fallen weg');
  const a = r.entries[0];
  assert.equal(a.date, '2024-03-02');
  assert.equal(a.asleepMin, 450);
  assert.deepEqual(a.phases, { deep: 90, rem: 90, light: 270, awake: 20 });
  assert.equal(a.score, 81);
  assert.equal(a.wake - a.bed, 8 * 3600000);
  assert.equal(r.entries[1].score, 77, 'neues Feldformat');
  assert.deepEqual(parseSleepJson('kaputt'), { entries: [], records: 0, keys: [] });

  const zip = buildZip([{ name: 'DI_CONNECT/DI-Connect-Wellness/2024_9_sleepData.json', data: json, deflate: true },
    { name: 'DI_CONNECT/DI-Connect-User/user_profile.json', data: '{}', deflate: true }]);
  const imp = await importFiles([new File([zip], 'export.zip')]);
  assert.equal(imp.entries.length, 2);
  assert.ok(imp.types['sleepData.json'] && imp.types['user_profile.json'], 'Dateitypen ohne Datum und Konto-Nummer');
  assert.equal((await importFiles([new File(['{'], 'x.json')])).entries.length, 0);

  const merged = mergeSleep(
    [{ date: '2024-03-03', asleepMin: 470, score: 90 }, { date: '2024-03-04', asleepMin: 400, score: 70, live: true }],
    imp.entries);
  assert.deepEqual(merged.map((m) => m.date), ['2024-03-02', '2024-03-03', '2024-03-04']);
  assert.equal(merged[1].score, 90, 'Live-Wert gewinnt');
  assert.ok(merged[1].bed, 'Zeiten bleiben aus dem Export');
  assert.ok(!merged[0].live && merged[1].live);
});

test('Schlafenszeit je Wochentag und nach Mitternacht', async () => {
  const { hmFor, bedtimeAt, nextBedtime } = await import('../public/js/caffeine.js');
  const fri = new Date(2026, 11, 18, 12).getTime(); // Freitag
  const spec = { bedtime: '22:30', bedtimeByDay: [null, null, null, null, null, '00:30', null] };
  assert.equal(hmFor(spec, fri), '00:30');
  assert.equal(hmFor(spec, new Date(2026, 11, 17, 12)), '22:30');
  assert.equal(new Date(bedtimeAt(fri, spec)).getDate(), 19, '00:30 gilt für die Nacht nach dem Freitagabend');
  assert.equal(new Date(bedtimeAt(fri, '22:30')).getHours(), 22);
  const late = new Date(2026, 11, 17, 23, 0).getTime(); // Donnerstag nach 22:30
  assert.equal(new Date(nextBedtime(late, spec)).getDate(), 19, 'morgen ist Freitag: 00:30 in der Nacht auf Samstag');
});

test('Rhythmus: Mittelwerte um Mitternacht, Wochentage, sozialer Jetlag', async () => {
  const { analyzeRhythm } = await import('../public/js/rhythm.js');
  const sleep = [];
  for (let i = 0; i < 28; i++) {
    const evening = new Date(2026, 10, 1 + i); // ab So 1. Nov 2026
    const dow = evening.getDay();
    const free = dow === 5 || dow === 6; // Freitag-/Samstagabend: spät ins Bett
    const bed = new Date(evening.getFullYear(), evening.getMonth(), evening.getDate() + (free ? 1 : 0), free ? 0 : 23, free ? 30 : 0).getTime();
    const wake = new Date(evening.getFullYear(), evening.getMonth(), evening.getDate() + 1, free ? 9 : 6, free ? 0 : 30).getTime();
    sleep.push({ date: '2026-11-01', bed, wake, asleepMin: 450, demo: false, phases: { deep: 60, rem: 90, light: 280, awake: 20 } });
  }
  const r = analyzeRhythm(sleep);
  assert.equal(r.n, 28);
  assert.equal(r.byDay[1].bed, '23:00', 'Montagabend');
  assert.equal(r.byDay[5].bed, '00:30', 'Freitagabend, Einschlafen nach Mitternacht');
  assert.equal(r.byDay[2].wake, '06:30', 'Dienstagmorgen');
  assert.equal(r.byDay[6].wake, '09:00', 'Samstagmorgen');
  assert.ok(r.weekend.jetlagMin > 60, `Jetlag ${r.weekend.jetlagMin}`);
  assert.equal(r.weekend.bedDiffMin, 90, '23:00 gegen 00:30');
  assert.equal(r.weekend.wakeDiffMin, 150, '06:30 gegen 09:00');
  assert.deepEqual(Object.keys(r.phases), ['deep', 'rem', 'light', 'awake']);
  assert.equal(analyzeRhythm([{ date: 'x', asleepMin: 400 }]), null, 'ohne Zeiten keine Auswertung');
  // 23:30 und 00:30 mitteln zu 00:00, nicht zu 12:00
  const two = [new Date(2026, 10, 2, 23, 30).getTime(), new Date(2026, 10, 3, 0, 30).getTime()]
    .map((bed) => ({ bed, wake: bed + 8 * 3600000, asleepMin: 400 }));
  assert.equal(analyzeRhythm(two).overall.bed, '00:00');
});
