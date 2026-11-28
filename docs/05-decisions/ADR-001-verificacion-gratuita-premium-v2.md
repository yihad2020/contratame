# ADR-001 — Verificación gratuita y Premium en la versión 2

**Estado:** Aprobada
**Fecha:** 2026-11-19

## Contexto

La documentación anterior separaba la aprobación gratuita de una certificación pagada de Bs 50 por 12 meses. Esa interpretación ya no representa el modelo de negocio definido para Contrátame!.

## Decisión

1. Cualquier persona puede registrarse y preparar un perfil profesional.
2. Un administrador revisa el perfil y su aprobación/verificación es gratuita.
3. Solo los perfiles aprobados pueden aparecer públicamente.
4. Premium será opcional, costará Bs 50 mensuales y se implementará en una segunda versión.
5. Premium no concede aprobación, verificación, reputación ni ventajas sobre reportes o moderación.
6. Cliente y profesional acuerdan y pagan el servicio directamente. Contrátame! no procesa ese dinero ni retiene comisiones.

## Consecuencias

- La versión 1 no necesita pasarela de pago.
- La implementación histórica de `certification_memberships` queda como legado y deberá retirarse o migrarse antes de producción.
- La versión 2 requerirá requisitos, migraciones y pruebas nuevas para planes, suscripciones y eventos de facturación.
- El mecanismo de facturación deberá verificarse en el backend y cumplir las políticas del canal de distribución.
- Los beneficios Premium, cancelaciones, períodos de gracia y conciliación permanecen pendientes de definición.

## Implementación

- `IMP-025` (2026-11-20) aplica esta decisión: la aprobación administrativa del perfil laboral es la verificación gratuita del trabajador, sin precio ni vencimiento.
- La insignia pública es «Trabajador verificado» y se deriva de `worker_profiles.approval_status = 'approved'` con cuenta activa mediante `public.get_public_worker_verifications(uuid[])`.
- La migración `20261120010000_free_worker_verification.sql` revoca el acceso de clientes a las RPC heredadas de MOD-13, bloquea nuevas filas en `certification_memberships` y conserva temporalmente el historial, sin eliminar tablas ni datos.
- Premium sigue diferido a la versión 2 (Bs 50 mensuales) y nunca concede verificación.
