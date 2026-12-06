# IMP-042 — Catálogo visual de trabajadores de demostración

- Fecha: 2026-11-23
- Módulos: `MOD-01`, `MOD-02`, `MOD-04`, `MOD-05`
- Base de datos: datos de demostración, sin cambios de esquema

## Implementación

- Semilla idempotente y separada de las migraciones productivas para 12 trabajadores ficticios.
- Distribución limitada a las cinco categorías con banner: Electricidad, Plomería, Carpintería, Construcción y Limpieza.
- Cada perfil incluye nombre ficticio, biografía, experiencia, servicio, descripción, modalidad de precio, zona pública, radio y disponibilidad semanal.
- Los perfiles están activos, aprobados y verificados mediante la misma regla gratuita utilizada por trabajadores reales.
- Doce retratos ficticios generados como recursos de demostración, optimizados a JPEG de 512 × 512 y almacenados en el bucket privado `avatars`.
- La semilla no contiene claves reales ni modifica usuarios existentes. La contraseña temporal se suministra únicamente al ejecutar la semilla y puede rotarse después de cargar los avatares.

## Validación

- La RPC `search_marketplace_workers` devuelve los 12 perfiles de demostración para un cliente activo.
- Los 12 perfiles tienen un objeto privado de avatar vinculado.
- Distribución verificada: Electricidad 3, Plomería 2, Carpintería 3, Construcción 2 y Limpieza 2.
- La semilla se ejecutó dos veces sin duplicar perfiles.
- Las contraseñas temporales de los 12 perfiles se rotaron a valores aleatorios desconocidos después de cargar los avatares; los perfiles sirven como catálogo y no como cuentas compartidas de acceso.
