# Conteo de calorías: plan de implementación

> Para quien lo ejecute: tarea por tarea, test primero (superpowers:test-driven-development).
> Lucas pidió "armalo" dos veces (2026-12-17): se ejecuta en esta sesión, sin pausa para revisar el plan.

**Objetivo:** pestaña "Comida" con estudio inicial, metas de calorías y macros, discos del día, carga
por gramos sobre una lista de alimentos caseros más los propios, y ajuste semanal por peso.

**Arquitectura:** cuentas puras en `js/nutrition.js`; búsqueda en `js/foods.js` sobre la lista
generada `js/alimentos.js` más los alimentos propios; estado en `state.nutrition` dentro de `gym.v1`
con operaciones en `js/store.js`; pantallas en `js/views/food.js` (día), `js/views/study.js`
(estudio) y `js/views/food-add.js` (buscar, pesar, crear).

**Tecnología:** HTML, CSS y JS sin compilar; tests con `node --test`.

**Diseño:** `docs/diseno-calorias.md`.

## Restricciones globales
- Sin librerías; abre sin internet (todo archivo nuevo de la app va a `FILES` en `sw.js`, y se sube `VERSION`).
- Los datos no salen del teléfono; la copia de seguridad exporta `state` entero.
- Textos en castellano rioplatense, tono de la app ("Tocá", "Pesate").
- Se teclea solo al buscar y al crear un alimento.
- Rama `calorias`; se publica (merge a `main` y push) solo cuando Lucas lo diga.

## Puntos a vigilar en la revisión
1. Día local: un registro a las 23:30 queda en ese día, no en el siguiente (fecha con hora local, no UTC).
2. Una copia de seguridad vieja, sin `nutrition`, se restaura sin error y queda con todo vacío.
3. Corregir o borrar un alimento propio no cambia lo ya registrado.
4. Una persona chica que define rápido: los carbohidratos nunca quedan negativos.
5. Después de aplicar un ajuste, la sugerencia no vuelve a salir con los mismos pesos.

---

### Tarea 1: Cuentas (`js/nutrition.js`, `tests/nutrition.test.js`)
Produce:
- `localDate(date: Date) -> 'AAAA-MM-DD'` (hora local).
- `restingEnergy({ sex, age, heightCm, bodyFat }, weightKg) -> kcal` (Mifflin-St Jeor; Katch-McArdle si hay `bodyFat`).
- `activityFactor(activity: 'sit'|'stand'|'active', trainingDays) -> número` (1,2 / 1,35 / 1,5 + 0,05·días, tope 1,9).
- `targets(profile, weightKg, adjustment = 0) -> { kcal, protein, carbs, fat }` (kcal a 10, gramos enteros; reglas de macros del diseño).
- `macrosFor(per100, grams) -> { kcal, protein, carbs, fat }`, `dayTotals(entries) -> { kcal, protein, carbs, fat }`.
- `per100From({ kcal, protein, carbs, fat }, portionGrams) -> por 100 g`.
- `weeklyRate(weights, since, now) -> % por semana | null` (mínimos cuadrados, últimos 28 días posteriores a `since`, ≥3 pesos que cubran ≥14 días).
- `suggestion(nutrition, now) -> null | { change: +150|-150, rate, range: [lo, hi] }` (tabla del diseño; ignora pesos anteriores a `adjustedAt` y no sale si `dismissedAt` es posterior al último peso).

Tests: hombre 30 años 178 cm 80 kg → reposo 1758 (Mifflin); con 15 % de grasa → 1839 (Katch);
factor sentado 4 días = 1,4; metas de definir normal; carbohidratos ≥ 0 con 45 kg definiendo rápido;
`macrosFor({kcal:130,…}, 250)`; `per100From` de un scoop de 30 g con 120 kcal → 400; `localDate` de
las 23:30 locales; `weeklyRate` de una subida lineal conocida; `suggestion` con cada caso (debajo,
dentro, arriba, definir lento, después de aplicar, después de "Ahora no").

### Tarea 2: Estado (`js/store.js`, `tests/store.test.js`)
Consume Tarea 1. Produce:
- `migrate` agrega `state.nutrition = { profile: null, adjustment: 0, adjustedAt: null, dismissedAt: null, weighLaterOn: null, foods: {}, entries: [], weights: [] }` si falta; `load` pasa la semilla por `migrate`.
- `setProfile(state, profile, now)` (también registra el peso del día), `addWeight(state, kg, now)` (uno por día, el último pisa).
- `addEntry(state, { food, grams, date }, now) -> entry` (guarda `name` y `per100`), `updateEntry(state, id, grams)`, `removeEntry(state, id)`.
- `saveFood(state, { id?, name, kcal, protein, carbs, fat, portion }) -> id`, `removeFood(state, id)`.
- `applyAdjustment(state, change, now)`, `dismissSuggestion(state, now)`, `weighLater(state, now)`.
- `lastGramsFor(state, foodId) -> número | null`.

Tests: copia vieja sin `nutrition` importa bien; registro guarda los valores aunque después se edite o
borre el alimento; dos pesos el mismo día dejan uno; aplicar ajuste suma y guarda la fecha.

### Tarea 3: Lista de alimentos (`tools/alimentos-lista.mjs`, `tools/alimentos.mjs`, `js/alimentos.js`, `js/foods.js`, `tests/foods.test.js`)
- `tools/alimentos-lista.mjs` exporta `LISTA = [{ name, usda: 'descripción exacta del USDA', group }]`.
- `node tools/alimentos.mjs <carpeta del USDA>` (script `npm run alimentos`) busca cada descripción en `food.csv`, toma los nutrientes 1008/1003/1004/1005 de `food_nutrient.csv` y escribe `js/alimentos.js` con `export const ALIMENTOS = [{ id: 'u<fdc_id>', name, group, kcal, protein, carbs, fat }]` (1 decimal). Falla si una descripción no existe.
- `js/foods.js`: `normalize(text)`, `allFoods(nutrition) -> lista + propios (con mine: true)`, `searchFoods(foods, query, recentIds) -> lista ordenada` (todas las palabras deben aparecer al inicio de alguna palabra del nombre; primero los recientes, después los que empiezan igual), `recentFoods(nutrition, limit) -> [{ food, grams }]`.
- Tests: nombres únicos; kcal ≈ 4P+4C+9G (±15 % o ±20 kcal); "pollo coc" encuentra "Pechuga de pollo, cocida"; "arroz" trae crudo y cocido; tildes indistintas; propios aparecen y ganan si son recientes.

### Tarea 4: Pantallas (`index.html`, `js/app.js`, `js/views/food.js`, `js/views/study.js`, `js/views/food-add.js`, `js/views/settings.js`, `css/app.css`)
- Pestaña "Comida" segunda; sin perfil muestra la invitación al estudio.
- Estudio: overlay con una pregunta por pantalla (`createPicker` para números; botones grandes para opciones), resultado con explicación, "Empezar".
- Día: flechas de fecha, disco grande de kcal y tres chicos, lista del día (tocar → cambiar gramos o borrar), "Agregar alimento", tarjeta de peso semanal y de sugerencia.
- Agregar: buscador con recientes, pantalla de gramos (regla de a 1 g, macros en vivo, "Guardar"), "Crear alimento" (por 100 g o por porción), "Editar alimento" en los propios.
- Ajustes: fila "Tu estudio" (rehacer).
- Verificación: en el navegador a 393×852 con datos de prueba, sin errores de consola.

### Tarea 5: Cierre
- `sw.js` (`FILES`, `VERSION`), `README.md` (Comida), `docs/diseno.md` (referencia), `npm test` completo.
- Publicar solo con el sí de Lucas.

## Decisiones tomadas al ejecutarlo
- `lastGramsFor(state, food)` recibe el alimento entero (no solo el id) para poder empezar en la porción.
- `recentFoods(nutrition, foods, limit)` recibe la lista ya armada, para no rearmarla.
- Se agregaron `latestWeight`, `weighInDue` y `GOAL_CHANGE` (exportado) a `js/nutrition.js`, con tests.
- Test nuevo `tests/offline.test.js`: sigue los import desde `js/app.js` y exige que todo esté en `FILES`.
- Revisión final: hecha por mí, sin subagente (Lucas no pidió subagentes).
