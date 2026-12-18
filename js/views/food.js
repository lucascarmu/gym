// Pestaña Comida: los discos del día se llenan con lo que se come.
import { localDate, goalFor, dayTotals, macrosFor, latestWeight, weighInDue, suggestion } from '../nutrition.js';
import { addWeight, applyAdjustment, dismissSuggestion, weighLater, removeGroup } from '../store.js';
import { createPicker } from '../picker.js';
import { formatWeight } from '../logic.js';
import { esc, icon, haptic, toast, confirmSheet } from '../ui.js';
import { openStudy } from './study.js';
import { openAddFood, openEntry } from './food-add.js';
import { amountText, dayRows } from '../foods.js';
import { watchCard, bindWatchCard } from './watch.js';

const fmt = (n) => Math.round(n).toLocaleString('es-AR');
const pct = (n) => String(Math.round(Math.abs(n) * 10) / 10).replace('.', ',');
const plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const next = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
let shown = null; // día que se está viendo ('AAAA-MM-DD'); null = hoy
const opened = new Set(); // comidas cargadas que se están viendo abiertas (por grupo)

function shiftDate(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + days));
}

function dateLabel(date, today) {
  if (date === today) return 'Hoy';
  if (date === shiftDate(today, -1)) return 'Ayer';
  const [y, m, d] = date.split('-').map(Number);
  const text = new Date(y, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Disco: un anillo que se llena. Pasada la meta queda lleno, sin rojo.
function ring(value, goal, { size, width, cls = '' }) {
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  const part = goal > 0 ? Math.min(1, value / goal) : 0;
  return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${width}"/>
    ${part > 0 ? `<circle class="ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${width}"
      stroke-dasharray="${c * part} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}
  </svg>`;
}

function macroDisc(label, eaten, goal, color) {
  const left = Math.round(goal - eaten);
  const meta = eaten < 0.5 ? '&nbsp;' : left > 0 ? `faltan ${fmt(left)} g` : `llegaste${left < 0 ? ` <i>+${fmt(-left)}</i>` : ''}`;
  return `<div class="fd-macro" style="--accent:${color}">
    <div class="fd-disc">${ring(eaten, goal, { size: 92, width: 10 })}<b>${fmt(eaten)}</b></div>
    <span class="fd-name">${label}</span><span class="fd-meta">de ${fmt(goal)} g</span><span class="fd-meta fd-left">${meta}</span>
  </div>`;
}

function entryRow(e, sub = false) {
  const m = macrosFor(e.per100, e.grams);
  return `<button class="row${sub ? ' fd-sub' : ''}" data-entry="${e.id}"><span class="row-main"><span class="row-name">${esc(e.name)}</span>
    <span class="row-meta">${amountText(e)}, ${fmt(m.protein)} g de proteína</span></span>
    <span class="fd-kcal">${fmt(m.kcal)}</span></button>`;
}

// Una comida cargada junta: un renglón con el total; tocado, se abre y muestra cada alimento.
function groupRows(r) {
  const t = dayTotals(r.entries);
  const open = opened.has(r.group);
  return `<button class="row fd-group" data-group="${r.group}" aria-expanded="${open}"><span class="row-main"><span class="row-name">${esc(r.name)}</span>
    <span class="row-meta">${r.entries.length} ${r.entries.length === 1 ? 'alimento' : 'alimentos'}, ${fmt(t.protein)} g de proteína</span></span>
    <span class="fd-kcal">${fmt(t.kcal)}</span>${icon.chevron}</button>
    ${open ? `${r.entries.map((e) => entryRow(e, true)).join('')}
    <button class="row danger fd-sub" data-remove-group="${r.group}" data-name="${esc(r.name)}">Borrar ${esc(r.name)} de este día</button>` : ''}`;
}

function weightSheet(initial) {
  return new Promise((resolve) => {
    const values = Array.from({ length: 1201 }, (_, i) => Math.round((40 + i / 10) * 10) / 10);
    let value = Math.min(160, Math.max(40, Math.round(initial * 10) / 10));
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.style.setProperty('--accent', 'var(--green)');
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
      <p>¿Cuánto pesás hoy?</p>
      <div class="readout"><span class="big fd-sheet-big" data-out>${formatWeight(value)}</span><span class="unit">kg</span></div>
      <div data-picker></div>
      <button class="primary" data-ok>Guardar peso</button>
      <button data-cancel>Cancelar</button></div>`;
    const out = back.querySelector('[data-out]');
    const picker = createPicker({ values, step: 0.1, variant: 'ruler', format: formatWeight, label: 'Peso en kilos', onChange: (v) => { value = v; out.textContent = formatWeight(v); } });
    back.querySelector('[data-picker]').append(picker.el);
    const done = (v) => { back.remove(); resolve(v); };
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) done(value);
      else if (e.target.closest('[data-cancel]') || e.target === back) done(null);
    });
    document.body.append(back);
    picker.setValue(value);
  });
}

function suggestionCard(s, goal) {
  const verb = s.rate >= 0 ? 'subiste' : 'bajaste';
  const [lo, hi] = s.range;
  const expected = goal === 'keep' ? 'mantenerte entre −0,25 y +0,25 %'
    : lo >= 0 ? `subir de ${pct(lo)} a ${pct(hi)} %` : `bajar de ${pct(hi)} a ${pct(lo)} %`;
  const slow = (goal === 'gain' && s.change > 0) || (goal === 'cut' && s.change < 0);
  const title = goal === 'keep' ? (s.change > 0 ? 'Estás bajando de peso' : 'Estás subiendo de peso')
    : slow ? 'Tu peso va más lento de lo esperado' : 'Tu peso va más rápido de lo esperado';
  return `<div class="fd-card">
    <b>${title}</b>
    <p>En las últimas semanas ${Math.abs(s.rate) < 0.05 ? 'tu peso casi no cambió' : `${verb} ${pct(s.rate)} % de tu peso por semana`}. Para tu objetivo lo esperado es ${expected}. Te propongo ${s.change > 0 ? 'sumar' : 'restar'} 150 kcal por día, en carbohidratos.</p>
    <div class="fd-card-actions"><button class="primary" data-apply>${s.change > 0 ? 'Subir' : 'Bajar'} 150 kcal</button><button data-dismiss>Ahora no</button></div>
  </div>`;
}

// Al entrar a la pestaña se vuelve a hoy (las flechas son para completar días anteriores).
export function showToday() { shown = null; }

export function renderFood(root, ctx) {
  const { state } = ctx;
  const n = state.nutrition;
  const today = localDate(new Date());
  if (!shown || shown > today) shown = today;

  if (!n.profile) {
    root.innerHTML = `<div class="screen" style="--accent:var(--green)">
      <h1 class="title">Comida</h1>
      <div class="fd-intro">
        <div class="fd-disc fd-disc-big">${ring(2, 3, { size: 200, width: 18 })}<b>?</b></div>
        <h2 class="section-title">Primero, tu estudio</h2>
        <p class="sub">Nueve preguntas sobre tu cuerpo, tu día y tu objetivo. Con eso calculo cuántas calorías y cuánta proteína, carbohidratos y grasas te tocan por día.</p>
        <button class="save" data-study>Hacer mi estudio</button>
      </div>
    </div>`;
    root.querySelector('[data-study]').addEventListener('click', () => openStudy(ctx));
    return;
  }

  const weight = latestWeight(n);
  const goal = goalFor(n, weight);
  const entries = n.entries.filter((x) => x.date === shown).sort((a, b) => a.at.localeCompare(b.at));
  const eaten = dayTotals(entries);
  const left = Math.round(goal.kcal - eaten.kcal);
  const isToday = shown === today;
  const due = isToday && weighInDue(n, new Date());
  const s = isToday && !due ? suggestion(n, new Date()) : null; // primero el peso nuevo, después la propuesta

  root.innerHTML = `<div class="screen" style="--accent:var(--green)">
    <h1 class="title">Comida</h1>
    <div class="fd-date">
      <button class="fd-arrow" data-day="-1" aria-label="Día anterior">${icon.back}</button>
      <span>${dateLabel(shown, today)}</span>
      <button class="fd-arrow" data-day="1" aria-label="Día siguiente" ${isToday ? 'disabled' : ''}>${next}</button>
    </div>

    <div class="fd-main">
      <div class="fd-disc fd-disc-big">${ring(eaten.kcal, goal.kcal, { size: 220, width: 20 })}
        <div class="fd-center">${left > 0
          ? `<span>te faltan</span><b>${fmt(left)}</b><span>kcal de ${fmt(goal.kcal)}</span>`
          : `<span>&nbsp;</span><b class="fd-done">Llegaste</b><span>${left < 0 ? `<i>+${fmt(-left)} kcal</i>` : `${fmt(goal.kcal)} kcal`}</span>`}</div>
      </div>
      <p class="fd-eaten">${entries.length ? `Comiste ${fmt(eaten.kcal)} kcal` : isToday ? 'Todavía no cargaste nada hoy' : 'No cargaste nada este día'}</p>
    </div>

    <div class="fd-macros">
      ${macroDisc('Proteína', eaten.protein, goal.protein, 'var(--red)')}
      ${macroDisc('Carbos', eaten.carbs, goal.carbs, 'var(--yellow)')}
      ${macroDisc('Grasas', eaten.fat, goal.fat, 'var(--blue)')}
    </div>

    <button class="save fd-add" data-add>${plus}Agregar alimento</button>
    ${isToday ? watchCard(n) : ''}

    ${due ? `<div class="fd-card"><b>Pesate</b>
      <p>${n.weights.length ? 'Pasó una semana desde tu último peso.' : 'Registrá tu peso.'} Mejor a la mañana, en ayunas: con tu peso de cada semana la app ve si vas al ritmo de tu objetivo.</p>
      <div class="fd-card-actions"><button class="primary" data-weigh>Registrar peso</button><button data-later>Ahora no</button></div></div>` : ''}
    ${s ? suggestionCard(s, n.profile.goal) : ''}

    ${entries.length ? `<h2 class="section-title">${isToday ? 'Hoy comiste' : 'Ese día comiste'}</h2>
    <div class="rows">${dayRows(entries).map((r) => (r.group ? groupRows(r) : entryRow(r.entry))).join('')}</div>
    <p class="note">Tocá un alimento para cambiar la cantidad o borrarlo.</p>` : ''}
  </div>`;

  root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
    shown = shiftDate(shown, Number(b.dataset.day));
    renderFood(root, ctx);
  }));
  root.querySelector('[data-add]').addEventListener('click', () => openAddFood(ctx, { date: shown }));
  bindWatchCard(root, ctx, () => renderFood(root, ctx));
  root.querySelectorAll('[data-entry]').forEach((b) => b.addEventListener('click', () => {
    openEntry(ctx, n.entries.find((x) => x.id === b.dataset.entry));
  }));
  root.querySelectorAll('[data-group]').forEach((b) => b.addEventListener('click', () => {
    const g = b.dataset.group;
    if (opened.has(g)) opened.delete(g); else opened.add(g);
    renderFood(root, ctx);
  }));
  root.querySelectorAll('[data-remove-group]').forEach((b) => b.addEventListener('click', async () => {
    const ok = await confirmSheet({ title: `¿Borrar ${b.dataset.name} de este día?`, message: 'Se borran todos sus alimentos. La comida guardada no cambia.', action: 'Borrar' });
    if (!ok) return;
    removeGroup(state, b.dataset.removeGroup);
    ctx.save();
    renderFood(root, ctx);
  }));
  root.querySelector('[data-weigh]')?.addEventListener('click', async () => {
    const kg = await weightSheet(weight ?? 70);
    if (kg === null) return;
    addWeight(state, kg, new Date());
    ctx.save();
    haptic();
    toast(`Peso guardado: ${formatWeight(kg)} kg`);
    renderFood(root, ctx);
  });
  root.querySelector('[data-later]')?.addEventListener('click', () => { weighLater(state, new Date()); ctx.save(); renderFood(root, ctx); });
  root.querySelector('[data-apply]')?.addEventListener('click', () => {
    applyAdjustment(state, s.change, new Date());
    ctx.save();
    haptic();
    toast(`Listo: ${fmt(goalFor(n, weight).kcal)} kcal por día`);
    renderFood(root, ctx);
  });
  root.querySelector('[data-dismiss]')?.addEventListener('click', () => { dismissSuggestion(state, new Date()); ctx.save(); renderFood(root, ctx); });
}
