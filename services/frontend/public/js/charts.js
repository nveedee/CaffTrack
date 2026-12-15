// Diagramme als einfaches SVG, ohne Bibliothek. Sie passen sich der Breite des Containers an.
import { levelAt } from './caffeine.js';
import { clamp, esc, fmtTime, startOfDay } from './util.js';

const observers = [];

export function disposeCharts() {
  observers.forEach((o) => o.disconnect());
  observers.length = 0;
}

function watch(el, draw) {
  draw();
  const ro = new ResizeObserver(() => {
    if (el.clientWidth !== el._w) draw();
  });
  ro.observe(el);
  observers.push(ro);
}

function niceCeil(x) {
  const p = 10 ** Math.floor(Math.log10(x));
  for (const f of [1, 2, 2.5, 5, 10]) if (f * p >= x) return f * p;
  return x;
}

const DAY = 86400000;

// Koffeinverlauf des heutigen Tages mit Jetzt-Marker, Schlafenszeit und Tooltip.
export function caffeineChart(el, { drinks, now, bedtimeTs, halfLifeH }) {
  const day0 = startOfDay(now).getTime();
  const pts = [];
  for (let m = 0; m <= 1440; m += 10) pts.push({ t: day0 + m * 60000, mg: levelAt(drinks, day0 + m * 60000, halfLifeH) });
  const nowT = now.getTime();
  const nowMg = levelAt(drinks, nowT, halfLifeH);
  const ymax = niceCeil(Math.max(...pts.map((p) => p.mg), 50) * 1.15);
  const todays = drinks.filter((d) => d.time >= day0 && d.time < day0 + DAY);
  const first = !el.dataset.drawn;

  watch(el, () => {
    const w = (el._w = el.clientWidth || 320);
    const h = w < 520 ? 210 : 250;
    const ml = 34, mr = 12, mt = 26, mb = 26;
    const iw = w - ml - mr, ih = h - mt - mb;
    const x = (t) => ml + ((t - day0) / DAY) * iw;
    const y = (v) => mt + ih - (v / ymax) * ih;
    const path = (a) => a.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.mg).toFixed(1)}`).join('');
    const past = [...pts.filter((p) => p.t < nowT), { t: nowT, mg: nowMg }];
    const future = [{ t: nowT, mg: nowMg }, ...pts.filter((p) => p.t > nowT)];
    const all = [...pts.filter((p) => p.t < nowT), { t: nowT, mg: nowMg }, ...pts.filter((p) => p.t > nowT)];
    const hours = w < 520 ? [0, 6, 12, 18] : [0, 3, 6, 9, 12, 15, 18, 21];
    const bedOnChart = bedtimeTs >= day0 && bedtimeTs < day0 + DAY;
    const bedX = x(bedtimeTs);

    el.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"
           aria-label="Geschätzter Koffeinverlauf heute. Aktuell ${Math.round(nowMg)} mg.">
        <g class="axis">
          ${[0, ymax / 2, ymax].map((v) => `
            <line class="grid" x1="${ml}" x2="${w - mr}" y1="${y(v)}" y2="${y(v)}"/>
            <text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
          ${hours.map((hr) => `<text x="${x(day0 + hr * 3600000)}" y="${h - 6}" text-anchor="middle">${String(hr).padStart(2, '0')}:00</text>`).join('')}
          <text x="${ml - 8}" y="${mt - 12}" text-anchor="end">mg</text>
        </g>
        ${bedOnChart ? `
          <line class="bed" x1="${bedX}" x2="${bedX}" y1="${mt}" y2="${mt + ih}"/>
          <text class="axis-label" x="${bedX}" y="${mt - 8}" text-anchor="${bedX > w - 60 ? 'end' : 'middle'}">Schlafen ${fmtTime(bedtimeTs)}</text>` : ''}
        <path class="area" d="${path(all)} L${x(day0 + DAY)},${y(0)} L${x(day0)},${y(0)}Z"/>
        <path class="future" d="${path(future)}"/>
        <path class="past ${first ? 'draw' : ''}" pathLength="1" d="${path(past)}"/>
        ${todays.map((d) => `<circle class="drink" cx="${x(d.time)}" cy="${y(0)}" r="3.5"><title>${esc(d.label)}, ${d.mg} mg, ${fmtTime(d.time)}</title></circle>`).join('')}
        <circle class="now" cx="${x(nowT)}" cy="${y(nowMg)}" r="5"/>
        <line class="guide" x1="0" x2="0" y1="${mt}" y2="${mt + ih}" style="display:none"/>
        <g class="tip" style="display:none">
          <rect width="96" height="24" rx="6"/><text x="48" y="16" text-anchor="middle"></text>
        </g>
        <rect class="hit" x="${ml}" y="${mt}" width="${iw}" height="${ih}"/>
      </svg>`;
    el.dataset.drawn = '1';

    const hit = el.querySelector('.hit');
    const guide = el.querySelector('.guide');
    const tip = el.querySelector('.tip');
    const tipText = tip.querySelector('text');
    hit.addEventListener('pointermove', (e) => {
      const r = hit.getBoundingClientRect();
      const px = clamp(e.clientX - r.left, 0, iw);
      const t = day0 + (px / iw) * DAY;
      const mg = levelAt(drinks, t, halfLifeH);
      guide.setAttribute('x1', ml + px);
      guide.setAttribute('x2', ml + px);
      guide.style.display = '';
      tipText.textContent = `${fmtTime(t)} · ${Math.round(mg)} mg`;
      tip.setAttribute('transform', `translate(${clamp(ml + px - 48, ml, w - mr - 96)},${mt - 2})`);
      tip.style.display = '';
    });
    hit.addEventListener('pointerleave', () => {
      guide.style.display = 'none';
      tip.style.display = 'none';
    });
  });
}

// Säulendiagramm mit optionaler Referenzlinie und Anzeige des gewählten Werts.
// values: [{ label, value, text }]; die letzte Säule ist vorgewählt.
export function barChart(el, { values, height = 160, line = null, unit = '', decimals = 0 }) {
  let selected = values.length - 1;
  const fmt = (v) => (decimals ? v.toFixed(decimals).replace('.', ',') : Math.round(v));

  watch(el, () => {
    const w = (el._w = el.clientWidth || 320);
    const ml = 34, mr = 4, mt = 14, mb = 24;
    const iw = w - ml - mr, ih = height - mt - mb;
    const ymax = niceCeil(Math.max(...values.map((v) => v.value), line ? line.value : 0, 1) * 1.1);
    const y = (v) => mt + ih - (v / ymax) * ih;
    const slot = iw / values.length;
    const bw = Math.min(28, slot * 0.58);
    const every = slot < 22 ? 2 : 1;

    el.innerHTML = `
      <svg viewBox="0 0 ${w} ${height}" width="${w}" height="${height}" role="img" aria-label="${esc(unit)}">
        <g class="axis">
          ${[0, ymax / 2, ymax].map((v) => `
            <line class="grid" x1="${ml}" x2="${w - mr}" y1="${y(v)}" y2="${y(v)}"/>
            <text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('')}
        </g>
        ${values.map((v, i) => {
          const bx = ml + slot * i + (slot - bw) / 2;
          const bh = Math.max(v.value > 0 ? 2 : 0, (v.value / ymax) * ih);
          return `<g class="col" data-i="${i}" tabindex="0">
            <rect class="slot" x="${ml + slot * i}" y="${mt}" width="${slot}" height="${ih}"/>
            <rect class="bar ${i === selected ? 'active' : ''}" x="${bx}" y="${mt + ih - bh}" width="${bw}" height="${bh}" rx="3"/>
            ${i % every === (values.length - 1) % every ? `<text class="axis-label" x="${bx + bw / 2}" y="${height - 6}" text-anchor="middle">${esc(v.label)}</text>` : ''}
          </g>`;
        }).join('')}
        ${line ? `<line class="target" x1="${ml}" x2="${w - mr}" y1="${y(line.value)}" y2="${y(line.value)}"/>
          <text class="axis-label" x="${w - mr}" y="${y(line.value) - 5}" text-anchor="end">${esc(line.label)}</text>` : ''}
      </svg>
      <p class="readout">${esc(values[selected].text ?? `${fmt(values[selected].value)} ${unit}`)}</p>`;

    el.querySelectorAll('.col').forEach((g) => {
      const pick = () => {
        selected = Number(g.dataset.i);
        el.querySelectorAll('.bar').forEach((b, i) => b.classList.toggle('active', i === selected));
        el.querySelector('.readout').textContent = values[selected].text ?? `${fmt(values[selected].value)} ${unit}`;
      };
      g.addEventListener('pointerenter', pick);
      g.addEventListener('click', pick);
      g.addEventListener('focus', pick);
    });
  });
}
