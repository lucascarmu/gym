# Gym

App personal para registrar los pesos del gimnasio desde el iPhone. Funciona sin internet
y guarda todo en el teléfono.

## Instalar en el iPhone
1. Abrí https://lucascarmu.github.io/gym/ en **Safari**.
2. Tocá **Compartir** → **Agregar a pantalla de inicio**.
3. Abrila desde el ícono nuevo (desde ahí los datos quedan guardados de forma permanente).

## Copia de seguridad
Ajustes → **Guardar copia** genera un archivo `gym-AAAA-MM-DD.json`. Guardalo en iCloud Drive.
Si cambiás de teléfono o borrás la app, usá **Restaurar copia**.

## Publicar cambios
La app es un sitio estático (sin compilar). Para que el teléfono tome una versión nueva:
1. Subí el número de `VERSION` en `sw.js` (por ejemplo `gym-v1` → `gym-v2`).
2. Publicá los archivos con `git push` (GitHub Pages publica la rama `main` en uno o dos minutos).
3. Abrí la app dos veces: la primera descarga la versión nueva y la segunda la usa.

## Probar en la computadora
```bash
python3 -m http.server 8765
```
y abrí http://localhost:8765.

Tests de la lógica (necesita Node):
```bash
npm test
```
