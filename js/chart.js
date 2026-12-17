// Gráficos SVG sin librerías: línea de progreso y mini-línea para la lista.

function niceStep(range) {
  const raw = range / 3;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const norm = raw / mag;
  return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
}

const TAG_ROOM = 22; // espacio mínimo entre puntos para escribir el número de cada uno
const TAG_RISE = 12; // cuánto arriba del punto va su número

// points: [{ value, label, tag?, key? }] en orden cronológico. `tag` es el número que va sobre el
// punto (las repeticiones); si los puntos quedan muy juntos solo lo llevan los que tienen `key`.
// Devuelve { svg, xs, ys, tagYs } para la interacción.
export function lineChart(points, { width, height = 200, format = String }) {
  const tagged = points.some((p) => p.tag);
  const m = { top: tagged ? 28 : 14, right: 44, bottom: 34, left: 12 };
  const w = width - m.left - m.right;
  const h = height - m.top - m.bottom;
  const values = points.map((p) => p.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) { lo -= 5; hi += 5; }
  const step = niceStep(hi - lo);
  lo = Math.max(0, Math.floor(lo / step) * step - step);
  hi = Math.ceil(hi / step) * step;

  const x = (i) => m.left + (points.length === 1 ? w / 2 : (i / (points.length - 1)) * w);
  const y = (v) => m.top + h - ((v - lo) / (hi - lo)) * h;
  const xs = points.map((_, i) => x(i));
  const ys = points.map((p) => y(p.value));
  const tagYs = ys.map((py) => py - TAG_RISE);
  const roomy = points.length < 2 || w / (points.length - 1) >= TAG_ROOM;
  const tags = tagged ? points.map((p, i) => (p.tag && (roomy || p.key)
    ? `<text class="tag" x="${xs[i].toFixed(1)}" y="${tagYs[i].toFixed(1)}" text-anchor="middle" data-i="${i}">${p.tag}</text>` : '')).join('') : '';

  const grid = [];
  for (let v = lo; v <= hi + 1e-9; v += step) {
    grid.push(`<line class="grid" x1="${m.left}" x2="${m.left + w}" y1="${y(v)}" y2="${y(v)}"/>
      <text class="axis" x="${width - 4}" y="${y(v) + 4}" text-anchor="end">${format(v)}</text>`);
  }
  const line = xs.map((px, i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${ys[i].toFixed(1)}`).join('');
  const area = points.length > 1 ? `${line}L${xs.at(-1)},${m.top + h}L${xs[0]},${m.top + h}Z` : '';
  const first = points[0].label;
  const last = points.at(-1).label;

  const svg = `<svg class="chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">
    <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" style="stop-color:var(--accent);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/>
    </linearGradient></defs>
    ${grid.join('')}
    ${area ? `<path d="${area}" fill="url(#fill)" stroke="none"/>` : ''}
    <path class="line" d="${line}"/>
    <line class="cross" x1="0" x2="0" y1="${m.top}" y2="${m.top + h}" visibility="hidden"/>
    ${xs.map((px, i) => `<circle class="dot" cx="${px}" cy="${ys[i]}" r="4"/>`).join('')}
    ${tags}
    <circle class="focus" r="7" visibility="hidden"/>
    ${tagged ? '<text class="focus-tag" text-anchor="middle" visibility="hidden"></text>' : ''}
    <text class="axis" x="${xs[0]}" y="${height - 8}" text-anchor="${points.length === 1 ? 'middle' : 'start'}">${first}</text>
    ${points.length > 1 ? `<text class="axis" x="${xs.at(-1)}" y="${height - 8}" text-anchor="end">${last}</text>` : ''}
  </svg>`;
  return { svg, xs, ys, tagYs };
}

export function sparkline(values, { width = 64, height = 26 } = {}) {
  if (values.length < 2) return '';
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [
    3 + (i / (values.length - 1)) * (width - 6),
    3 + (height - 6) - ((v - lo) / span) * (height - 6),
  ]);
  const [lx, ly] = pts.at(-1);
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
    <polyline points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>
    <circle cx="${lx}" cy="${ly}" r="3"/></svg>`;
}
