import { progressSeries, bestSet, formatSets, formatWeight } from '../logic.js';
import { removeExerciseFromSession } from '../store.js';
import { lineChart, sparkline } from '../chart.js';
import { dayColor, esc, icon, shortDate, confirmSheet, toast } from '../ui.js';

function bestText(state, exercise) {
  const sets = state.sessions.flatMap((x) => x.sets).filter((x) => x.exerciseId === exercise.id);
  const best = bestSet(sets, exercise.bodyweight);
  if (!best) return 'Sin series todavía';
  return exercise.bodyweight ? `Mejor: ${best.reps} reps` : `Mejor: ${formatWeight(best.weight)} kg × ${best.reps}`;
}

function delta(series, exercise) {
  if (series.length < 2) return { text: '', cls: '' };
  const d = series.at(-1).value - series[0].value;
  const unit = exercise.bodyweight ? ' reps' : ' kg';
  if (d === 0) return { text: '=', cls: 'flat' };
  return { text: `${d > 0 ? '+' : '−'}${formatWeight(Math.abs(d))}${unit}`, cls: d > 0 ? 'up' : 'down' };
}

function groups(state) {
  const listed = new Set(state.days.flatMap((d) => d.exerciseIds));
  const out = state.days.map((day, i) => ({ name: day.name, color: dayColor(i), ids: day.exerciseIds }));
  const others = Object.keys(state.exercises).filter((id) => !listed.has(id)
    && state.sessions.some((x) => x.sets.some((s) => s.exerciseId === id)));
  if (others.length) out.push({ name: 'Otros ejercicios', color: 'var(--dust)', ids: others });
  return out;
}

export function renderProgress(root, ctx) {
  const { state } = ctx;
  root.innerHTML = `<div class="screen">
    <h1 class="title">Progreso</h1>
    <p class="sub">Tu mejor serie de cada entrenamiento.</p>
    ${groups(state).map((g) => `
      <h2 class="section-title group" style="--accent:${g.color}">${esc(g.name)}</h2>
      <div class="rows" style="--accent:${g.color}">
        ${g.ids.map((id) => state.exercises[id]).filter(Boolean).map((ex) => {
          const series = progressSeries(state, ex.id);
          const d = delta(series, ex);
          return `<button class="row" data-ex="${ex.id}" data-color="${g.color}">
            <span class="row-main"><span class="row-name">${esc(ex.name)}</span><span class="row-meta">${bestText(state, ex)}</span></span>
            ${sparkline(series.map((p) => p.value))}
            <span class="delta ${d.cls}">${d.text}</span>
            ${icon.chevron}
          </button>`;
        }).join('')}
      </div>`).join('')}
  </div>`;
  root.querySelectorAll('.row').forEach((row) => {
    row.addEventListener('click', () => renderDetail(root, ctx, row.dataset.ex, row.dataset.color));
  });
}

function renderDetail(root, ctx, exerciseId, color) {
  const { state } = ctx;
  const ex = state.exercises[exerciseId];
  const series = progressSeries(state, exerciseId);
  const unit = ex.bodyweight ? 'reps' : 'kg';
  const best = series.reduce((m, p) => Math.max(m, p.value), 0);
  const d = delta(series, ex);
  const dateLabel = (p) => (state.sessions.find((s) => s.id === p.sessionId)?.imported ? 'Tu nota' : shortDate(p.date));

  root.innerHTML = `<div class="screen detail" style="--accent:${color}">
    <button class="back">${icon.back}Progreso</button>
    <h1 class="title">${esc(ex.name)}</h1>
    ${series.length ? `
    <div class="kpis">
      <div><b>${formatWeight(best)}</b><span>${unit}, tu récord</span></div>
      <div><b>${d.text ? d.text.replace(` ${unit}`, '') : '–'}</b><span>${unit} desde el inicio</span></div>
      <div><b>${series.length}</b><span>${series.length === 1 ? 'entrenamiento' : 'entrenamientos'}</span></div>
    </div>
    <div class="chart-box">
      <p class="readout-line" data-readout></p>
      <div data-chart></div>
    </div>
    ${series.length === 1 ? '<p class="note">Entrená unas semanas más para ver tu curva.</p>' : ''}
    <h2 class="section-title">Historial</h2>
    <ul class="history">
      ${[...series].reverse().map((p) => `<li><button data-session="${p.sessionId}">
        <span class="h-date">${dateLabel(p)}</span><span class="h-sets">${formatSets(p.sets)}</span></button></li>`).join('')}
    </ul>
    <p class="note">Tocá una fila si necesitás borrarla.</p>`
    : '<p class="note">Todavía no hay series de este ejercicio. Aparecen acá cuando guardes la primera.</p>'}
  </div>`;
  window.scrollTo(0, 0);
  root.querySelector('.back').addEventListener('click', () => { renderProgress(root, ctx); window.scrollTo(0, 0); });
  if (!series.length) return;

  // Gráfico con lectura al tocar o arrastrar el dedo.
  const holder = root.querySelector('[data-chart]');
  const readout = root.querySelector('[data-readout]');
  const points = series.map((p) => ({ value: p.value, label: dateLabel(p) }));
  const { svg, xs, ys } = lineChart(points, { width: holder.clientWidth, format: formatWeight });
  holder.innerHTML = svg;
  const el = holder.querySelector('svg');
  const cross = el.querySelector('.cross');
  const focus = el.querySelector('.focus');
  const show = (i) => {
    const p = series[i];
    readout.innerHTML = `<span>${dateLabel(p)}</span> ${formatSets(p.sets)}`;
    cross.setAttribute('x1', xs[i]); cross.setAttribute('x2', xs[i]); cross.setAttribute('visibility', 'visible');
    focus.setAttribute('cx', xs[i]); focus.setAttribute('cy', ys[i]); focus.setAttribute('visibility', 'visible');
  };
  const nearest = (clientX) => {
    const box = el.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * el.viewBox.baseVal.width;
    return xs.reduce((best, x, i) => (Math.abs(x - px) < Math.abs(xs[best] - px) ? i : best), 0);
  };
  el.addEventListener('pointerdown', (e) => show(nearest(e.clientX)));
  el.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') show(nearest(e.clientX)); });
  show(series.length - 1);

  root.querySelector('.history').addEventListener('click', async (e) => {
    const button = e.target.closest('[data-session]');
    if (!button) return;
    const p = series.find((x) => x.sessionId === button.dataset.session);
    const ok = await confirmSheet({
      title: `¿Borrar ${formatSets(p.sets)}?`,
      message: `Se borra ${ex.name} del ${dateLabel(p).toLowerCase()}. No se puede deshacer.`,
      action: 'Borrar',
    });
    if (!ok) return;
    removeExerciseFromSession(state, p.sessionId, exerciseId);
    ctx.save();
    toast('Borrado');
    renderDetail(root, ctx, exerciseId, color);
  });
}
