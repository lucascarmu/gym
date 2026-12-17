// Modo entrenamiento: un ejercicio por pantalla, deslizando hacia arriba se pasa al siguiente.
import { previousSets, suggestNext, formatWeight, snapToStep, sessionStats } from '../logic.js';
import { addSet, removeSet, finishSession, openSessionFor } from '../store.js';
import { createPicker } from '../picker.js';
import { figureSvg } from '../figures.js';
import { toast, haptic, confirmSheet, dayColor, esc, icon } from '../ui.js';

const REPS = Array.from({ length: 40 }, (_, i) => i + 1);

function chip(set) {
  return set.weight === null || set.weight === undefined ? `${set.reps}` : `${set.reps}×${formatWeight(set.weight)}`;
}

function weightValues(state, exercise) {
  const heaviest = state.sessions
    .flatMap((x) => x.sets)
    .filter((x) => x.exerciseId === exercise.id && x.weight !== null)
    .reduce((max, x) => Math.max(max, x.weight), 0);
  const top = Math.max(100, Math.ceil((heaviest * 1.5) / 10) * 10);
  const count = Math.floor(top / exercise.step) + 1;
  return Array.from({ length: count }, (_, i) => Math.round(i * exercise.step * 100) / 100);
}

export function openWorkout(dayId, ctx) {
  const { state } = ctx;
  const dayIndex = state.days.findIndex((d) => d.id === dayId);
  const day = state.days[dayIndex];
  const exercises = day.exerciseIds.map((id) => state.exercises[id]).filter(Boolean);

  const overlay = document.getElementById('overlay');
  overlay.style.setProperty('--accent', dayColor(dayIndex));
  overlay.innerHTML = `<div class="wk-top">
      <button class="close" aria-label="Salir del entrenamiento">${icon.close}</button>
      <div class="segments">${exercises.map(() => '<i class="seg"></i>').join('')}</div>
    </div>
    <div class="feed"></div>`;
  const feed = overlay.querySelector('.feed');
  const segs = [...overlay.querySelectorAll('.seg')];

  const session = () => openSessionFor(state, dayId);
  const todaySets = (exerciseId) => session()?.sets.filter((x) => x.exerciseId === exerciseId) ?? [];
  const lastTime = (exerciseId) => previousSets(state, exerciseId, session()?.id);

  function currentIndex() {
    return Math.round(feed.scrollTop / Math.max(1, feed.clientHeight));
  }
  function updateSegments() {
    const at = currentIndex();
    exercises.forEach((ex, i) => {
      segs[i].classList.toggle('done', todaySets(ex.id).length > 0);
      segs[i].classList.toggle('current', i === at);
    });
  }

  function buildSlide(ex, i) {
    const el = document.createElement('section');
    el.className = `slide${ex.bodyweight ? ' bw' : ''}`;
    const isLast = i === exercises.length - 1;
    el.innerHTML = `
      <p class="ex-count">${i + 1} de ${exercises.length}</p>
      <h2 class="ex-name">${esc(ex.name)}</h2>
      <div class="hist">
        <div class="hist-row"><span class="hist-label">La vez pasada</span><span class="chips" data-prev></span></div>
        <div class="hist-row today"><span class="hist-label">Hoy</span><span class="chips" data-today></span></div>
      </div>
      ${ex.figure ? `<div class="figure">${figureSvg(ex.figure, `Cómo se hace ${esc(ex.name)}`)}</div>` : ''}
      <div class="dials">
        ${ex.bodyweight ? '' : '<div class="weight"><div class="readout"><span class="big" data-w></span><span class="unit">kg</span></div><div data-wp></div></div>'}
        <div class="reps">${ex.bodyweight ? '<div class="readout"><span class="big" data-r></span><span class="unit">reps</span></div>' : ''}<div data-rp></div><p class="caption">repeticiones</p></div>
      </div>
      <button class="save" data-save></button>
      <p class="hint">${icon.up}${isLast ? 'Deslizá hacia arriba para terminar' : 'Deslizá hacia arriba para el siguiente'}</p>`;

    let weight = null;
    let reps = 8;
    const wOut = el.querySelector('[data-w]');
    const rOut = el.querySelector('[data-r]');

    const wPicker = ex.bodyweight ? null : createPicker({
      values: weightValues(state, ex), step: ex.step, variant: 'ruler', label: 'Peso en kilos',
      format: formatWeight,
      onChange: (v) => { weight = v; wOut.textContent = formatWeight(v); },
    });
    const rPicker = createPicker({
      values: REPS, variant: 'numbers', label: 'Repeticiones',
      onChange: (v) => { reps = v; if (rOut) rOut.textContent = v; },
    });
    if (wPicker) el.querySelector('[data-wp]').append(wPicker.el);
    el.querySelector('[data-rp]').append(rPicker.el);

    function renderChips(popLast = false) {
      const prev = lastTime(ex.id);
      el.querySelector('[data-prev]').innerHTML = prev.length
        ? prev.map((x) => `<span class="chip">${chip(x)}</span>`).join('')
        : '<span class="first">Primera vez</span>';
      const today = todaySets(ex.id);
      el.querySelector('[data-today]').innerHTML = today
        .map((x, k) => `<button class="chip${popLast && k === today.length - 1 ? ' pop' : ''}" data-k="${k}" aria-label="Serie ${k + 1}: ${chip(x)}. Tocá para borrarla">${chip(x)}</button>`)
        .join('');
      el.querySelector('[data-save]').textContent = `Guardar serie ${today.length + 1}`;
    }

    function suggest(smooth = false) {
      const next = suggestNext(lastTime(ex.id), todaySets(ex.id), ex);
      reps = Math.min(40, Math.max(1, next.reps));
      if (rOut) rOut.textContent = reps;
      rPicker.setValue(reps, smooth);
      if (wPicker) {
        weight = snapToStep(next.weight ?? 0, ex.step);
        wOut.textContent = formatWeight(weight);
        wPicker.setValue(weight, smooth);
      }
    }

    el.querySelector('[data-save]').addEventListener('click', () => {
      const saved = { exerciseId: ex.id, reps, weight: ex.bodyweight ? null : weight };
      const { record } = addSet(state, dayId, saved);
      ctx.save();
      haptic();
      renderChips(true);
      suggest(true);
      updateSegments();
      end.refresh();
      if (record) toast(`🏆 Nuevo récord en ${ex.name}: ${chip(saved)}`, 'record');
    });

    el.querySelector('[data-today]').addEventListener('click', async (e) => {
      const button = e.target.closest('[data-k]');
      if (!button) return;
      const set = todaySets(ex.id)[Number(button.dataset.k)];
      const ok = await confirmSheet({ title: `¿Borrar la serie ${chip(set)}?`, action: 'Borrar serie' });
      if (!ok) return;
      const s = session();
      removeSet(state, s.id, s.sets.indexOf(set));
      ctx.save();
      renderChips();
      suggest(true);
      updateSegments();
      end.refresh();
    });

    renderChips();
    return { el, sync: () => suggest(false) };
  }

  function buildEnd() {
    const el = document.createElement('section');
    el.className = 'slide end';
    function refresh() {
      const s = session();
      if (!s || !s.sets.length) {
        el.innerHTML = `<h2 class="ex-name">Todavía no guardaste series</h2>
          <p class="note">Deslizá hacia abajo para volver a los ejercicios.</p>
          <div class="stats"></div>
          <button class="save quiet" data-exit>Salir</button>`;
        return;
      }
      const stats = sessionStats(state, s);
      el.innerHTML = `<h2 class="ex-name">Listo por hoy</h2>
        <div class="stats">
          <div><b>${stats.sets}</b><span>${stats.sets === 1 ? 'serie' : 'series'}</span></div>
          ${stats.volume > 0
            ? `<div><b>${Math.round(stats.volume).toLocaleString('es-AR')}</b><span>kg levantados</span></div>`
            : `<div><b>${s.sets.reduce((n, x) => n + x.reps, 0)}</b><span>reps en total</span></div>`}
          <div class="${stats.records ? 'gold' : ''}"><b>${stats.records}</b><span>${stats.records === 1 ? 'récord' : 'récords'}</span></div>
        </div>
        <button class="save" data-finish>Terminar entrenamiento</button>`;
    }
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-exit]')) close();
      if (e.target.closest('[data-finish]')) {
        finishSession(state, session().id);
        ctx.save();
        toast('Entrenamiento guardado');
        close();
      }
    });
    refresh();
    return { el, refresh };
  }

  function close() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('locked');
    ctx.render();
    setTimeout(() => { if (!overlay.classList.contains('open')) overlay.innerHTML = ''; }, 400);
  }

  const slides = exercises.map(buildSlide);
  const end = buildEnd();
  slides.forEach((s) => feed.append(s.el));
  feed.append(end.el);

  overlay.querySelector('.close').addEventListener('click', close);
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');

  slides.forEach((s) => s.sync());
  const start = exercises.findIndex((ex) => todaySets(ex.id).length < Math.max(1, lastTime(ex.id).length));
  feed.scrollTop = (start < 0 ? exercises.length : start) * feed.clientHeight;
  updateSegments();
  feed.addEventListener('scroll', () => requestAnimationFrame(updateSegments), { passive: true });
}
