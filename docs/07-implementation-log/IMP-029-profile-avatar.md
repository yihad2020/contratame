# IMP-029 — Foto de perfil y foto en el registro

- Fecha: 2026-11-21
- Fase: 4 de 7
- Requisitos: RF-151..RF-157, RNF-091..RNF-092
- Pruebas: TEST-580..TEST-614

## Cambios

- Migración `supabase/migrations/20261121040000_profile_avatars.sql` y prueba `supabase/tests/database/profile_avatars.test.sql` (plan 29). `review_identity_choice.test.sql` ahora espera siete claves por reseña.
- Móvil: módulo `src/modules/avatar/`; avatar en Inicio, Mi perfil (editor dentro de «Información personal»), Explorar, perfil público y reseñas con nombre; foto opcional en el registro con subida diferida.

## Decisiones conservadoras

- Objetos inmutables con nombre aleatorio: evita cachés obsoletas y condiciones de carrera; el anterior se borra solo después de que la ruta nueva quedó guardada.
- La implementación inicial limitó los avatares de clientes a reseñas con nombre. IMP-037 amplía la lectura únicamente a la contraparte autorizada de solicitudes, trabajos y conversaciones existentes; los clientes no se vuelven públicos.
- La foto del registro nunca se sube sin sesión; si la subida diferida falla, se mantienen las iniciales y se puede agregar desde Mi perfil.

## Validación

- Móvil: typecheck, lint (0 errores, 1 advertencia previa) y Jest pasan.
- Base de datos: NO EJECUTADA (sin Supabase CLI ni Docker).
