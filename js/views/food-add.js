// Cargar comida: buscar el alimento, pesarlo con la regla o contarlo (2 huevos) y guardar. También crear y
// corregir alimentos propios.
import { macrosFor, per100From, countGrams } from '../nutrition.js';
import { addEntry, updateEntry, removeEntry, saveFood, removeFood, startFor, setUnitGrams } from '../store.js';
import { allFoods, searchFoods, recentFoods, unitFor, amountText, normalize, mealDraft, mealSummary, draftTotals } from '../foods.js';
import { createPicker } from '../picker.js';
import { esc, icon, haptic, toast, confirmSheet } from '../ui.js';
import { openPanel } from './panel.js';
import { openMeal } from './meal.js';

const GRAMS = Array.from({ length: 1001 }, (_, i) => i);
const COUNTS = Array.from({ length: 100 }, (_, i) => (i + 1) / 2); // de media unidad: 0,5 a 50
const UNIT_GRAMS = Array.from({ length: 1200 }, (_, i) => (i + 1) / 2); // peso de una unidad: 0,5 a 600 g
const fmt = (n) => Math.round(n).toLocaleString('es-AR');
const dec = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const comma = (n) => String(n).replace('.', ',');
const grams1 = (g) => (g < 10 ? dec(g) : fmt(g)); // 4,2 g pero 100 g
const named = (unit, count) => (count <= 1 ? unit.one : unit.many); // «0,5 palta», «1,5 paltas»
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

function foodRow(food, last) {
  const meta = last ? `${amountText(last)} la última vez` : `${fmt(food.kcal)} kcal cada 100 g`;
  return `<button class="row" data-food="${esc(food.id)}">
    <span class="row-main"><span class="row-name">${esc(food.name)}</span><span class="row-meta">${meta}</span></span>
    ${food.mine ? '<span class="tag">tuyo</span>' : ''}${icon.chevron}</button>`;
}

// Abre el buscador para sumar algo al día `date`.
export function openAddFood(ctx, { date }) {
  const panel = openPanel({ accent: 'var(--green)', onClose: () => ctx.render() });
  search(ctx, panel, date, '');
}

// Abre un registro ya guardado para cambiar la cantidad o borrarlo. Los valores son los del registro;
// del alimento actual solo se toma la unidad, para poder pasar de gramos a contar.
export function openEntry(ctx, entry) {
  const panel = openPanel({ accent: 'var(--green)', onClose: () => ctx.render() });
  const current = allFoods(ctx.state.nutrition).find((f) => f.id === entry.foodId);
  const food = { ...current, id: entry.foodId, name: entry.name, ...entry.per100 };
  weigh(ctx, panel, { food, date: entry.date, entry });
}

// Buscador. Con `pick` se está armando una comida: el alimento elegido vuelve a esa pantalla
// (pick.done) en vez de cargarse en el día, y no se muestran las comidas.
export function search(ctx, panel, date, query, pick = null) {
  const { state } = ctx;
  const foods = allFoods(state.nutrition);
  const recent = recentFoods(state.nutrition, foods, 12);
  const recentIds = recent.map((x) => x.food.id);
  const lastEntry = new Map(recent.map((x) => [x.food.id, x.entry]));

  const meals = pick ? [] : Object.entries(state.nutrition.meals)
    .map(([id, meal]) => ({ id, name: meal.name, draft: mealDraft(state.nutrition, meal) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const mealRow = (m) => `<button class="row" data-meal="${esc(m.id)}">
    <span class="row-main"><span class="row-name">${esc(m.name)}</span>
    <span class="row-meta">${esc(mealSummary(m.draft))}</span></span>
    <span class="fd-kcal">${fmt(draftTotals(m.draft).kcal)}</span></button>`;

  panel.root.innerHTML = `<div class="pn-top">
      ${pick ? `<button class="close" aria-label="Volver a la comida">${icon.back}</button>` : `<button class="close" aria-label="Cerrar">${icon.close}</button>`}
      <input class="field fd-search" type="search" placeholder="Buscar alimento" autocomplete="off" autocorrect="off" enterkeyhint="search" value="${esc(query)}" aria-label="Buscar alimento">
    </div>
    <div class="pn-body pn-scroll"><div data-results></div></div>`;
  const input = panel.root.querySelector('.fd-search');
  const results = panel.root.querySelector('[data-results]');

  function list() {
    const q = input.value.trim();
    const found = q ? searchFoods(foods, q, recentIds).slice(0, 60) : [];
    const create = `<button class="row add" data-create><span class="plus">${plus}</span>
      <span class="row-main"><span class="row-name">${q ? `Crear «${esc(q)}»` : 'Crear alimento'}</span>
      <span class="row-meta">Un producto de marca, copiando su etiqueta</span></span></button>
      ${pick ? '' : `<button class="row add" data-new-meal><span class="plus">${plus}</span>
      <span class="row-main"><span class="row-name">Nueva comida</span>
      <span class="row-meta">Varios alimentos juntos, como tu desayuno</span></span></button>`}`;
    const mealsFound = q ? meals.filter((m) => normalize(m.name).includes(normalize(q))) : meals;
    const mealsBlock = mealsFound.length ? `<h2 class="section-title">Tus comidas</h2><div class="rows">${mealsFound.map(mealRow).join('')}</div>` : '';
    if (!q) {
      results.innerHTML = `${mealsBlock}${recent.length
        ? `<h2 class="section-title">Lo último que comiste</h2><div class="rows">${recent.map((x) => foodRow(x.food, x.entry)).join('')}</div>`
        : '<p class="note">Escribí el nombre: «pollo», «arroz coc», «banana». Hay más de 200 alimentos caseros, crudos y cocidos.</p>'}
        <div class="rows fd-create">${create}</div>`;
    } else {
      results.innerHTML = `${mealsBlock}${found.length ? `${mealsBlock ? '<h2 class="section-title">Alimentos</h2>' : ''}<div class="rows">${found.map((f) => foodRow(f, lastEntry.get(f.id))).join('')}</div>`
        : '<p class="note">No está en la lista. Si es un producto, crealo copiando su etiqueta.</p>'}
        <div class="rows fd-create">${create}</div>`;
    }
    results.querySelectorAll('[data-food]').forEach((b) => b.addEventListener('click', () => {
      const food = foods.find((f) => f.id === b.dataset.food);
      weigh(ctx, panel, { food, date, query: input.value, pick });
    }));
    results.querySelectorAll('[data-meal]').forEach((b) => b.addEventListener('click', () => openMeal(ctx, panel, { date, id: b.dataset.meal, query: input.value })));
    results.querySelector('[data-create]').addEventListener('click', () => editFood(ctx, panel, { date, name: input.value.trim(), query: input.value, pick }));
    results.querySelector('[data-new-meal]')?.addEventListener('click', () => openMeal(ctx, panel, { date, query: input.value }));
  }

  panel.root.querySelector('.close').addEventListener('click', () => (pick ? pick.back() : panel.close()));
  input.addEventListener('input', list);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  list();
  if (!query) panel.focus(input);
}

// Pantalla de cantidad: en gramos con la regla, o contando (2 huevos) si el alimento tiene unidad.
// Con `pick` (armando una comida) devuelve { food, grams, unit } a esa pantalla; `item` es un alimento
// que ya estaba en la comida y se está cambiando.
export function weigh(ctx, panel, { food, date, entry = null, query = '', pick = null, item = null }) {
  const { state } = ctx;
  const editing = entry ?? item; // lo que ya tenía cantidad: abre con esa cantidad y esa medida
  const own = state.nutrition.foods[food.id];
  const current = unitFor(state.nutrition, food);
  // Un registro contado se edita con la medida que tenía, para que no cambie solo.
  let unit = editing?.unit
    ? { one: editing.unit.one, many: editing.unit.many, grams: editing.unit.grams, base: current?.base ?? editing.unit.grams }
    : current;
  const start = editing ? { count: editing.unit?.count ?? null, grams: editing.grams } : startFor(state, food, unit);
  let counting = start.count !== null;
  let count = start.count ?? 1;
  let grams = Math.min(1000, Math.max(1, Math.round(start.grams ?? 100)));
  const total = () => (counting ? countGrams(count, unit) : grams);

  panel.root.innerHTML = `<div class="pn-top">
      ${entry ? `<button class="close" aria-label="Cerrar">${icon.close}</button>` : `<button class="close" data-back aria-label="Volver">${icon.back}</button>`}
    </div>
    <div class="pn-body fd-weigh">
      <h2 class="ex-name">${esc(food.name)}</h2>
      <p class="ex-count">${own ? 'Tuyo. ' : ''}${fmt(food.kcal)} kcal cada 100 g${own?.portion ? `. Porción: ${fmt(own.portion)} g` : ''}</p>
      ${unit ? `<div class="switch fd-mode" role="group" aria-label="Cargar en">
        <button type="button" data-mode="grams">Gramos</button>
        <button type="button" data-mode="units">${esc(capital(unit.many))}</button></div>` : ''}
      <div class="dials">
        <div data-dial></div>
        <div class="fd-live">
          <div><b data-k="kcal"></b><span>kcal</span></div>
          <div style="--accent:var(--red)"><b data-k="protein"></b><span>proteína</span></div>
          <div style="--accent:var(--yellow)"><b data-k="carbs"></b><span>carbos</span></div>
          <div style="--accent:var(--blue)"><b data-k="fat"></b><span>grasas</span></div>
        </div>
      </div>
      <button class="save" data-save>${pick ? (item ? 'Listo' : 'Sumar a la comida') : entry ? 'Guardar cambios' : 'Guardar'}</button>
      <div class="fd-more">
        ${entry ? '<button data-delete class="warn">Borrar de la lista</button>' : ''}
        ${item ? '<button data-remove-item class="warn">Sacar de la comida</button>' : ''}
        ${own && !editing ? '<button data-edit>Editar alimento</button>' : ''}
      </div>
    </div>`;

  const dial = panel.root.querySelector('[data-dial]');
  const cells = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((k) => [k, panel.root.querySelector(`[data-k="${k}"]`)]));
  let refs = {}; // números de la pantalla actual, tomados al armarla: la regla puede seguir deslizándose después

  const live = () => {
    const g = total();
    if (counting) {
      refs.big.textContent = comma(count);
      refs.name.textContent = named(unit, count);
      refs.total.textContent = `= ${grams1(g)} g`;
      refs.each.textContent = `1 ${unit.one} = ${grams1(unit.grams)} g`;
    } else {
      refs.big.textContent = fmt(g);
    }
    const m = macrosFor(food, g);
    for (const [k, cell] of Object.entries(cells)) cell.textContent = k === 'kcal' ? fmt(m[k]) : dec(m[k]);
  };

  function showDial() {
    panel.root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mode === 'units') === counting)));
    if (counting) {
      dial.innerHTML = `<div class="readout"><span class="big" data-big></span><span class="unit" data-name></span></div>
        <div data-picker></div>
        <p class="caption fd-each"><span data-total></span> · <span data-each></span> <button type="button" data-unit>Cambiar</button></p>`;
    } else {
      dial.innerHTML = `<div class="readout"><span class="big" data-big></span><span class="unit">g</span></div>
        <div data-picker></div>
        <p class="caption">Mové la regla hasta lo que marca tu balanza</p>`;
    }
    refs = {
      big: dial.querySelector('[data-big]'), name: dial.querySelector('[data-name]'),
      total: dial.querySelector('[data-total]'), each: dial.querySelector('[data-each]'),
    };
    const mine = refs; // si la regla de la pantalla anterior sigue moviéndose, no toca esta
    const picker = counting
      ? createPicker({ values: COUNTS, variant: 'numbers', format: comma, label: `Cantidad de ${unit.many}`, onChange: (v) => { if (refs !== mine) return; count = v; live(); } })
      : createPicker({ values: GRAMS, variant: 'ruler', label: 'Gramos', onChange: (v) => { if (refs !== mine) return; grams = v; live(); } });
    dial.querySelector('[data-picker]').append(picker.el);
    live();
    picker.setValue(counting ? count : grams);
    dial.querySelector('[data-unit]')?.addEventListener('click', async () => {
      const chosen = await unitSheet(unit);
      if (chosen === null) return;
      unit = { ...unit, grams: chosen };
      setUnitGrams(state, food.id, chosen === unit.base ? null : chosen);
      ctx.save();
      live();
      toast(`1 ${unit.one} = ${grams1(chosen)} g`);
    });
  }

  panel.root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    const toUnits = b.dataset.mode === 'units';
    if (toUnits === counting) return;
    // Al cambiar, se mantiene más o menos la misma cantidad: 100 g de huevo pasan a 2 huevos.
    if (toUnits) count = Math.min(50, Math.max(0.5, Math.round((grams / unit.grams) * 2) / 2));
    else grams = Math.min(1000, Math.max(1, Math.round(countGrams(count, unit))));
    counting = toUnits;
    haptic();
    showDial();
  }));
  showDial();

  panel.root.querySelector('.close').addEventListener('click', () => {
    if (entry) panel.close();
    else if (item) pick.back();
    else search(ctx, panel, date, query, pick);
  });
  panel.root.querySelector('[data-save]').addEventListener('click', () => {
    if (!counting && grams < 1) { toast('Mové la regla hasta los gramos que comiste.', 'error'); return; }
    const g = total();
    const counted = counting ? { ...unit, count } : null;
    if (pick) { haptic(); pick.done({ food, grams: g, unit: counted }); return; }
    if (entry) updateEntry(state, entry.id, g, counted);
    else addEntry(state, { food, grams: g, date, unit: counted }, new Date());
    ctx.save();
    haptic();
    panel.close();
    toast(entry ? 'Cambios guardados' : `${food.name}: ${fmt(macrosFor(food, g).kcal)} kcal`);
  });
  panel.root.querySelector('[data-delete]')?.addEventListener('click', async () => {
    const ok = await confirmSheet({ title: `¿Borrar ${entry.name} de la lista?`, action: 'Borrar' });
    if (!ok) return;
    removeEntry(state, entry.id);
    ctx.save();
    panel.close();
  });
  panel.root.querySelector('[data-remove-item]')?.addEventListener('click', () => pick.remove());
  panel.root.querySelector('[data-edit]')?.addEventListener('click', () => editFood(ctx, panel, { date, id: food.id, query, pick }));
}

// Hoja para pesar una unidad propia («mi huevo pesa 60 g»). Devuelve los gramos, o null si se cancela.
function unitSheet(unit) {
  return new Promise((resolve) => {
    let value = Math.min(600, Math.max(0.5, Math.round(unit.grams * 2) / 2));
    let moved = false; // sin mover la regla se guarda la medida tal cual (28,7 g no pasa a 28,5)
    const changed = unit.grams !== unit.base;
    const back = document.createElement('div');
    back.className = 'sheet-back';
    back.style.setProperty('--accent', 'var(--green)');
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
      <p>¿Cuánto pesa 1 ${esc(unit.one)}?</p>
      <p class="msg">Pesá uno en tu balanza. Queda guardado para este alimento.</p>
      <div class="readout"><span class="big fd-sheet-big" data-out>${grams1(value)}</span><span class="unit">g</span></div>
      <div data-picker></div>
      <button class="primary" data-ok>Guardar</button>
      ${changed ? `<button data-reset>Volver a ${grams1(unit.base)} g</button>` : ''}
      <button data-cancel>Cancelar</button></div>`;
    const out = back.querySelector('[data-out]');
    const picker = createPicker({ values: UNIT_GRAMS, step: 0.5, variant: 'ruler', format: comma, isMajor: (v) => v % 5 === 0, label: `Gramos de 1 ${unit.one}`, onChange: (v) => { value = v; moved = true; out.textContent = grams1(v); } });
    back.querySelector('[data-picker]').append(picker.el);
    const done = (v) => { back.remove(); resolve(v); };
    back.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) done(moved ? value : unit.grams);
      else if (e.target.closest('[data-reset]')) done(unit.base);
      else if (e.target.closest('[data-cancel]') || e.target === back) done(null);
    });
    document.body.append(back);
    picker.setValue(value);
  });
}

// Formulario de alimento propio: valores de la etiqueta por 100 g o por porción.
function editFood(ctx, panel, { date, id = null, name = '', query = '', pick = null }) {
  const { state } = ctx;
  const own = id ? state.nutrition.foods[id] : null;
  let perPortion = own ? Boolean(own.portion) : false;
  const shown = (k) => {
    if (!own) return '';
    const v = perPortion ? (own[k] * own.portion) / 100 : own[k];
    return dec(v);
  };

  panel.root.innerHTML = `<div class="pn-top">
      <button class="close" data-back aria-label="Volver">${icon.back}</button>
    </div>
    <form class="pn-body pn-scroll fd-form" novalidate>
      <h2 class="ex-name">${own ? 'Editar alimento' : 'Alimento nuevo'}</h2>
      <p class="ex-count">Copiá los valores de la etiqueta.</p>
      <label class="fd-label">Nombre
        <input class="field" name="name" value="${esc(own?.name ?? name)}" placeholder="Ej.: Proteína Star Nutrition" autocomplete="off" enterkeyhint="next"></label>
      <div class="switch" role="group" aria-label="La etiqueta da los valores">
        <button type="button" data-mode="100" aria-pressed="${!perPortion}">Por 100 g</button>
        <button type="button" data-mode="portion" aria-pressed="${perPortion}">Por porción</button>
      </div>
      <label class="fd-label" data-portion ${perPortion ? '' : 'hidden'}>Porción en gramos (un scoop, una barra)
        <input class="field" name="portion" inputmode="decimal" value="${own?.portion ? dec(own.portion) : ''}" placeholder="Ej.: 30"></label>
      <div class="fd-grid">
        <label class="fd-label">Calorías (kcal)<input class="field" name="kcal" inputmode="decimal" value="${shown('kcal')}"></label>
        <label class="fd-label" style="--accent:var(--red)">Proteína (g)<input class="field" name="protein" inputmode="decimal" value="${shown('protein')}"></label>
        <label class="fd-label" style="--accent:var(--yellow)">Carbohidratos (g)<input class="field" name="carbs" inputmode="decimal" value="${shown('carbs')}"></label>
        <label class="fd-label" style="--accent:var(--blue)">Grasas (g)<input class="field" name="fat" inputmode="decimal" value="${shown('fat')}"></label>
      </div>
      <p class="fd-error" data-error role="alert"></p>
      <button class="save" type="submit">Guardar alimento</button>
      ${own ? '<div class="fd-more"><button type="button" data-remove class="warn">Borrar alimento</button></div>' : ''}
    </form>`;

  const form = panel.root.querySelector('form');
  const error = panel.root.querySelector('[data-error]');
  const portionLabel = panel.root.querySelector('[data-portion]');
  const back = () => (id ? weigh(ctx, panel, { food: { id, ...state.nutrition.foods[id], mine: true }, date, query, pick }) : search(ctx, panel, date, query, pick));

  panel.root.querySelector('[data-back]').addEventListener('click', back);
  panel.root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    perPortion = b.dataset.mode === 'portion';
    panel.root.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    portionLabel.hidden = !perPortion;
    if (perPortion) form.portion.focus();
  }));
  const num = (v) => {
    const text = String(v).trim().replace(',', '.');
    if (!text) return null;
    const n = Number(text);
    return Number.isFinite(n) && n >= 0 ? n : NaN;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameValue = form.name.value.trim();
    const values = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((k) => [k, num(form[k].value)]));
    const portion = perPortion ? num(form.portion.value) : null;
    let problem = '';
    if (!nameValue) problem = 'Poné un nombre para encontrarlo después.';
    else if (perPortion && !(portion > 0)) problem = 'Poné cuántos gramos tiene la porción.';
    else if (values.kcal === null) problem = 'Poné las calorías de la etiqueta.';
    else if (Object.values(values).some(Number.isNaN)) problem = 'Revisá los números: solo cifras, con coma o punto.';
    if (problem) { error.textContent = problem; return; }
    for (const k of Object.keys(values)) values[k] ??= 0;
    const per100 = perPortion ? per100From(values, portion) : values;
    if (per100.protein + per100.carbs + per100.fat > 100) {
      error.textContent = perPortion ? 'Los gramos de proteína, carbos y grasas suman más que la porción. Revisá la porción.' : 'Proteína, carbos y grasas suman más de 100 g. ¿La etiqueta es por porción?';
      return;
    }
    const key = saveFood(state, { id: id ?? undefined, name: nameValue, ...per100, portion: perPortion ? portion : null });
    ctx.save();
    haptic();
    toast(id ? 'Alimento corregido' : 'Alimento creado');
    weigh(ctx, panel, { food: { id: key, ...state.nutrition.foods[key], mine: true }, date, query, pick });
  });

  panel.root.querySelector('[data-remove]')?.addEventListener('click', async () => {
    const ok = await confirmSheet({ title: `¿Borrar ${own.name}?`, message: 'Lo que ya registraste con este alimento no cambia.', action: 'Borrar alimento' });
    if (!ok) return;
    removeFood(state, id);
    ctx.save();
    search(ctx, panel, date, '', pick);
  });
  if (!own && !name) form.name.focus();
}
