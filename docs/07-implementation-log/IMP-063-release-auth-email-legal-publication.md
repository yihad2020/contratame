# IMP-063 — Actualización Android, Auth y publicación legal

- **Fecha:** 2026-12-19
- **Módulos:** `MOD-01`, `MOD-14`
- **Requisitos:** `RF-003`, `RF-168..RF-170`, `RF-184`, `RF-193..RF-194`, `RNF-099`
- **Migración:** `20261219010000_publish_legal_documents.sql`

## Resultado

La aplicación avanza de `1.0.0 (1)` a `1.1.0 (2)` y conserva `com.contratamebo.app`. La inspección de artefactos históricos identificó dos certificados: las primeras entregas y una build debug usaban la clave debug; las entregas release del 14 y 18 de diciembre usan el certificado estable `c4039cc6c865da8808a7f32e2b211da65b9acf123d520cf0cf4203964cbebdb8`. Android no permite actualizar una instalación firmada con una clave diferente. Por ello las instalaciones debug requieren una desinstalación única; las siguientes entregas deben incrementar `versionCode` y usar siempre la firma release estable.

Supabase Auth remoto dejó de usar `http://localhost:3000`: `site_url` es `contratame://verify-email`, la lista permite `contratame://verify-email` y `contratame://reset-password`, y la contraseña mínima remota coincide con los ocho caracteres documentados. Las plantillas HTML de confirmación y recuperación, con logotipo, textos y botones de Contrátame!, quedaron preparadas en `supabase/templates/`.

La versión legal `2026-12-19` se publica como vigente para Términos y Privacidad. La aceptación permanece versionada, inmutable y obligatoria mediante el gate existente. Se retiraron de la interfaz las etiquetas visibles de prueba, borrador y orden “Predeterminado”; el marketplace usa “Recomendados”.

## Restricción del correo

Supabase rechazó activar las plantillas con `entitlement_required`: en el plan Free el proveedor de correo predeterminado no permite modificar plantillas ni retirar el remitente de Supabase. Para completar el cambio visual y del remitente se debe configurar un SMTP propio; los archivos están listos y no contienen secretos. No se inventaron credenciales ni se expusieron claves.

## Validación

- `supabase config validate`: configuración válida, sin advertencias.
- `supabase config diff`: solo se aplicaron tres cambios Auth revisados (URL base, allow-list y contraseña mínima).
- pgTAP completo en Docker local: 27 archivos y 1.159 aserciones aprobadas, incluida la publicación legal.
- Migración aplicada y confirmada en el proyecto remoto hasta `20261219010000`.
- TypeScript y ESLint móvil: aprobados.
- Jest móvil: 65 suites y 427 pruebas aprobadas.
- APK release ARM64 generado como `Contratame-1.1.0-build2-auth-fix-arm64.apk`.
- Paquete inspeccionado: `com.contratamebo.app`, `versionCode 2`, `versionName 1.1.0`, SDK mínimo 24 y SDK objetivo 36.
- Firma APK v2 válida y certificado release estable SHA-256 `c4039cc6c865da8808a7f32e2b211da65b9acf123d520cf0cf4203964cbebdb8`.
- El manifiesto release no contiene `android:debuggable` y el bundle autónomo `assets/index.android.bundle` está incluido.
- SHA-256 del APK: `485541CAA2C2DCEA0A013D220D9D0DBD98567E2FA1B01357215774E211FF76E6`.
- Prueba manual pendiente: entrega real del correo y apertura del enlace en Android.
