# IMP-036 — Ícono de aplicación con zona segura

- Fecha: 2026-11-22
- Módulo: `MOD-01` (identidad y acceso)
- Alcance: configuración visual del ícono móvil; sin cambios de lógica, rutas, autenticación ni Supabase.

## Cambios

- Se redujo y centró el oso de Contrátame! dentro de una zona segura amplia para evitar recortes en las máscaras de íconos de Android.
- El primer plano adaptativo conserva transparencia y deja margen alrededor de orejas, manos, teléfono y torso.
- El fondo del ícono adaptativo cambió a blanco (`#FFFFFF`).
- El ícono cuadrado de respaldo también utiliza fondo blanco y el oso completo sin acercamiento excesivo.

## Validación

- Ambos recursos permanecen en formato PNG cuadrado de alta resolución (1254 × 1254 píxeles).
- La configuración pública de Expo resuelve el ícono general y el primer plano adaptativo desde los recursos actualizados.
- Falta confirmar visualmente las distintas máscaras del lanzador en un dispositivo Android después del próximo build.
