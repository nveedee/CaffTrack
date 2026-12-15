// Erzeugt realistische Demo-Daten. Alles hier ist erfunden und wird in der Oberfläche
// als "Demo-Daten" gekennzeichnet. Sobald die Microservices Daten liefern, entfällt diese Datei.
import { DRINK_TYPES } from './presets.js';
import { levelAt } from './caffeine.js';
import { addDays, clamp, dayKey, startOfDay } from './util.js';

// Deterministischer Zufall pro Tag, damit die Demo-Daten bei jedem Laden gleich aussehen.
function rng(seedText) {
  let seed = 0;
  for (const c of seedText) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0;
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function at(day, hours) {
  const d = new Date(day);
  d.setHours(Math.floor(hours), Math.round((hours % 1) * 60), 0, 0);
  return d.getTime();
}

const TYPE = Object.fromEntries(DRINK_TYPES.map((t) => [t.id, t]));

export function createDemoDrinks(now = new Date(), days = 15) {
  const drinks = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(startOfDay(now), -i);
    const r = rng(dayKey(day));
    const plan = [['coffee', 7 + r() * 1.3]];
    if (r() < 0.7) plan.push([r() < 0.5 ? 'espresso' : 'coffee', 10 + r() * 1.2]);
    if (r() < 0.55) plan.push([r() < 0.5 ? 'cola' : 'tea', 13.5 + r() * 2]);
    if (r() < 0.3) plan.push(['energy', 15.5 + r() * 2.5]);
    for (const [typeId, hour] of plan) {
      const time = at(day, hour);
      if (time > now.getTime()) continue;
      const t = TYPE[typeId];
      drinks.push({ id: `demo-${time}`, type: typeId, label: t.label, ml: t.ml, mg: t.mg, time, demo: true });
    }
  }
  return drinks;
}

// Schlafdaten, die leicht vom Koffeinspiegel beim Einschlafen abhängen (nur für die Demo).
export function createDemoSleep(drinks, now = new Date(), nights = 14, halfLifeH = 5) {
  const sleep = [];
  for (let i = nights - 1; i >= 0; i--) {
    const wakeDay = addDays(startOfDay(now), -i);
    const prevDay = addDays(wakeDay, -1);
    const r = rng(`sleep-${dayKey(wakeDay)}`);
    const bedHour = 22.4 + (r() - 0.3) * 1.2;
    const bed = at(prevDay, bedHour);
    const lvl = levelAt(drinks, bed, halfLifeH);
    const asleepMin = clamp(Math.round(455 - lvl * 0.5 + (r() - 0.5) * 40), 300, 520);
    const awake = Math.round(asleepMin * (0.05 + lvl * 0.00015));
    const deep = Math.round(asleepMin * (0.18 - lvl * 0.0003));
    const rem = Math.round(asleepMin * 0.22);
    const wake = bed + (asleepMin + awake) * 60000;
    if (wake > now.getTime()) continue;
    sleep.push({
      id: `demo-sleep-${dayKey(wakeDay)}`,
      date: dayKey(wakeDay),
      bed,
      wake,
      asleepMin,
      phases: { deep, rem, light: asleepMin - deep - rem, awake },
      score: clamp(Math.round(90 - lvl * 0.13 + (r() - 0.5) * 8), 40, 98),
      demo: true,
    });
  }
  return sleep;
}
