import { api } from './api.js';
import { disposeCharts } from './charts.js';
import { dashboardView } from './views/dashboard.js';
import { addView } from './views/add.js';
import { sleepView } from './views/sleep.js';
import { historyView } from './views/history.js';
import { settingsView } from './views/settings.js';
import { welcomeView } from './views/welcome.js';
import { analyze, effectiveHalfLife } from './insights.js';
import { analyzeRhythm } from './rhythm.js';

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ROUTES = [
  { path: '/', label: 'Übersicht', short: 'Übersicht', view: dashboardView, icon: icon('<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>') },
  { path: '/add', label: 'Erfassen', short: 'Erfassen', view: addView, icon: icon('<path d="M12 5v14M5 12h14"/>') },
  { path: '/sleep', label: 'Schlaf', short: 'Schlaf', view: sleepView, icon: icon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>') },
  { path: '/history', label: 'Verlauf', short: 'Verlauf', view: historyView, icon: icon('<path d="M5 20V11M12 20V5M19 20v-7"/>') },
  { path: '/settings', label: 'Einstellungen', short: 'Profil', view: settingsView, icon: icon('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>') },
];

const WELCOME = { path: '/welcome', label: 'Willkommen', view: welcomeView };
const view = document.getElementById('view');
const toastEl = document.getElementById('toast');
let toastTimer;
let renderId = 0;
let lastPath = null;

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function applyTheme(settings) {
  if (settings.theme === 'light' || settings.theme === 'dark') document.documentElement.dataset.theme = settings.theme;
  else delete document.documentElement.dataset.theme;
}

const ctx = {
  api,
  toast,
  applyTheme,
  install: { event: null },
  navigate: (path) => { location.hash = path; },
  refresh: () => render(),
};

function renderNav(active) {
  const link = (r, text) => `<a href="#${r.path}" ${r.path === active ? 'aria-current="page"' : ''}>${r.icon}<span>${text}</span></a>`;
  document.getElementById('nav-side').innerHTML = ROUTES.map((r) => link(r, r.label)).join('');
  document.getElementById('nav-tabs').innerHTML = ROUTES.map((r) => link(r, r.short)).join('');
}

async function render() {
  const id = ++renderId;
  const path = location.hash.slice(1) || '/';
  const [drinks, sleep, rawSettings, garmin, importInfo] = await Promise.all([api.listDrinks(), api.listSleep(), api.getSettings(), api.getGarminStatus(), api.garminImportInfo()]);
  if (id !== renderId) return; // eine neuere Anfrage hat übernommen

  // Beim ersten Start zuerst das Profil einrichten.
  const settings = rawSettings;
  if (!settings.onboarded && path !== '/welcome') { location.replace('#/welcome'); return; }
  if (settings.onboarded && path === '/welcome') { location.replace('#/'); return; }
  const route = path === '/welcome' ? WELCOME : ROUTES.find((r) => r.path === path) || ROUTES[0];
  document.querySelector('.app').classList.toggle('bare', route === WELCOME);

  applyTheme(settings);
  if (route !== WELCOME) renderNav(route.path);
  document.title = `${route.label} · Caffeine Tracker`;

  const scroll = window.scrollY;
  disposeCharts();
  // Halbwertszeit: manuell, aus dem eigenen Schlaf berechnet oder Grundwert aus dem Profil.
  // Schlafenszeit: aus echten Garmin-Zeiten (pro Wochentag), sonst der eingestellte Wert.
  const rhythm = analyzeRhythm(sleep);
  const auto = settings.bedtimeAuto !== false && rhythm && !rhythm.demo && rhythm.n >= 5;
  const base = {
    ...settings,
    bedtimeManual: settings.bedtime,
    bedtimeSource: auto ? 'garmin' : 'manual',
    ...(auto ? { bedtime: rhythm.overall.bed, bedtimeByDay: rhythm.byDay.map((d) => d.bed) } : {}),
  };
  const insights = analyze({ drinks, sleep, settings: base });
  const hl = effectiveHalfLife(base, insights);
  const eff = { ...base, halfLifeManual: settings.halfLifeH, halfLifeH: hl.h, halfLifeSource: hl.source };
  const { html, mount } = route.view({ drinks, sleep, settings: eff, garmin, insights, rhythm, importInfo }, ctx);
  view.innerHTML = html;
  const changed = lastPath !== route.path;
  view.classList.toggle('enter', changed);
  mount(view);
  if (changed) {
    window.scrollTo(0, 0);
    if (lastPath !== null) view.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, scroll);
  }
  lastPath = route.path;
}

window.addEventListener('hashchange', render);
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  ctx.install.event = e;
});
// Zeit läuft weiter: Übersicht jede Minute auffrischen, solange nichts bearbeitet wird.
setInterval(() => {
  if (!document.hidden && (location.hash === '' || location.hash === '#/') && !document.activeElement?.closest('main')) render();
}, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (location.hash === '' || location.hash === '#/')) render(); });

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((e) => console.error('Service Worker:', e));
}
