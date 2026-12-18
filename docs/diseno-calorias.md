# Diseño: conteo de calorías

Estado: aprobado por Lucas el 2026-12-17, con un agregado suyo: poder sumar a la lista productos
procesados o de marca (por ejemplo, un scoop de proteína).

## Intención
Saber si lo que Lucas come acompaña su entrenamiento: cuántas calorías y cuánta proteína,
carbohidratos y grasas le tocan por día según su cuerpo y su objetivo, y cuánto le falta. Cargar la
comida tiene que ser tan rápido como cargar una serie: pesa el alimento en su balanza, lo busca, mueve
una regla hasta los gramos y guarda.

## Objetivos
- Un estudio inicial (sus datos y su objetivo) que calcule calorías y macros del día.
- Una pantalla del día con discos que se llenan: calorías y los tres macros, y lo que falta.
- Registrar alimentos por gramos, con los macros calculados al instante.
- Una lista de alimentos comunes de comida casera, en castellano, que funcione sin internet.
- Agregar a la lista alimentos propios, como productos de marca (un scoop de proteína), copiando su
  etiqueta.
- Pesarse una vez por semana y que la app sugiera ajustar las calorías si el peso no acompaña.
- Todo queda en el teléfono y entra en la copia de seguridad que ya existe.

## No objetivos (por ahora)
- Productos de marca, búsqueda en internet y escáner de códigos de barras (Lucas come casero).
- Recetas (un plato hecho con varios ingredientes, pesado al final).
- Unidades ("1 huevo", "1 taza"): todo se pesa en gramos.
- Vitaminas, minerales, agua, planes de comida.

## Anti-objetivos
- Tener que teclear números para lo de todos los días (solo se teclea el nombre al buscar y la
  etiqueta al crear un alimento).
- Que se sienta como una app de dieta que reta: muestra lo que falta, no "te pasaste".
- Que los datos del cuerpo salgan del teléfono.

## Restricciones
- Igual que el resto de la app: HTML, CSS y JS sin compilar, sin librerías, abre sin internet.
- Se guarda en el mismo `localStorage` (`gym.v1`); la copia de seguridad ya exporta todo el estado.
- La lista de alimentos se genera una vez en la computadora y se guarda en `js/alimentos.js`, como
  los dibujos (`npm run alimentos`); el teléfono no calcula nada de eso.

## Enfoques considerados
| Enfoque | A favor | En contra |
|---|---|---|
| **Lista propia en la app** (elegido) | Anda sin internet, nombres de acá, crudo y cocido | Solo alimentos genéricos |
| Búsqueda en Open Food Facts | Millones de productos de marca | Necesita internet; flojo en genéricos; nombres desparejos |
| Escáner de códigos de barras | Rápido para envasados | En el iPhone, desde una app web, necesita una librería grande; Lucas casi no come envasados |

Lucas eligió comida casera (2026-12-17), así que va la lista propia.

## Cómo funciona

### Pestaña "Comida"
Cuarta pestaña en la barra de abajo: Entrenar, Comida, Progreso, Ajustes.
Si todavía no hizo el estudio, la pestaña muestra una invitación a hacerlo.

### Estudio (una pregunta por pantalla, como el registro de series)
1. Sexo: hombre / mujer (la fórmula lo necesita).
2. Edad: rueda, 15 a 80.
3. Altura: regla en cm, 140 a 210.
4. Peso: regla en kg, de a 0,5, 40 a 160.
5. Grasa corporal: regla en %, 5 a 40, con "No sé" (opcional).
6. Tu día fuera del gimnasio: "Sentado casi todo el día" / "De pie o caminando" / "Trabajo físico".
7. Días de entrenamiento por semana: rueda, 0 a 7 (empieza en la cantidad de días de su rutina).
8. Objetivo: "Ganar masa" / "Definir" / "Mantener".
9. Ritmo (solo si gana o define): "Tranquilo" / "Normal" / "Rápido".

Resultado: calorías del día y gramos de proteína, carbohidratos y grasas, con una línea que explica
de dónde salen. Botón "Empezar". Se rehace desde Ajustes → "Tu estudio".

### Cuentas (funciones puras en `js/nutrition.js`, con tests)
- Gasto en reposo: Mifflin-St Jeor (hombre 10·kg + 6,25·cm − 5·edad + 5; mujer igual con − 161).
  Si sabe su grasa: Katch-McArdle (370 + 21,6 · kg magros).
- Actividad: factor = base + 0,05 por día de entrenamiento, con base 1,2 (sentado), 1,35 (de pie),
  1,5 (físico), tope 1,9. Gasto del día = reposo × factor. *(Mi decisión: los factores clásicos
  suelen pasarse; el ajuste semanal corrige.)*
- Objetivo: ganar masa +5 / +10 / +15 % según el ritmo; definir −10 / −20 / −25 %; mantener 0.
- Macros: proteína 2 g/kg al definir y 1,8 g/kg si no; grasas 0,9 g/kg; carbohidratos el resto.
  Si los carbohidratos quedaran por debajo de 50 g, las grasas bajan hasta 0,6 g/kg y los
  carbohidratos nunca bajan de 0.
- Redondeo: calorías a 10; gramos a enteros.
- Calorías del día = cuenta con el peso más reciente + el ajuste acumulado (ver "Ajuste semanal").

### Pantalla del día
- Arriba: "Hoy", con flechas para ver días anteriores (y cargar algo que se olvidó).
- Un disco grande de calorías con "te faltan 640 kcal" adentro, y tres discos chicos de proteína,
  carbohidratos y grasas con "comido / meta" en gramos. Al pasarse, el disco queda lleno y dice
  "Llegaste" con lo de más en gris (sin rojo ni reto).
- Los días van por fecha local del teléfono ('AAAA-MM-DD'); no se puede ir a días futuros.
- Abajo: la lista de lo cargado ese día (nombre, gramos, calorías). Tocar una fila: cambiar gramos o
  borrar.
- Botón grande "Agregar alimento".

### Cargar un alimento
1. Buscador. Vacío, muestra los alimentos usados hace poco (cada uno con sus últimos gramos).
   Busca sin importar tildes ni mayúsculas, por palabras ("pollo coc" encuentra "Pechuga de pollo,
   cocida").
2. Al elegir uno: su nombre, una regla en gramos (de a 1 g, 0 a 1000, empieza en los últimos gramos
   que usó con ese alimento o en 100) y los macros de esa cantidad en vivo. "Guardar".
3. Al final del buscador siempre está "Crear alimento" (con lo que se escribió como nombre). Se
   copian de la etiqueta calorías, proteína, carbohidratos y grasas (lo único que se teclea), eligiendo
   si los valores son "por 100 g" o "por porción de ___ g": las etiquetas de suplementos suelen dar los
   valores por scoop. La app los pasa a 100 g para guardarlos y recuerda la porción: la regla de
   gramos de ese alimento empieza en la porción (por ejemplo, 30 g = 1 scoop) hasta que se use otra
   cantidad.
4. Los alimentos propios aparecen en el buscador junto a los de la lista, marcados como "tuyo".
   Se pueden corregir o borrar desde su pantalla de gramos ("Editar alimento"). Lo ya registrado no
   cambia (cada registro guarda sus valores).

### Lista de alimentos
- Unos 300 alimentos de comida casera: carnes, pollo, pescados, huevos, lácteos, cereales y pastas,
  legumbres, verduras, frutas, aceites, frutos secos, pan y algunos básicos (dulce de leche, mermelada,
  azúcar). Crudo y cocido cuando cambia (arroz, fideos, carnes, legumbres).
- Valores por 100 g de la tabla pública del USDA (SR Legacy, dominio público), archivo
  `FoodData_Central_sr_legacy_food_csv_2018-04.zip`, 6 MB, de fdc.nal.usda.gov. Se baja una vez en la
  computadora; el teléfono solo recibe `js/alimentos.js` (unos 30 KB).
- Del USDA se toman: energía en kcal (nutriente 1008), proteína (1003), grasas (1004) y
  carbohidratos por diferencia (1005).
- `tools/alimentos.mjs` lee esa tabla y una lista escrita a mano (`tools/alimentos-lista.mjs`) que
  dice qué alimento del USDA corresponde a cada nombre de acá. Un test revisa que cada alimento tenga
  valores coherentes (las calorías cerca de 4·P + 4·C + 9·G) y que no haya nombres repetidos.

### Ajuste semanal
- Si pasaron 7 días desde el último peso, la pantalla del día muestra "Pesate esta semana" con la
  regla de kg ("Ahora no" la esconde hasta el día siguiente). Las metas usan siempre el peso más
  reciente (la proteína va por kilo).
- Cambio por semana: recta de mínimos cuadrados sobre los pesos de los últimos 28 días posteriores al
  último ajuste aplicado, en % del peso promedio. Hacen falta al menos 3 pesos que cubran 14 días.
- Lo esperado, en % del peso por semana:

  | Objetivo | Tranquilo | Normal | Rápido |
  |---|---|---|---|
  | Ganar masa | +0,1 a +0,3 | +0,2 a +0,5 | +0,4 a +0,8 |
  | Definir | −0,2 a −0,5 | −0,4 a −0,8 | −0,6 a −1,0 |
  | Mantener | −0,25 a +0,25 | | |

- Si el cambio queda por debajo del rango, la tarjeta ofrece "Subir 150 kcal"; si queda por encima,
  "Bajar 150 kcal" (al definir, bajar más lento de lo esperado es estar por encima). Lo explica en una
  frase ("Hace 3 semanas que subís 0,1 % por semana; para ganar masa a ritmo normal conviene 0,2 a 0,5").
  Lo que se sube o baja va a los carbohidratos. "Aplicar" suma al ajuste acumulado y guarda la fecha
  (los pesos anteriores dejan de contar); "Ahora no" la esconde hasta el próximo peso.

### Datos (dentro de `gym.v1`, sube la versión y migra agregando lo vacío)
```
nutrition: {
  profile: { sex, age, heightCm, weightKg, bodyFat|null, activity, trainingDays, goal, pace, at },
  adjustment: 0, adjustedAt: null,                // kcal sumadas o restadas por el ajuste semanal
  foods: { [id]: { name, kcal, protein, carbs, fat, portion|null } },  // propios, por 100 g; porción en g
  entries: [{ id, date: 'AAAA-MM-DD', at, foodId, name, grams, per100: { kcal, protein, carbs, fat } }],
  weights: [{ date: 'AAAA-MM-DD', kg }],
}
```
Cada registro guarda los valores por 100 g del momento: si la lista cambia o se borra un alimento
creado, lo ya comido no cambia.

## Decisiones mías (corregibles)
- Sin comidas separadas (desayuno, almuerzo…): una sola lista por día, en el orden en que se cargó.
- Los factores de actividad, los porcentajes por ritmo y los gramos por kilo de arriba.
- La regla de gramos va de a 1 g (pesa con balanza, quiere el número exacto).
- La pestaña va segunda, al lado de Entrenar, porque se usa todos los días.
- Peso del estudio y pesos semanales en la misma lista (el del estudio es el primero).
- Espacio: unos 10 registros por día ocupan cerca de 0,5 MB por año; el teléfono deja guardar 5 MB.

## Lo que queda para quien lo construye
- Los íconos de la pestaña y de los discos, siguiendo los que ya hay.
- Los textos exactos de las pantallas, en el mismo tono que el resto de la app.
- Qué 300 alimentos entran, mientras cubran comida casera argentina y vengan crudo y cocido cuando
  importa.

## Cambios al construirlo (2026-12-17)
- La lista tiene 234 alimentos (no 300): son los que existen con ese nombre en el USDA. Quedaron afuera
  los copos de maíz y los ñoquis, que el USDA no tiene como comida casera.
- El peso corporal va de a 0,1 kg (no 0,5), como una balanza de baño: el cambio semanal que se busca es de
  unos 300 g, y redondear a medio kilo lo tapaba.
- La propuesta de ajuste aparece después de registrar el peso de la semana, no antes, para que use el
  peso nuevo.
- La pestaña Comida siempre abre en hoy; las flechas son para completar días anteriores.
- En el estudio no se marca ninguna opción de antemano la primera vez.
- El chequeo "kcal ≈ 4P + 4C + 9G" deja afuera la cerveza, el vino (el alcohol aporta 7 kcal/g) y el
  cacao en polvo (un tercio es fibra): sus valores del USDA son correctos.
