import { exportJSON, importJSON, addExerciseToDay, removeExerciseFromDay, removedExercises } from '../store.js';
import { uid } from '../seed.js';
import { relativeDay, formatWeight } from '../logic.js';
import { dayColor, esc, icon, toast, confirmSheet, promptSheet, actionSheet } from '../ui.js';
import { figureSvg, CATALOG } from '../figures.js';
import { goalFor, latestWeight } from '../nutrition.js';
import { openStudy } from './study.js';
import { openWatchSetup, watchLine } from './watch.js';

const BACKUP_KEY = 'gym.lastBackup';
const plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

function isInstalled() {
  return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
}

function backupLine() {
  const last = localStorage.getItem(BACKUP_KEY);
  return last ? `Tu última copia es de ${relativeDay(last)}.` : 'Todavía no guardaste ninguna copia.';
}

async function saveBackup(state) {
  const date = new Date().toISOString().slice(0, 10);
  const file = new File([exportJSON(state)], `gym-${date}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Copia de Gym' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    localStorage.setItem(BACKUP_KEY, new Date().toISOString());
    return true;
  } catch (error) {
    if (error.name !== 'AbortError') toast('No se pudo guardar la copia. Probá de nuevo.', 'error');
    return false;
  }
}

const GOAL_NAMES = { gain: 'Ganar masa', cut: 'Definir', keep: 'Mantenerte' };
const PACE_NAMES = { slow: 'ritmo tranquilo', normal: 'ritmo normal', fast: 'ritmo rápido' };

function studyLine(n) {
  if (!n.profile) return 'Todavía no lo hiciste. Calcula tus calorías y macros.';
  const kcal = goalFor(n, latestWeight(n)).kcal.toLocaleString('es-AR');
  const goal = n.profile.goal === 'keep' ? GOAL_NAMES.keep : `${GOAL_NAMES[n.profile.goal]}, ${PACE_NAMES[n.profile.pace]}`;
  return `${goal}: ${kcal} kcal por día. Tocá para rehacerlo.`;
}

export function renderSettings(root, ctx) {
  const { state } = ctx;
  const sets = state.sessions.filter((x) => !x.imported).reduce((n, x) => n + x.sets.length, 0);
  const workouts = state.sessions.filter((x) => !x.imported && x.sets.length).length;

  root.innerHTML = `<div class="screen">
    <h1 class="title">Ajustes</h1>
    <h2 class="section-title">Tu rutina</h2>
    <div class="rows">
      ${state.days.map((day, i) => `<button class="row" data-day="${day.id}" style="--accent:${dayColor(i)}">
        <span class="disc">${day.exerciseIds.length}</span>
        <span class="row-main"><span class="row-name">${esc(day.name)}</span></span>${icon.chevron}</button>`).join('')}
      <button class="row add" data-add-day><span class="plus">${plus}</span>Agregar día</button>
    </div>

    <h2 class="section-title">Comida</h2>
    <div class="rows">
      <button class="row" data-study><span class="row-main"><span class="row-name">Tu estudio</span>
        <span class="row-meta">${studyLine(state.nutrition)}</span></span>${icon.chevron}</button>
      <button class="row" data-watch><span class="row-main"><span class="row-name">Apple Watch</span>
        <span class="row-meta">${watchLine(state.nutrition) ?? 'Armá el atajo para traer tu gasto.'}</span></span>${icon.chevron}</button>
    </div>

    <h2 class="section-title">Copia de seguridad</h2>
    <div class="rows">
      <button class="row" data-backup><span class="row-main"><span class="row-name">Guardar copia</span>
        <span class="row-meta">${backupLine()}</span></span>${icon.chevron}</button>
      <button class="row" data-restore><span class="row-main"><span class="row-name">Restaurar copia</span>
        <span class="row-meta">Usá un archivo que guardaste antes.</span></span>${icon.chevron}</button>
    </div>
    <input type="file" accept="application/json,.json" hidden data-file>
    <p class="note">Tus datos están solo en este teléfono: ${workouts} ${workouts === 1 ? 'entrenamiento' : 'entrenamientos'} y ${sets} ${sets === 1 ? 'serie' : 'series'}. Si borrás la app, se pierden. Guardá una copia en iCloud Drive cada tanto.</p>

    ${isInstalled() ? '' : `<h2 class="section-title">Instalar en el iPhone</h2>
    <ol class="steps">
      <li>Abrí esta página en <b>Safari</b>.</li>
      <li>Tocá <b>Compartir</b> y después <b>Agregar a pantalla de inicio</b>.</li>
      <li>Abrí Gym desde el ícono nuevo.</li>
    </ol>`}
  </div>`;

  root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => renderDay(root, ctx, b.dataset.day)));
  root.querySelector('[data-study]').addEventListener('click', () => openStudy(ctx, { onDone: () => toast('Estudio guardado') }));
  root.querySelector('[data-watch]').addEventListener('click', () => openWatchSetup(ctx, { onDone: () => renderSettings(root, ctx) }));
  root.querySelector('[data-add-day]').addEventListener('click', async () => {
    const name = await promptSheet({ title: 'Nombre del día nuevo', placeholder: 'Ej.: Full body', action: 'Agregar día' });
    if (!name) return;
    const day = { id: uid(), name, exerciseIds: [] };
    state.days.push(day);
    ctx.save();
    renderDay(root, ctx, day.id);
  });
  root.querySelector('[data-backup]').addEventListener('click', async () => {
    if (await saveBackup(state)) { toast('Copia guardada'); renderSettings(root, ctx); }
  });
  const fileInput = root.querySelector('[data-file]');
  root.querySelector('[data-restore]').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    let next;
    try {
      next = importJSON(await file.text());
    } catch (error) {
      toast(error.message, 'error');
      return;
    }
    const count = next.sessions.filter((x) => !x.imported && x.sets.length).length;
    const ok = await confirmSheet({
      title: '¿Restaurar esta copia?',
      message: `Tiene ${count} ${count === 1 ? 'entrenamiento' : 'entrenamientos'}. Reemplaza todo lo que hay ahora en el teléfono.`,
      action: 'Restaurar copia',
    });
    if (!ok) return;
    ctx.replace(next);
    toast('Copia restaurada');
  });
}

function renderDay(root, ctx, dayId) {
  const { state } = ctx;
  const index = state.days.findIndex((d) => d.id === dayId);
  const day = state.days[index];
  const exercises = day.exerciseIds.map((id) => state.exercises[id]).filter(Boolean);
  const tag = (ex) => (ex.bodyweight ? 'solo reps' : `de a ${formatWeight(ex.step)} kg`);

  root.innerHTML = `<div class="screen detail" style="--accent:${dayColor(index)}">
    <button class="back" data-back>${icon.back}Ajustes</button>
    <h1 class="title">${esc(day.name)}</h1>
    <div class="rows" style="margin-top:22px">
      <button class="row" data-rename><span class="row-main"><span class="row-name">Cambiar nombre del día</span></span>${icon.chevron}</button>
    </div>
    <h2 class="section-title">Ejercicios</h2>
    <div class="rows">
      ${exercises.map((ex) => `<button class="row" data-ex="${ex.id}">
        <span class="thumb">${figureSvg(ex.figure)}</span>
        <span class="row-main"><span class="row-name">${esc(ex.name)}</span></span>
        <span class="tag">${tag(ex)}</span>${icon.chevron}</button>`).join('')}
      <button class="row add" data-add-ex><span class="plus">${plus}</span>Agregar ejercicio</button>
    </div>
    <p class="note">Tocá un ejercicio para cambiarle el nombre, moverlo, quitarlo del día o elegir de a cuántos kilos sube la regla.</p>
    <div class="rows" style="margin-top:28px">
      <button class="row danger" data-delete-day>Borrar este día</button>
    </div>
  </div>`;
  window.scrollTo(0, 0);
  const again = () => { ctx.save(); renderDay(root, ctx, dayId); };

  root.querySelector('[data-back]').addEventListener('click', () => { renderSettings(root, ctx); window.scrollTo(0, 0); });
  root.querySelector('[data-rename]').addEventListener('click', async () => {
    const name = await promptSheet({ title: 'Nombre del día', value: day.name });
    if (name) { day.name = name; again(); }
  });
  root.querySelector('[data-add-ex]').addEventListener('click', () => renderAddExercise(root, ctx, dayId));
  root.querySelector('[data-delete-day]').addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: `¿Borrar ${day.name}?`,
      message: 'Tu historial de esos ejercicios se conserva en Progreso.',
      action: 'Borrar día',
    });
    if (!ok) return;
    state.days.splice(index, 1);
    ctx.save();
    renderSettings(root, ctx);
  });

  root.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', async () => {
    const ex = state.exercises[b.dataset.ex];
    const at = day.exerciseIds.indexOf(ex.id);
    const actions = [
      { key: 'rename', label: 'Cambiar nombre' },
      ...(at > 0 ? [{ key: 'up', label: 'Mover arriba' }] : []),
      ...(at < day.exerciseIds.length - 1 ? [{ key: 'down', label: 'Mover abajo' }] : []),
      ...(ex.bodyweight ? [] : [{ key: 'step', label: `Cambiar salto de peso (ahora ${formatWeight(ex.step)} kg)` }]),
      { key: 'bw', label: ex.bodyweight ? 'Cambiar a ejercicio con peso' : 'Cambiar a solo repeticiones' },
      { key: 'remove', label: 'Quitar de este día', tone: 'warn' },
    ];
    const choice = await actionSheet({ title: ex.name, actions });
    if (choice === 'rename') {
      const name = await promptSheet({ title: 'Nombre del ejercicio', value: ex.name });
      if (name) { ex.name = name; again(); }
    } else if (choice === 'up' || choice === 'down') {
      const to = choice === 'up' ? at - 1 : at + 1;
      [day.exerciseIds[at], day.exerciseIds[to]] = [day.exerciseIds[to], day.exerciseIds[at]];
      again();
    } else if (choice === 'step') {
      const step = await actionSheet({
        title: '¿De a cuántos kilos sube la regla?',
        actions: [1, 2.5, 5].map((v) => ({ key: String(v), label: `${formatWeight(v)} kg` })),
      });
      if (step) { ex.step = Number(step); again(); }
    } else if (choice === 'bw') {
      ex.bodyweight = !ex.bodyweight;
      again();
    } else if (choice === 'remove') {
      removeExerciseFromDay(state, dayId, ex.id);
      again();
      toast(`${ex.name} se quitó del día. Su historial sigue en Progreso.`);
    }
  }));
}

// Elegir qué agregar al día: los que se quitaron antes (con su historial), la lista con dibujos
// o uno propio sin dibujo.
function renderAddExercise(root, ctx, dayId) {
  const { state } = ctx;
  const index = state.days.findIndex((d) => d.id === dayId);
  const day = state.days[index];
  const inDay = new Set(day.exerciseIds.map((id) => state.exercises[id]?.figure).filter(Boolean));
  const removed = removedExercises(state);
  const items = CATALOG.flatMap((g) => g.items);

  root.innerHTML = `<div class="screen detail" style="--accent:${dayColor(index)}">
    <button class="back" data-back>${icon.back}${esc(day.name)}</button>
    <h1 class="title">Agregar ejercicio</h1>
    ${removed.length ? `<h2 class="section-title">Los que quitaste</h2>
    <div class="rows">
      ${removed.map((ex) => `<button class="row" data-old="${ex.id}">
        <span class="thumb">${figureSvg(ex.figure)}</span>
        <span class="row-main"><span class="row-name">${esc(ex.name)}</span>
        <span class="row-meta">Vuelve con su historial</span></span>${plus}</button>`).join('')}
    </div>` : ''}
    ${CATALOG.map((g) => `<h2 class="section-title">${esc(g.group)}</h2>
    <div class="catalog">
      ${g.items.map((x) => `<button class="pick" data-pick="${items.indexOf(x)}">
        <span class="pick-fig">${figureSvg(x.figure)}</span>
        <span class="pick-name">${esc(x.name)}</span>
        ${inDay.has(x.figure) ? '<span class="pick-tag">Ya está en el día</span>' : ''}
      </button>`).join('')}
    </div>`).join('')}
    <h2 class="section-title">Otro</h2>
    <div class="rows">
      <button class="row add" data-custom><span class="plus">${plus}</span>
        <span class="row-main"><span class="row-name">Ejercicio propio</span>
        <span class="row-meta">Por ahora sin dibujo</span></span></button>
    </div>
  </div>`;
  window.scrollTo(0, 0);

  const done = (ex) => {
    ctx.save();
    renderDay(root, ctx, dayId);
    toast(`${ex.name} agregado a ${day.name}`);
  };
  root.querySelector('[data-back]').addEventListener('click', () => renderDay(root, ctx, dayId));
  root.querySelectorAll('[data-old]').forEach((b) => b.addEventListener('click', () => {
    day.exerciseIds.push(b.dataset.old);
    done(state.exercises[b.dataset.old]);
  }));
  root.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    done(addExerciseToDay(state, dayId, items[Number(b.dataset.pick)]));
  }));
  root.querySelector('[data-custom]').addEventListener('click', async () => {
    const name = await promptSheet({ title: 'Ejercicio nuevo', placeholder: 'Ej.: Fondos en paralelas', action: 'Agregar' });
    if (name) done(addExerciseToDay(state, dayId, { name }));
  });
}
