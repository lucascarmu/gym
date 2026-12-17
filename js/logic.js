// Funciones puras: no tocan el DOM ni el almacenamiento.

const SEPARATOR = /^[—–\-_]{3,}$/;
const LINE = /^(.+?)\s*[—–-]?\s*(\d[\d*x×.,/\s]*)$/;

export function parseSetsText(text) {
  return text
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [reps, weight] = part.split(/\s*[*x×]\s*/);
      return {
        reps: Number(reps),
        weight: weight === undefined ? null : Number(weight.replace(',', '.')),
      };
    });
}

export function parseNote(text) {
  const days = [];
  let current = [];
  const flush = () => {
    if (current.length) days.push({ exercises: current });
    current = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (SEPARATOR.test(line)) { flush(); continue; }
    const m = line.match(LINE);
    if (m) current.push({ name: m[1].trim(), sets: parseSetsText(m[2]) });
  }
  flush();
  return days;
}

export function snapToStep(value, step) {
  return Math.round(Math.round(value / step) * step * 100) / 100;
}

const byDate = (a, b) => a.startedAt.localeCompare(b.startedAt);
const setsOf = (session, exerciseId) => session.sets.filter((x) => x.exerciseId === exerciseId);

export function previousSets(state, exerciseId, excludeSessionId) {
  const sessions = [...state.sessions].sort(byDate).reverse();
  for (const session of sessions) {
    if (session.id === excludeSessionId) continue;
    const sets = setsOf(session, exerciseId);
    if (sets.length) return sets;
  }
  return [];
}

export function suggestNext(prevSets, todaySets, exercise) {
  const pick = prevSets[todaySets.length] ?? todaySets.at(-1) ?? prevSets.at(-1);
  if (pick) return { weight: exercise.bodyweight ? null : pick.weight, reps: pick.reps };
  return exercise.bodyweight ? { weight: null, reps: 10 } : { weight: 20, reps: 8 };
}

export function bestSet(sets, bodyweight) {
  let best = null;
  for (const set of sets) if (!best || beats(set, best, bodyweight)) best = set;
  return best;
}

function beats(set, best, bodyweight) {
  if (!best) return false;
  if (bodyweight) return set.reps > best.reps;
  return set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps);
}

function earlierSets(state, exerciseId, session) {
  return state.sessions
    .filter((x) => x.id !== session.id && x.startedAt < session.startedAt)
    .flatMap((x) => setsOf(x, exerciseId));
}

export function isRecord(state, exerciseId, set, sessionId) {
  const session = state.sessions.find((x) => x.id === sessionId);
  const bodyweight = state.exercises[exerciseId]?.bodyweight ?? false;
  const prior = [...earlierSets(state, exerciseId, session), ...setsOf(session, exerciseId)];
  return beats(set, bestSet(prior, bodyweight), bodyweight);
}

// Fuerza estimada: cuánto podrías levantar una vez (fórmula de Epley). Sube con más peso o con más
// repeticiones, así que muestra los dos tipos de progreso en una sola línea.
export function strength(weight, reps) {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}

// Más repeticiones que nunca con un peso ya levantado antes. Si pasa con varios pesos el mismo día,
// vale el más pesado.
function repGainOf(sets, before) {
  let found = null;
  for (const set of sets) {
    const prior = before.filter((x) => x.weight === set.weight);
    if (!prior.length) continue;
    const gain = set.reps - Math.max(...prior.map((x) => x.reps));
    if (gain > 0 && (!found || set.weight > found.weight)) found = { weight: set.weight, gain };
  }
  return found;
}

export function progressSeries(state, exerciseId) {
  const bodyweight = state.exercises[exerciseId]?.bodyweight ?? false;
  const before = [];
  return [...state.sessions]
    .sort(byDate)
    .map((session) => ({ session, sets: setsOf(session, exerciseId) }))
    .filter((x) => x.sets.length)
    .map(({ session, sets }) => {
      const best = bestSet(sets, bodyweight);
      const point = {
        date: session.startedAt,
        value: bodyweight ? best.reps : best.weight,
        reps: best.reps,
        weight: best.weight,
        strength: bodyweight ? null : Math.max(...sets.map((x) => strength(x.weight, x.reps))),
        repGain: bodyweight ? null : repGainOf(sets, before),
        sessionId: session.id,
        sets,
      };
      before.push(...sets);
      return point;
    });
}

export function formatWeight(n) {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

export function formatSets(sets) {
  return sets
    .map((x) => (x.weight === null || x.weight === undefined ? `${x.reps}` : `${x.reps}×${formatWeight(x.weight)}`))
    .join(' / ');
}

const DAY = 86400000;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function relativeDay(iso, now = new Date()) {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return w === 1 ? 'hace 1 semana' : `hace ${w} semanas`;
  }
  const m = Math.floor(days / 30);
  return m === 1 ? 'hace 1 mes' : `hace ${m} meses`;
}

export function sessionStats(state, session) {
  const volume = session.sets.reduce((sum, x) => sum + x.reps * (x.weight ?? 0), 0);
  const exerciseIds = [...new Set(session.sets.map((x) => x.exerciseId))];
  const records = exerciseIds.filter((id) => {
    const bodyweight = state.exercises[id]?.bodyweight ?? false;
    const best = bestSet(setsOf(session, id), bodyweight);
    return beats(best, bestSet(earlierSets(state, id, session), bodyweight), bodyweight);
  }).length;
  return { sets: session.sets.length, volume, records };
}
