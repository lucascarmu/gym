# Comidas guardadas

Aprobado el 18/12/2026 («Sí, armalo así»).

## Para qué

El desayuno casi siempre es igual (4 huevos, media palta, medio pan de hamburguesa, queso y café).
Cargarlo alimento por alimento todos los días es tedioso. Una comida se arma una vez y después se carga
con un toque.

## Qué ve la persona

- En «Agregar alimento», arriba: «Tus comidas», con lo que lleva cada una y sus kcal. Abajo, junto a
  «Crear alimento», el renglón «Nueva comida».
- Nueva comida: nombre y alimentos, que se suman con el mismo buscador y la misma pantalla de cantidad.
  «Guardar y cargar» la guarda y la carga en el día.
- Comida guardada: se ve su lista y se puede cambiar una cantidad, sacar o sumar alimentos. «Cargar
  Desayuno» carga lo que se ve. Esos cambios valen solo para ese día. Si hay cambios, aparece «Guardar
  cambios en Desayuno» para que queden como la nueva versión. Ahí mismo se cambia el nombre o se borra.
- En el día, una comida cargada se ve como un renglón «Desayuno · 610 kcal». Al tocarlo se abre y
  muestra cada alimento, que se edita o borra suelto como siempre. También se puede borrar entera.
- El café se agrega a la lista (USDA, café de filtro), contado por tazas.

## Reglas

- Cada alimento de una comida cargada es un registro normal, con la marca de su comida (`meal: {id,
  name, group}`). Los totales del día no cambian de forma.
- La comida guardada recuerda cada alimento, su cantidad y su unidad. Al cargarla se usan los valores
  actuales del alimento si sigue existiendo; si se borró, los que tenía guardados.
- Dos cargas de la misma comida en el mismo día quedan como dos grupos.

## Enfoques considerados

- **Comida guardada que cambia solo si se pide (elegido):** un desayuno distinto un día no cambia el de
  siempre.
- Que se actualice sola con lo último: más simple, pero un día distinto cambia la comida.
- Guardar como comida lo cargado en el día: obliga a cargar todo suelto la primera vez.

## Cambio respecto de lo propuesto

- Renombrar y borrar una comida se hace en su propia pantalla, no en Ajustes: queda donde se usa.
