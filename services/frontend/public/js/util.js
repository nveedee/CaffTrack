// Kleine Hilfsfunktionen für Datum, Zeit und Text.

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export const pad = (n) => String(n).padStart(2, '0');
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export const fmtTime = (d) => {
  const x = new Date(d);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
};

export const fmtDuration = (min) => `${Math.floor(min / 60)} h ${pad(Math.round(min % 60))} min`;
export const fmtDateLong = (d) => `${WEEKDAYS[new Date(d).getDay()]}, ${new Date(d).getDate()}. ${MONTHS[new Date(d).getMonth()]}`;
export const fmtDateShort = (d) => `${WEEKDAYS_SHORT[new Date(d).getDay()]} ${new Date(d).getDate()}.${new Date(d).getMonth() + 1}.`;
export const weekdayShort = (d) => WEEKDAYS_SHORT[new Date(d).getDay()];

// Wert für <input type="datetime-local"> in lokaler Zeit.
export const toLocalInput = (d) => `${dayKey(d)}T${fmtTime(d)}`;

// "Heute 14:05", "Gestern 21:00" oder "Mo 14.12. 08:30"
export function fmtWhen(ts, now = new Date()) {
  const diff = Math.round((startOfDay(now) - startOfDay(ts)) / 86400000);
  const day = diff === 0 ? 'Heute' : diff === 1 ? 'Gestern' : fmtDateShort(ts);
  return `${day} ${fmtTime(ts)}`;
}
