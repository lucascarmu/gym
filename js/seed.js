import { parseNote } from './logic.js';
import { figureKeyFor } from './figures.js';

// Tu nota original, tal como la tenías en el bloc. Se usa para cargar la rutina la primera vez.
export const NOTE_TEXT = `Gym Routine

———————————————————————

Press plano — 6*100/6*90/6*90
Polea aperturas — 10*25/8*25/10*20
Press inclinado smith — 6*50/4*50/8*40/
Hombro polea — 10*20/8*20/10*15
Tricep uni — 13*20/10*20/8*20
Tricep polea — 8*65/8*60/7*60

Press militar uni — 6*45/ 8*40/5*40
Plano salida — 5*90/5*80/4*80

———————————————————————

———————————————————————
Sillon cuadriceps — 11*115/10*115/10*115
Sillon isquios — 8*120/9*110/11*100
Prensa — 7*300/8*240/6*240
Squat guiado — 7*120/5*120/9*100

Deadlift 4*140/6*120/5*120

Elevacion de cadera 12/9/
———————————————————————

Dorsalera 10*90/8*90/8*85
Remo uni 11*40/12*35
Hombro posterior manc 13*20/12*20
Bicep scott 8*15/7*15/8*12
Curp Bicep 5*15/5*12/5*10
`;


const DAY_NAMES = ['Pecho, hombro y tríceps', 'Piernas', 'Espalda y bíceps'];

// Nombres de la nota con tildes y errores de tipeo corregidos.
const NICE_NAMES = {
  'Press inclinado smith': 'Press inclinado Smith',
  'Tricep uni': 'Tríceps uni',
  'Tricep polea': 'Tríceps polea',
  'Sillon cuadriceps': 'Sillón cuádriceps',
  'Sillon isquios': 'Sillón isquios',
  'Elevacion de cadera': 'Elevación de cadera',
  'Bicep scott': 'Bíceps Scott',
  'Curp Bicep': 'Curl bíceps',
};

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function buildSeed(now = new Date(), noteText = NOTE_TEXT) {
  const state = { version: 1, days: [], exercises: {}, sessions: [] };
  const when = now.toISOString();
  parseNote(noteText).forEach((block, i) => {
    const day = { id: uid(), name: DAY_NAMES[i] ?? `Día ${i + 1}`, exerciseIds: [] };
    const session = { id: uid(), dayId: day.id, startedAt: when, finishedAt: when, imported: true, sets: [] };
    for (const { name, sets } of block.exercises) {
      const weights = sets.map((x) => x.weight).filter((w) => w !== null);
      const niceName = NICE_NAMES[name] ?? name;
      const exercise = {
        id: uid(),
        name: niceName,
        figure: figureKeyFor(niceName),
        step: weights.every((w) => w % 2.5 === 0) ? 2.5 : 1,
        bodyweight: weights.length === 0,
      };
      state.exercises[exercise.id] = exercise;
      day.exerciseIds.push(exercise.id);
      for (const set of sets) session.sets.push({ exerciseId: exercise.id, reps: set.reps, weight: set.weight, at: when });
    }
    state.days.push(day);
    state.sessions.push(session);
  });
  return state;
}
