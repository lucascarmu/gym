// Guardado en el teléfono (localStorage) y operaciones sobre las sesiones.
import { buildSeed, uid } from './seed.js';
import { isRecord } from './logic.js';
import { figureKeyFor, normalize } from './figures.js';
import { localDate, countGrams } from './nutrition.js';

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

const emptyNutrition = () => ({
  profile: null, adjustment: 0, adjustedAt: null, dismissedAt: null, weighLaterOn: null,
  foods: {}, entries: [], weights: [], unitGrams: {}, meals: {},
  watch: null, adjustmentBeforeWatch: null,
});

// Ejercicios guardados sin dibujo (de antes de que existieran o de antes de que se diseñara el
// suyo): reciben el que corresponde a su nombre, si ya hay uno. Copias de antes de la comida:
// reciben la parte de comida vacía.
function migrate(state) {
  for (const exercise of Object.values(state.exercises)) {
    if (!exercise.figure) exercise.figure = figureKeyFor(exercise.name);
  }
  state.nutrition = { ...emptyNutrition(), ...state.nutrition };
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
  const state = migrate(buildSeed(new Date()));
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

// Ejercicios que no están en ningún día (se quitaron): se pueden volver a agregar con su historial.
export function removedExercises(state) {
  const inUse = new Set(state.days.flatMap((d) => d.exerciseIds));
  return Object.values(state.exercises).filter((x) => !inUse.has(x.id));
}

// Agrega un ejercicio al final del día. Si uno quitado antes tiene el mismo nombre (o el mismo
// dibujo, cuando viene de la lista), vuelve ese con su historial en lugar de crear otro.
export function addExerciseToDay(state, dayId, { name, figure = null, bodyweight = false }) {
  const day = state.days.find((d) => d.id === dayId);
  if (!day) return null;
  const removed = removedExercises(state);
  const same = removed.find((x) => normalize(x.name) === normalize(name))
    ?? (figure ? removed.find((x) => x.figure === figure) : undefined);
  const exercise = same ?? {
    id: uid(), name, step: 2.5, bodyweight, figure: figure ?? figureKeyFor(name),
  };
  state.exercises[exercise.id] = exercise;
  day.exerciseIds.push(exercise.id);
  return exercise;
}

export function removeExerciseFromDay(state, dayId, exerciseId) {
  const day = state.days.find((d) => d.id === dayId);
  if (day) day.exerciseIds = day.exerciseIds.filter((id) => id !== exerciseId);
}

// ---------- Comida ----------
const VALUES = ['kcal', 'protein', 'carbs', 'fat'];
const per100Of = (food) => Object.fromEntries(VALUES.map((k) => [k, food[k]]));

export function addWeight(state, kg, now = new Date()) {
  const date = localDate(now);
  const weights = state.nutrition.weights.filter((x) => x.date !== date);
  weights.push({ date, kg });
  weights.sort((a, b) => a.date.localeCompare(b.date));
  state.nutrition.weights = weights;
}

export function setProfile(state, { weightKg, ...profile }, now = new Date()) {
  state.nutrition.profile = { ...profile, at: now.toISOString() };
  addWeight(state, weightKg, now);
}

// Cada registro guarda nombre y valores por 100 g del momento: lo comido no cambia si después se
// corrige o se borra el alimento. Si se contó, guarda también la unidad y la cantidad (`unit`).
const unitOf = (unit) => ({ one: unit.one, many: unit.many, grams: unit.grams, count: unit.count });

export function addEntry(state, { food, grams, date, unit = null, meal = null }, now = new Date()) {
  const entry = { id: uid(), date, at: now.toISOString(), foodId: food.id, name: food.name, grams, per100: per100Of(food) };
  if (unit) entry.unit = unitOf(unit);
  if (meal) entry.meal = { id: meal.id, name: meal.name, group: meal.group };
  state.nutrition.entries.push(entry);
  return entry;
}

export function updateEntry(state, id, grams, unit = null) {
  const entry = state.nutrition.entries.find((x) => x.id === id);
  if (!entry) return;
  entry.grams = grams;
  if (unit) entry.unit = unitOf(unit);
  else delete entry.unit;
}

export function removeEntry(state, id) {
  state.nutrition.entries = state.nutrition.entries.filter((x) => x.id !== id);
}

// Alimentos propios (productos de marca, por ejemplo), guardados por 100 g y con su porción en gramos.
export function saveFood(state, { id, name, portion = null, ...values }) {
  const key = id ?? `p${uid()}`;
  state.nutrition.foods[key] = { name, ...per100Of(values), portion };
  return key;
}

export function removeFood(state, id) {
  delete state.nutrition.foods[id];
}

// Comidas guardadas («Desayuno»): cada alimento con su cantidad y los valores que tenía al guardarla.
// `items` llegan como en la pantalla: { food, grams, unit } (unit con count, o null si se pesó).
export function saveMeal(state, { id, name, items }) {
  const key = id ?? `m${uid()}`;
  state.nutrition.meals[key] = {
    name,
    items: items.map(({ food, grams, unit }) => ({ foodId: food.id, name: food.name, per100: per100Of(food), grams, unit: unit ? unitOf(unit) : null })),
  };
  return key;
}

export function removeMeal(state, id) {
  delete state.nutrition.meals[id];
}

// Carga una comida en el día: un registro por alimento, todos con la marca de la comida y un grupo
// propio (dos desayunos el mismo día quedan separados).
export function logMeal(state, { meal, items, date }, now = new Date()) {
  const group = uid();
  return items.map(({ food, grams, unit }) => addEntry(state, { food, grams, date, unit, meal: { id: meal.id, name: meal.name, group } }, now));
}

export function removeGroup(state, group) {
  state.nutrition.entries = state.nutrition.entries.filter((x) => x.meal?.group !== group);
}

// Con qué abre la pantalla de pesar: como la última vez (contado o en gramos). Sin historial, un
// alimento que se cuenta abre en 1 unidad; si no, en gramos (null: la pantalla elige).
// `count` null quiere decir gramos.
export function startFor(state, food, unit) {
  const last = state.nutrition.entries.filter((x) => x.foodId === food.id).at(-1);
  if (last?.unit && unit) return { count: last.unit.count, grams: countGrams(last.unit.count, unit) };
  if (last) return { count: null, grams: last.grams };
  if (unit) return { count: 1, grams: unit.grams };
  return { count: null, grams: food.portion ?? null };
}

// Peso de una unidad medido por la persona («mi huevo pesa 60 g»); null vuelve a la medida de la lista.
export function setUnitGrams(state, foodId, grams) {
  if (grams) state.nutrition.unitGrams[foodId] = grams;
  else delete state.nutrition.unitGrams[foodId];
}

export function applyAdjustment(state, change, now = new Date()) {
  state.nutrition.adjustment += change;
  state.nutrition.adjustedAt = now.toISOString();
}

// Gasto del Apple Watch. El ajuste semanal corregía la estimación: al pasar al Watch vuelve a 0 (se
// guarda el de antes) y la cuenta del peso arranca de nuevo. Al actualizar, el ajuste se mantiene.
export function useWatch(state, { kcal, days }, now = new Date()) {
  const n = state.nutrition;
  if (!n.watch) {
    n.adjustmentBeforeWatch = n.adjustment;
    n.adjustment = 0;
    n.adjustedAt = now.toISOString();
  }
  n.watch = { kcal, days, at: now.toISOString() };
}

export function stopWatch(state, now = new Date()) {
  const n = state.nutrition;
  n.adjustment = n.adjustmentBeforeWatch ?? 0;
  n.adjustmentBeforeWatch = null;
  n.watch = null;
  n.adjustedAt = now.toISOString();
}

export function dismissSuggestion(state, now = new Date()) {
  state.nutrition.dismissedAt = now.toISOString();
}

export function weighLater(state, now = new Date()) {
  state.nutrition.weighLaterOn = localDate(now);
}
