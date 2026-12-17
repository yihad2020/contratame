# IMP-058 — Recuperación y cambio de contraseña

**Fecha:** 2026-12-15

**Módulo:** `MOD-01`

**Requisitos:** `RF-193..RF-195`, `RNF-113`

## Objetivo

Completar la administración básica de credenciales sin crear un sistema paralelo a Supabase Auth: solicitud de recuperación desde el login, recepción segura del enlace en Android, establecimiento de una contraseña nueva y cambio desde una sesión activa.

## Implementación

- Pantalla «¿Olvidaste tu contraseña?» con respuesta no enumerable.
- URL nativa `contratame://reset-password` y manejo del evento `PASSWORD_RECOVERY`.
- Formulario de contraseña nueva con validación compartida.
- Cierre de la sesión temporal, acceso recordado y biometría después de recuperar la cuenta; el usuario vuelve a autenticarse con la clave nueva.
- Opción «Cambiar contraseña» en Mi perfil para cuentas autenticadas.
- Servicio aislado sobre `resetPasswordForEmail` y `updateUser`; sin almacenar la contraseña ni agregar dependencias.

## Base de datos y seguridad

No hay migración. Las credenciales permanecen exclusivamente en Supabase Auth. La aplicación usa la clave publicable existente y requiere que `contratame://reset-password` figure en las URL de redirección permitidas del proyecto. El mensaje posterior al envío no revela si el correo pertenece a una cuenta.

## Validación

- TypeScript estricto: aprobado.
- ESLint de archivos modificados: aprobado.
- Jest dirigido: validación, URL nativa, servicio y ciclo de autenticación aprobados.
- Android/Supabase remoto: pendiente hasta configurar la URL y probar un correo real.
