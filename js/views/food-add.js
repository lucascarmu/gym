// Cargar comida: buscar el alimento, pesarlo con la regla y guardar. También crear y corregir alimentos propios.
import { macrosFor, per100From } from '../nutrition.js';
import { addEntry, updateEntry, removeEntry, saveFood, removeFood, lastGramsFor } from '../store.js';
import { allFoods, searchFoods, recentFoods } from '../foods.js';
import { createPicker } from '../picker.js';
import { esc, icon, haptic, toast, confirmSheet } from '../ui.js';
import { openPanel } from './panel.js';

const GRAMS = Array.from({ length: 1001 }, (_, i) => i);
const fmt = (n) => Math.round(n).toLocaleString('es-AR');
const dec = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

function foodRow(food, grams) {
  const meta = grams ? `${fmt(grams)} g la última vez` : `${fmt(food.kcal)} kcal cada 100 g`;
  return `<button class="row" data-food="${esc(food.id)}">
    <span class="row-main"><span class="row-name">${esc(food.name)}</span><span class="row-meta">${meta}</span></span>
    ${food.mine ? '<span class="tag">tuyo</span>' : ''}${icon.chevron}</button>`;
}

// Abre el buscador para sumar algo al día `date`.
export function openAddFood(ctx, { date }) {
  const panel = openPanel({ accent: 'var(--green)', onClose: () => ctx.render() });
  search(ctx, panel, date, '');
}

// Abre un registro ya guardado para cambiar los gramos o borrarlo.
export function openEntry(ctx, entry) {
  const panel = openPanel({ accent: 'var(--green)', onClose: () => ctx.render() });
  const food = { id: entry.foodId, name: entry.name, ...entry.per100 };
  weigh(ctx, panel, { food, date: entry.date, entry });
}

function search(ctx, panel, date, query) {
  const { state } = ctx;
  const foods = allFoods(state.nutrition);
  const recent = recentFoods(state.nutrition, foods, 12);
  const recentIds = recent.map((x) => x.food.id);
  const lastGrams = new Map(recent.map((x) => [x.food.id, x.grams]));

  panel.root.innerHTML = `<div class="pn-top">
      <button class="close" aria-label="Cerrar">${icon.close}</button>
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
      <span class="row-meta">Un producto de marca, copiando su etiqueta</span></span></button>`;
    if (!q) {
      results.innerHTML = recent.length
        ? `<h2 class="section-title">Lo último que comiste</h2><div class="rows">${recent.map((x) => foodRow(x.food, x.grams)).join('')}</div>
           <div class="rows fd-create">${create}</div>`
        : `<p class="note">Escribí el nombre: «pollo», «arroz coc», «banana». Hay más de 200 alimentos caseros, crudos y cocidos.</p>
           <div class="rows fd-create">${create}</div>`;
    } else {
      results.innerHTML = `${found.length ? `<div class="rows">${found.map((f) => foodRow(f, lastGrams.get(f.id))).join('')}</div>`
        : '<p class="note">No está en la lista. Si es un producto, crealo copiando su etiqueta.</p>'}
        <div class="rows fd-create">${create}</div>`;
    }
    results.querySelectorAll('[data-food]').forEach((b) => b.addEventListener('click', () => {
      const food = foods.find((f) => f.id === b.dataset.food);
      weigh(ctx, panel, { food, date, query: input.value });
    }));
    results.querySelector('[data-create]').addEventListener('click', () => editFood(ctx, panel, { date, name: input.value.trim(), query: input.value }));
  }

  panel.root.querySelector('.close').addEventListener('click', panel.close);
  input.addEventListener('input', list);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  list();
  if (!query) input.focus();
}

function weigh(ctx, panel, { food, date, entry = null, query = '' }) {
  const { state } = ctx;
  const own = state.nutrition.foods[food.id];
  let grams = entry?.grams ?? lastGramsFor(state, { ...food, portion: own?.portion ?? null }) ?? 100;
  grams = Math.min(1000, Math.max(1, Math.round(grams)));

  panel.root.innerHTML = `<div class="pn-top">
      ${entry ? `<button class="close" aria-label="Cerrar">${icon.close}</button>` : `<button class="close" data-back aria-label="Volver al buscador">${icon.back}</button>`}
    </div>
    <div class="pn-body fd-weigh">
      <h2 class="ex-name">${esc(food.name)}</h2>
      <p class="ex-count">${own ? 'Tuyo. ' : ''}${fmt(food.kcal)} kcal cada 100 g${own?.portion ? `. Porción: ${fmt(own.portion)} g` : ''}</p>
      <div class="dials">
        <div class="readout"><span class="big" data-g></span><span class="unit">g</span></div>
        <div data-picker></div>
        <p class="caption">Mové la regla hasta lo que marca tu balanza</p>
        <div class="fd-live">
          <div><b data-k="kcal"></b><span>kcal</span></div>
          <div style="--accent:var(--red)"><b data-k="protein"></b><span>proteína</span></div>
          <div style="--accent:var(--yellow)"><b data-k="carbs"></b><span>carbos</span></div>
          <div style="--accent:var(--blue)"><b data-k="fat"></b><span>grasas</span></div>
        </div>
      </div>
      <button class="save" data-save>${entry ? 'Guardar cambios' : 'Guardar'}</button>
      <div class="fd-more">
        ${entry ? '<button data-delete class="warn">Borrar de la lista</button>' : ''}
        ${own && !entry ? '<button data-edit>Editar alimento</button>' : ''}
      </div>
    </div>`;

  // Referencias tomadas ahora: si la regla sigue deslizándose después de cambiar de pantalla, no falla.
  const out = panel.root.querySelector('[data-g]');
  const cells = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((k) => [k, panel.root.querySelector(`[data-k="${k}"]`)]));
  const live = (g) => {
    out.textContent = fmt(g);
    const m = macrosFor(food, g);
    for (const [k, cell] of Object.entries(cells)) cell.textContent = k === 'kcal' ? fmt(m[k]) : dec(m[k]);
  };
  const picker = createPicker({ values: GRAMS, variant: 'ruler', label: 'Gramos', onChange: (v) => { grams = v; live(v); } });
  panel.root.querySelector('[data-picker]').append(picker.el);
  live(grams);
  picker.setValue(grams);

  panel.root.querySelector('.close').addEventListener('click', () => (entry ? panel.close() : search(ctx, panel, date, query)));
  panel.root.querySelector('[data-save]').addEventListener('click', () => {
    if (grams < 1) { toast('Mové la regla hasta los gramos que comiste.', 'error'); return; }
    if (entry) updateEntry(state, entry.id, grams);
    else addEntry(state, { food, grams, date }, new Date());
    ctx.save();
    haptic();
    panel.close();
    toast(entry ? 'Cambios guardados' : `${food.name}: ${fmt(macrosFor(food, grams).kcal)} kcal`);
  });
  panel.root.querySelector('[data-delete]')?.addEventListener('click', async () => {
    const ok = await confirmSheet({ title: `¿Borrar ${entry.name} de la lista?`, action: 'Borrar' });
    if (!ok) return;
    removeEntry(state, entry.id);
    ctx.save();
    panel.close();
  });
  panel.root.querySelector('[data-edit]')?.addEventListener('click', () => editFood(ctx, panel, { date, id: food.id, query }));
}

// Formulario de alimento propio: valores de la etiqueta por 100 g o por porción.
function editFood(ctx, panel, { date, id = null, name = '', query = '' }) {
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
  const back = () => (id ? weigh(ctx, panel, { food: { id, ...state.nutrition.foods[id], mine: true }, date, query }) : search(ctx, panel, date, query));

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
    weigh(ctx, panel, { food: { id: key, ...state.nutrition.foods[key], mine: true }, date, query });
  });

  panel.root.querySelector('[data-remove]')?.addEventListener('click', async () => {
    const ok = await confirmSheet({ title: `¿Borrar ${own.name}?`, message: 'Lo que ya registraste con este alimento no cambia.', action: 'Borrar alimento' });
    if (!ok) return;
    removeFood(state, id);
    ctx.save();
    search(ctx, panel, date, '');
  });
  if (!own && !name) form.name.focus();
}
