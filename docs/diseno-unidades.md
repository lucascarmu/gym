# Comida por unidades

Aprobado el 18/12/2026 («Sí, armalo»).

## Para qué

Pesar todo es incómodo cuando la comida ya viene contada: huevos, frutas, rebanadas de pan,
cucharadas, scoops. Se carga «2 huevos» en vez de buscar la balanza.

## Qué ve la persona

- En la pantalla de pesar, si el alimento se puede contar, arriba aparece un interruptor
  «Gramos | Huevos» (el nombre de la unidad en plural).
- En unidades, discos con la cantidad, de a media unidad (0,5 a 50). Abajo: «= 100 g · 1 huevo = 50 g
  Cambiar». Los números de kcal y macros siguen en vivo.
- «Cambiar» abre una regla para pesar una unidad propia («mi huevo pesa 60 g»). Queda guardado para ese
  alimento. Si es propia, se puede volver a la medida de la tabla.
- La próxima vez abre como la última: si contaste 2 huevos, abre en 2 huevos. Sin historial, un
  alimento contable abre en 1 unidad.
- En la lista del día y en «Lo último que comiste»: «2 huevos · 100 g».
- Alimentos propios cargados «por porción»: se cuentan por porciones.

## Reglas

- Cada registro se sigue guardando en gramos (gramos = cantidad × gramos de una unidad, a 0,1 g). Los
  totales no cambian y los registros viejos siguen como están.
- Un registro con unidades guarda además `unit: {one, many, grams, count}` con la medida de ese momento:
  cambiar después la medida no cambia lo ya comido.
- Las medidas salen de la tabla de porciones del USDA (`food_portion.csv`), elegidas a mano por
  alimento en `tools/alimentos-lista.mjs`. Carnes, arroz, pastas y legumbres siguen solo en gramos.

## Enfoques considerados

- **Medidas del USDA más corrección propia (elegido):** datos con fuente y la persona ajusta a sus
  huevos o fetas.
- Solo medidas fijas: más simple, pero las fetas y chorizos de acá no pesan como allá.
- Que la persona defina todas las unidades: más trabajo para cada alimento.

## Plan

1. Generador: tercer elemento opcional en la lista, `[uno, varios, porción del USDA o gramos]`. Toma
   los gramos de `food_portion.csv` dividiendo por la cantidad, y falla si la porción no existe o es
   ambigua. Test: los alimentos contables tienen `unit` válida.
2. Datos: `unitFor(nutrition, food)`, `setUnitGrams`, `startFor` (con qué abre la pantalla),
   `addEntry`/`updateEntry` con `unit`, `amountText(entry)`. Tests primero.
3. Pantalla de pesar con interruptor, discos y «Cambiar»; lista del día y recientes con el texto nuevo.
4. Prueba en el navegador con tamaño iPhone, revisión y commit en la rama `unidades`.

## Cambios al construirlo

- 100 alimentos se cuentan. Las medidas salen del USDA salvo la rebanada de pan lactal (25 g), porque
  la tabla repite «slice» con dos pesos.
- La hoja de «Cambiar» marca la regla cada 5 g (55, 60, 65) y, si no se mueve la regla, deja la medida
  tal cual.
- Las hojas de abajo ya no se ensanchan con la regla adentro: el texto quedaba cortado a los costados.
