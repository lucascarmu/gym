import { progressSeries, bestSet, formatSets, formatWeight } from '../logic.js';
import { removeExerciseFromSession } from '../store.js';
import { lineChart, sparkline } from '../chart.js';
import { dayColor, esc, icon, shortDate, confirmSheet, toast } from '../ui.js';

// Qué muestra el gráfico de un ejercicio: fuerza estimada o peso con las repeticiones.
// Se recuerda en el teléfono; si no se puede guardar, arranca en fuerza.
const VIEW_KEY = 'gym.progreso';
function savedView() {
  try { return localStorage.getItem(VIEW_KEY) === 'peso' ? 'weight' : 'strength'; } catch { return 'strength'; }
}
function saveView(view) {
  try { localStorage.setItem(VIEW_KEY, view === 'weight' ? 'peso' : 'fuerza'); } catch { /* no se recuerda */ }
}

// Los ejercicios sin peso se miden en repeticiones; los demás, en fuerza estimada o en peso.
const modeFor = (exercise, view = 'strength') => (exercise.bodyweight ? 'reps' : view);
const valueIn = (mode) => (p) => (mode === 'strength' ? p.strength : mode === 'weight' ? p.weight : p.reps);
const formatIn = (mode) => (mode === 'strength' ? (n) => String(Math.round(n)) : formatWeight);
const UNIT = { strength: '', weight: ' kg', reps: ' reps' };
const RECORD = { strength: 'fuerza, tu récord', weight: 'kg, tu récord', reps: 'reps, tu récord' };
const SINCE = { strength: 'desde el inicio', weight: 'kg desde el inicio', reps: 'reps desde el inicio' };

function bestText(state, exercise) {
  const sets = state.sessions.flatMap((x) => x.sets).filter((x) => x.exerciseId === exercise.id);
  const best = bestSet(sets, exercise.bodyweight);
  if (!best) return 'Sin series todavía';
  return exercise.bodyweight ? `Mejor: ${best.reps} reps` : `Mejor: ${formatWeight(best.weight)} kg × ${best.reps}`;
}

function delta(series, mode) {
  if (series.length < 2) return { num: '', cls: '' };
  const value = valueIn(mode);
  let d = value(series.at(-1)) - value(series[0]);
  if (mode === 'strength') d = Math.round(d);
  if (Math.abs(d) < 0.005) return { num: '=', cls: 'flat' };
  return { num: `${d > 0 ? '+' : '−'}${formatIn(mode)(Math.abs(d))}`, cls: d > 0 ? 'up' : 'down' };
}

const gainText = ({ weight, gain }) => `+${gain} ${gain === 1 ? 'rep' : 'reps'} con ${formatWeight(weight)} kg`;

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
    <p class="sub">La línea sube si levantás más peso o hacés más repeticiones.</p>
    ${groups(state).map((g) => `
      <h2 class="section-title group" style="--accent:${g.color}">${esc(g.name)}</h2>
      <div class="rows" style="--accent:${g.color}">
        ${g.ids.map((id) => state.exercises[id]).filter(Boolean).map((ex) => {
          const series = progressSeries(state, ex.id);
          const mode = modeFor(ex);
          const d = delta(series, mode);
          return `<button class="row" data-ex="${ex.id}" data-color="${g.color}">
            <span class="row-main"><span class="row-name">${esc(ex.name)}</span><span class="row-meta">${bestText(state, ex)}</span></span>
            ${sparkline(series.map(valueIn(mode)))}
            <span class="delta ${d.cls}">${d.num}${d.num && d.num !== '=' ? UNIT[mode] : ''}</span>
            ${icon.chevron}
          </button>`;
        }).join('')}
      </div>`).join('')}
  </div>`;
  root.querySelectorAll('.row').forEach((row) => {
    row.addEventListener('click', () => renderDetail(root, ctx, row.dataset.ex, row.dataset.color));
  });
}

function renderDetail(root, ctx, exerciseId, color, keepScroll = false) {
  const { state } = ctx;
  const ex = state.exercises[exerciseId];
  const series = progressSeries(state, exerciseId);
  const mode = modeFor(ex, savedView());
  const value = valueIn(mode);
  const format = formatIn(mode);
  const best = series.reduce((m, p) => Math.max(m, value(p)), 0);
  const d = delta(series, mode);
  const dateLabel = (p) => (state.sessions.find((s) => s.id === p.sessionId)?.imported ? 'Tu nota' : shortDate(p.date));
  const views = [['strength', 'Fuerza'], ['weight', 'Peso y reps']];

  root.innerHTML = `<div class="screen detail" style="--accent:${color}">
    <button class="back">${icon.back}Progreso</button>
    <h1 class="title">${esc(ex.name)}</h1>
    ${series.length ? `
    ${ex.bodyweight ? '' : `<div class="switch" role="group" aria-label="Qué muestra el gráfico">
      ${views.map(([v, name]) => `<button data-view="${v}" aria-pressed="${v === mode}">${name}</button>`).join('')}
    </div>`}
    <div class="kpis">
      <div><b>${format(best)}</b><span>${RECORD[mode]}</span></div>
      <div><b>${d.num || '–'}</b><span>${SINCE[mode]}</span></div>
      <div><b>${series.length}</b><span>${series.length === 1 ? 'entrenamiento' : 'entrenamientos'}</span></div>
    </div>
    <div class="chart-box">
      <p class="readout-line" data-readout></p>
      <div data-chart></div>
      ${mode === 'weight' ? '<p class="chart-note">El número de cada punto son las repeticiones.</p>' : ''}
    </div>
    ${series.length === 1 ? '<p class="note">Entrená unas semanas más para ver tu curva.</p>' : ''}
    <h2 class="section-title">Historial</h2>
    <ul class="history">
      ${[...series].reverse().map((p) => `<li><button data-session="${p.sessionId}">
        <span class="h-date">${dateLabel(p)}</span>
        <span class="h-main"><span class="h-sets">${formatSets(p.sets)}</span>${p.repGain ? `<span class="h-gain">${gainText(p.repGain)}</span>` : ''}</span>
      </button></li>`).join('')}
    </ul>
    <p class="note">Tocá una fila si necesitás borrarla.</p>`
    : '<p class="note">Todavía no hay series de este ejercicio. Aparecen acá cuando guardes la primera.</p>'}
  </div>`;
  if (!keepScroll) window.scrollTo(0, 0);
  root.querySelector('.back').addEventListener('click', () => { renderProgress(root, ctx); window.scrollTo(0, 0); });
  if (!series.length) return;

  root.querySelectorAll('.switch button').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.view === mode) return;
    saveView(button.dataset.view);
    renderDetail(root, ctx, exerciseId, color, true);
  }));

  // Gráfico con lectura al tocar o arrastrar el dedo. En "Peso y reps" cada punto lleva sus
  // repeticiones; si no entran todas, quedan las del primero, el último, los cambios de peso y los récords.
  const holder = root.querySelector('[data-chart]');
  const readout = root.querySelector('[data-readout]');
  const points = series.map((p, i) => ({
    value: value(p),
    label: dateLabel(p),
    tag: mode === 'weight' ? String(p.reps) : undefined,
    key: i === 0 || i === series.length - 1 || p.weight !== series[i - 1].weight || Boolean(p.repGain),
  }));
  const { svg, xs, ys, tagYs } = lineChart(points, { width: holder.clientWidth, format });
  holder.innerHTML = svg;
  const el = holder.querySelector('svg');
  const cross = el.querySelector('.cross');
  const focus = el.querySelector('.focus');
  const focusTag = el.querySelector('.focus-tag');
  const show = (i) => {
    const p = series[i];
    readout.innerHTML = `<span>${dateLabel(p)}</span> ${formatSets(p.sets)}`;
    cross.setAttribute('x1', xs[i]); cross.setAttribute('x2', xs[i]); cross.setAttribute('visibility', 'visible');
    focus.setAttribute('cx', xs[i]); focus.setAttribute('cy', ys[i]); focus.setAttribute('visibility', 'visible');
    if (focusTag) {
      focusTag.textContent = points[i].tag;
      focusTag.setAttribute('x', xs[i]); focusTag.setAttribute('y', tagYs[i]); focusTag.setAttribute('visibility', 'visible');
      el.querySelectorAll('.tag').forEach((t) => { t.style.visibility = Number(t.dataset.i) === i ? 'hidden' : ''; });
    }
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
