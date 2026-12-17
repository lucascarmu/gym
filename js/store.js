// Guardado en el teléfono (localStorage) y operaciones sobre las sesiones.
import { buildSeed, uid } from './seed.js';
import { isRecord } from './logic.js';
import { figureKeyFor } from './figures.js';

const KEY = 'gym.v1';
const OPEN_HOURS = 12;

const defaultStorage = () => globalThis.localStorage;

function validate(state) {
  const ok = state && typeof state === 'object' && typeof state.version === 'number'
    && Array.isArray(state.days) && state.exercises && typeof state.exercises === 'object'
    && Array.isArray(state.sessions);
  if (!ok) throw new Error('Este archivo no es una copia de seguridad de la app.');
  return migrate(state);
}

// Ejercicios guardados sin dibujo (de antes de que existieran o de antes de que se diseñara el
// suyo): reciben el que corresponde a su nombre, si ya hay uno.
function migrate(state) {
  for (const exercise of Object.values(state.exercises)) {
    if (!exercise.figure) exercise.figure = figureKeyFor(exercise.name);
  }
  return state;
}

export function load(storage = defaultStorage()) {
  const raw = storage.getItem(KEY);
  if (raw) {
    try {
      return validate(JSON.parse(raw));
    } catch {
      storage.setItem(`${KEY}.corrupt`, raw); // nunca se pisa sin dejar copia
    }
  }
  const state = buildSeed(new Date());
  save(state, storage);
  return state;
}

export function save(state, storage = defaultStorage()) {
  storage.setItem(KEY, JSON.stringify(state));
}

export function exportJSON(state) {
  return JSON.stringify(state);
}

export function importJSON(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Este archivo no es una copia de seguridad de la app.');
  }
  return validate(parsed);
}

export function openSessionFor(state, dayId, now = new Date()) {
  const limit = OPEN_HOURS * 3600000;
  return state.sessions.find((x) => x.dayId === dayId && !x.finishedAt
    && now - new Date(x.startedAt) < limit) ?? null;
}

export function addSet(state, dayId, set, now = new Date()) {
  let session = openSessionFor(state, dayId, now);
  if (!session) {
    session = { id: uid(), dayId, startedAt: now.toISOString(), finishedAt: null, sets: [] };
    state.sessions.push(session);
  }
  const record = isRecord(state, set.exerciseId, set, session.id);
  session.sets.push({ exerciseId: set.exerciseId, reps: set.reps, weight: set.weight, at: now.toISOString() });
  return { session, record };
}

export function removeSet(state, sessionId, index) {
  const session = state.sessions.find((x) => x.id === sessionId);
  if (session) session.sets.splice(index, 1);
}

export function finishSession(state, sessionId, now = new Date()) {
  const i = state.sessions.findIndex((x) => x.id === sessionId);
  if (i < 0) return;
  if (state.sessions[i].sets.length === 0) state.sessions.splice(i, 1);
  else state.sessions[i].finishedAt = now.toISOString();
}

export function removeExerciseFromSession(state, sessionId, exerciseId) {
  const i = state.sessions.findIndex((x) => x.id === sessionId);
  if (i < 0) return;
  const session = state.sessions[i];
  session.sets = session.sets.filter((x) => x.exerciseId !== exerciseId);
  if (!session.sets.length) state.sessions.splice(i, 1);
}
