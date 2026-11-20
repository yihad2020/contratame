# ADR-002 — Reseñas con nombre o anónimas

**Estado:** Aprobada
**Fecha:** 2026-11-20

## Contexto

Hasta IMP-026 la reputación pública mostraba calificación, comentario y fecha, sin ninguna identidad del cliente (RNF-051 original). El producto requiere que el cliente elija entre mostrar su nombre o publicar como anónimo.

## Decisión

1. `public.reviews.is_anonymous boolean not null default false`.
2. El nombre público se calcula en PostgreSQL: nombre + inicial del apellido («Miguel R.»). Anónima → «Usuario anónimo». Nunca se devuelven identificadores, apellido completo, contacto ni avatar.
3. Las reseñas existentes quedan **con nombre** por decisión del propietario del producto. Sus autores no eligieron esta opción; el cambio se documenta en la migración, en esta ADR y en la enmienda de RNF-051.
4. Para reseñas anónimas el trabajador no recibe la reseña desde el booking ni un destino de notificación al booking, porque ese vínculo revelaría al cliente (enmienda de RF-080).
5. La identidad interna solo se consulta con `get_admin_review_identity`, restringida a administradores activos.
6. No se agregan reseñas de trabajador a cliente.

## Consecuencias

- Las reseñas anónimas siguen contando en el promedio y en la cantidad.
- Riesgo residual de inferencia por fecha o contenido en trabajadores con poco volumen; se mitiga truncando la fecha anónima al día.
- La migración recrea `create_booking_review` y `get_my_booking_review` (cambio de firma) y actualiza las pruebas pgTAP que referenciaban la firma anterior.
