# IMP-074 — Diseño adaptable, prefijo +591 y zona sin país visible

## Trazabilidad

- Módulos: `MOD-01`, `MOD-02` y `MOD-04`.
- Origen: observaciones de la prueba en teléfonos Android del 29 de diciembre de 2026.
- Migración: ninguna. No cambian contratos ni reglas de la base de datos.
- Estado: implementado en la app 1.2.2. Falta la verificación en un teléfono físico.

## Qué cambia

1. **Íconos.** En Android, `expo-symbols` dibujaba cada ícono con un texto que crecía con la escala de fuente del sistema dentro de una caja fija, y el ícono quedaba recortado. `MaterialGlyph` usa los mismos glifos con tamaño fijo.
2. **Texto.** `AppText` limita la escala de fuente a 1,2 (1,1 en títulos) y reduce levemente los títulos en pantallas angostas.
3. **Etiquetas.** El saludo del inicio de sesión, la grilla de oficios, los accesos de Mi perfil, la barra inferior y el avance de la contratación calculan un tamaño que no corta palabras.
4. **Teléfono.** El registro y Datos personales muestran `+591` fijo y piden 8 dígitos (celulares 6 o 7; fijos 2, 3 o 4). Se sigue guardando el formato internacional de `MOD-01`. Un número guardado con otro formato se conserva mientras no se modifique.
5. **Zona de trabajo.** Se quita el texto «País: Bolivia (BO)». El país se sigue guardando como `BO`.
