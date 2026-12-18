// Estudio: nueve preguntas, una por pantalla, y el resultado con calorías y macros del día.
import { targets, restingEnergy, activityFactor, latestWeight, GOAL_CHANGE } from '../nutrition.js';
import { setProfile } from '../store.js';
import { createPicker } from '../picker.js';
import { formatWeight } from '../logic.js';
import { esc, icon, haptic } from '../ui.js';
import { openPanel } from './panel.js';

const range = (from, to, step = 1) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 10) / 10);
const fmt = (n) => Math.round(n).toLocaleString('es-AR');

const PACES = {
  gain: {
    slow: ['Tranquilo', 'Subís de a poco y casi sin grasa: 0,1 a 0,3 % por semana.'],
    normal: ['Normal', 'El equilibrio para ganar músculo: 0,2 a 0,5 % por semana.'],
    fast: ['Rápido', 'Más rápido, con algo más de grasa: 0,4 a 0,8 % por semana.'],
  },
  cut: {
    slow: ['Tranquilo', 'Comés casi como siempre y bajás de a poco: 0,2 a 0,5 % por semana.'],
    normal: ['Normal', 'Se nota en pocas semanas y cuidás el músculo: 0,4 a 0,8 % por semana.'],
    fast: ['Rápido', 'Más exigente, para un tramo corto: 0,6 a 1 % por semana.'],
  },
};
const GOALS = {
  gain: ['Ganar masa muscular', 'Comés un poco más de lo que gastás.'],
  cut: ['Definir', 'Bajás grasa comiendo un poco menos de lo que gastás.'],
  keep: ['Mantenerme', 'Comés lo que gastás.'],
};
const ACTIVITIES = {
  sit: ['Sentado casi todo el día', 'Oficina, estudio, manejar.'],
  stand: ['De pie o caminando bastante', 'Atender un local, dar clases, caminar mucho.'],
  active: ['Trabajo físico', 'Construcción, reparto, cargar peso.'],
};

// Pasos del estudio. "skip" saltea el ritmo si el objetivo es mantenerse.
function steps(state) {
  return [
    { key: 'sex', title: '¿Hombre o mujer?', hint: 'Cambia la cuenta de lo que gasta tu cuerpo en reposo.',
      options: { male: ['Hombre', ''], female: ['Mujer', ''] } },
    { key: 'age', title: '¿Cuántos años tenés?', picker: { values: range(15, 80), variant: 'numbers', unit: 'años' } },
    { key: 'heightCm', title: '¿Cuánto medís?', picker: { values: range(140, 210), variant: 'ruler', unit: 'cm' } },
    { key: 'weightKg', title: '¿Cuánto pesás?', hint: 'Mejor a la mañana, en ayunas. Después te vas a pesar una vez por semana.',
      picker: { values: range(40, 160, 0.1), step: 0.1, variant: 'ruler', unit: 'kg', format: formatWeight } },
    { key: 'bodyFat', title: '¿Sabés tu porcentaje de grasa?', hint: 'Si te lo midieron (balanza de bioimpedancia, plicometría), la cuenta es más precisa. Si no, tocá «No sé».',
      picker: { values: range(5, 40), variant: 'numbers', unit: '%' }, unknown: 'No sé' },
    { key: 'activity', title: '¿Cómo es tu día fuera del gimnasio?', options: ACTIVITIES },
    { key: 'trainingDays', title: '¿Cuántos días por semana entrenás?', hint: `Tu rutina tiene ${state.days.length} ${state.days.length === 1 ? 'día' : 'días'}.`,
      picker: { values: range(0, 7), variant: 'numbers', unit: 'días' } },
    { key: 'goal', title: '¿Qué querés lograr?', options: GOALS },
    { key: 'pace', title: '¿A qué ritmo?', hint: 'Cuánto cambia tu peso por semana, en % de lo que pesás. Lo vas a ver en la balanza.', options: (a) => PACES[a.goal], skip: (a) => a.goal === 'keep' },
  ];
}

function defaults(state) {
  const n = state.nutrition;
  const prev = n.profile ?? {};
  const sex = prev.sex ?? 'male';
  return {
    sex,
    age: prev.age ?? 30,
    heightCm: prev.heightCm ?? (sex === 'female' ? 162 : 175),
    weightKg: latestWeight(n) ?? (sex === 'female' ? 60 : 75),
    bodyFat: prev.bodyFat ?? null,
    activity: prev.activity ?? 'sit',
    trainingDays: prev.trainingDays ?? Math.min(7, state.days.length),
    goal: prev.goal ?? 'gain',
    pace: prev.pace ?? 'normal',
  };
}

export function openStudy(ctx, { onDone } = {}) {
  const { state } = ctx;
  const answers = defaults(state);
  // Se marca la opción elegida antes (si ya hubo estudio) o la que se toca ahora, nunca una supuesta.
  const chosen = new Set(state.nutrition.profile ? Object.keys(answers) : []);
  const all = steps(state);
  let at = 0;
  const panel = openPanel({ accent: 'var(--green)', onClose: () => ctx.render() });

  const visible = () => all.filter((s) => !s.skip?.(answers));

  function show() {
    const list = visible();
    const step = list[at];
    const options = typeof step.options === 'function' ? step.options(answers) : step.options;
    panel.root.innerHTML = `<div class="pn-top">
        <button class="close" aria-label="Salir del estudio">${icon.close}</button>
        <div class="segments">${list.map((_, i) => `<i class="seg${i < at ? ' done' : ''}${i === at ? ' current' : ''}"></i>`).join('')}</div>
      </div>
      <div class="pn-body st">
        ${at > 0 ? `<button class="back" data-prev>${icon.back}Anterior</button>` : '<span class="st-gap"></span>'}
        <p class="ex-count">Pregunta ${at + 1} de ${list.length}</p>
        <h2 class="ex-name">${esc(step.title)}</h2>
        ${step.hint ? `<p class="st-hint">${esc(step.hint)}</p>` : ''}
        <div class="st-answer${options ? ' st-low' : ''}">
          ${options ? `<div class="st-opts">${Object.entries(options).map(([k, [label, desc]]) => `
            <button class="st-opt" data-opt="${k}" aria-pressed="${chosen.has(step.key) && answers[step.key] === k}">
              <b>${esc(label)}</b>${desc ? `<span>${esc(desc)}</span>` : ''}</button>`).join('')}</div>` : ''}
          ${step.picker ? `<div class="readout"><span class="big" data-out></span><span class="unit">${step.picker.unit}</span></div><div data-picker></div>` : ''}
        </div>
        ${step.picker ? '<button class="save" data-next>Siguiente</button>' : ''}
        ${step.unknown ? `<button class="save quiet st-unknown" data-unknown>${step.unknown}</button>` : ''}
      </div>`;

    panel.root.querySelector('.close').addEventListener('click', panel.close);
    panel.root.querySelector('[data-prev]')?.addEventListener('click', () => { at -= 1; show(); });

    panel.root.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      answers[step.key] = b.dataset.opt;
      chosen.add(step.key);
      panel.root.querySelectorAll('[data-opt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      haptic();
      setTimeout(next, 160);
    }));

    if (step.picker) {
      const p = step.picker;
      const format = p.format ?? String;
      const out = panel.root.querySelector('[data-out]');
      let value = answers[step.key] ?? (step.key === 'bodyFat' ? (answers.sex === 'female' ? 28 : 18) : p.values[0]);
      if (!p.values.includes(value)) value = p.values.reduce((b, x) => (Math.abs(x - value) < Math.abs(b - value) ? x : b));
      out.textContent = format(value);
      const picker = createPicker({
        values: p.values, variant: p.variant, step: p.step ?? 1, format, label: step.title,
        onChange: (v) => { value = v; out.textContent = format(v); },
      });
      panel.root.querySelector('[data-picker]').append(picker.el);
      picker.setValue(value);
      panel.root.querySelector('[data-next]').addEventListener('click', () => { answers[step.key] = value; next(); });
      panel.root.querySelector('[data-unknown]')?.addEventListener('click', () => { answers[step.key] = null; next(); });
    }
  }

  function next() {
    if (at < visible().length - 1) { at += 1; show(); } else result();
  }

  function result() {
    const profile = { ...answers, pace: answers.goal === 'keep' ? 'normal' : answers.pace };
    const watch = state.nutrition.watch;
    const t = targets(profile, answers.weightKg, state.nutrition.adjustment, watch?.kcal ?? null);
    const rest = restingEnergy(profile, answers.weightKg);
    const factor = activityFactor(profile.activity, profile.trainingDays);
    const spend = rest * factor;
    const change = profile.goal === 'keep' ? 'Para mantenerte, comés lo mismo que gastás.'
      : `Para ${profile.goal === 'gain' ? 'ganar masa' : 'definir'} a ritmo ${PACES[profile.goal][profile.pace][0].toLowerCase()}, comés un ${Math.round(Math.abs(GOAL_CHANGE[profile.goal][profile.pace]) * 100)} % ${profile.goal === 'gain' ? 'más' : 'menos'}.`;
    const adj = state.nutrition.adjustment;

    panel.root.innerHTML = `<div class="pn-top">
        <button class="close" aria-label="Salir del estudio">${icon.close}</button>
        <div class="segments">${visible().map(() => '<i class="seg done"></i>').join('')}</div>
      </div>
      <div class="pn-body st st-result">
        <button class="back" data-prev>${icon.back}Anterior</button>
        <p class="ex-count">Tu plan para cada día</p>
        <div class="readout st-kcal"><span class="big">${fmt(t.kcal)}</span><span class="unit">kcal</span></div>
        <div class="st-macros">
          <div style="--accent:var(--red)"><b>${t.protein} g</b><span>Proteína</span></div>
          <div style="--accent:var(--yellow)"><b>${t.carbs} g</b><span>Carbohidratos</span></div>
          <div style="--accent:var(--blue)"><b>${t.fat} g</b><span>Grasas</span></div>
        </div>
        <div class="st-why">
          <p>${watch ? `Según tu Apple Watch gastás unas <b>${fmt(watch.kcal)} kcal</b> por día.` : `Tu cuerpo gasta unas <b>${fmt(spend)} kcal</b> por día: ${fmt(rest)} en reposo${profile.bodyFat ? ' (calculado con tu grasa corporal)' : ''}, más lo que te movés y entrenás.`}</p>
          <p>${change}${adj ? ` Incluye tu ajuste semanal de ${adj > 0 ? '+' : '−'}${fmt(Math.abs(adj))} kcal.` : ''}</p>
          <p>Proteína: ${profile.goal === 'cut' ? '2' : '1,8'} g por kilo, para ${profile.goal === 'cut' ? 'cuidar el músculo mientras definís' : 'construir músculo'}. Grasas: 0,9 g por kilo. El resto, carbohidratos, que son tu energía para entrenar.</p>
          <p>Es un punto de partida. Pesate una vez por semana: si tu peso no va al ritmo esperado, la app te propone ajustar.</p>
        </div>
        <button class="save" data-start>Empezar</button>
      </div>`;
    panel.root.querySelector('.close').addEventListener('click', panel.close);
    panel.root.querySelector('[data-prev]').addEventListener('click', () => { at = visible().length - 1; show(); });
    panel.root.querySelector('[data-start]').addEventListener('click', () => {
      setProfile(state, { ...profile }, new Date());
      ctx.save();
      haptic();
      panel.close();
      onDone?.();
    });
  }

  show();
}
