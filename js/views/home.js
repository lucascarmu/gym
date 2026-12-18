import { relativeDay } from '../logic.js';
import { openSessionFor } from '../store.js';
import { dayColor, esc, longDate } from '../ui.js';
import { openWorkout } from './workout.js';

const WEEK = 7 * 86400000;

function lastSession(state, dayId) {
  return state.sessions
    .filter((x) => x.dayId === dayId && x.sets.length)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
}

function dayMeta(state, day) {
  const open = openSessionFor(state, day.id);
  if (open?.sets.length) {
    const n = open.sets.length;
    return { text: `En curso: ${n} ${n === 1 ? 'serie' : 'series'}`, live: true };
  }
  const count = `${day.exerciseIds.length} ${day.exerciseIds.length === 1 ? 'ejercicio' : 'ejercicios'}`;
  const last = lastSession(state, day.id);
  if (!last) return { text: count };
  return { text: `${count}, ${last.imported ? 'cargado de tu nota' : relativeDay(last.startedAt)}` };
}

function weekLine(state) {
  const since = Date.now() - WEEK;
  const recent = state.sessions.filter((x) => !x.imported && x.sets.length && new Date(x.startedAt) > since);
  if (!recent.length) return 'Elegí el día que vas a entrenar.';
  const sets = recent.reduce((n, x) => n + x.sets.length, 0);
  const t = recent.length === 1 ? '1 entrenamiento' : `${recent.length} entrenamientos`;
  return `Últimos 7 días: ${t} y ${sets} ${sets === 1 ? 'serie' : 'series'}.`;
}

export function renderHome(root, ctx) {
  const { state } = ctx;
  root.innerHTML = `<div class="screen">
    <h1 class="title">Entrenar</h1>
    <p class="sub">${longDate()}</p>
    <div class="days">
      ${state.days.map((day, i) => {
        const meta = dayMeta(state, day);
        return `<button class="day" data-id="${day.id}" style="--accent:${dayColor(i)}">
          <span class="disc">${day.exerciseIds.length}</span>
          <span><span class="day-name">${esc(day.name)}</span>
          <span class="day-meta${meta.live ? ' live' : ''}">${esc(meta.text)}</span></span>
        </button>`;
      }).join('')}
    </div>
    <p class="week">${state.days.length ? weekLine(state) : 'No tenés días cargados. Agregá uno en Ajustes.'}</p>
    <button class="edit-link" data-edit>Editar rutina</button>
  </div>`;
  root.querySelector('[data-edit]').addEventListener('click', () => ctx.go('settings'));
  root.querySelectorAll('.day').forEach((button) => {
    button.addEventListener('click', () => openWorkout(button.dataset.id, ctx));
  });
}
