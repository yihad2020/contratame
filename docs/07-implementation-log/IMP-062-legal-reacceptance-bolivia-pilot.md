# IMP-062 — Política boliviana del piloto y reaceptación legal

- **Fecha:** 2026-12-18
- **Módulos:** `MOD-01`, `MOD-14`
- **Requisitos:** `RF-168..RF-170`, `RF-184`, `RNF-094..RNF-096`, `RNF-099`
- **Migración:** `20261218010000_legal_document_versions_v2.sql`

## Resultado

Se reemplazaron los marcadores visibles de la configuración legal por reglas completas y conservadoras para el piloto académico en Santa Cruz de la Sierra: edad mínima, canal de soporte dentro de la aplicación, conducta, reclamos, tratamiento de datos y conservación. La redacción declara expresamente que el piloto no constituye una empresa registrada ni inventa NIT, domicilio comercial, correo o teléfono.

La versión `2026-12-18-borrador-2` de Términos y Privacidad queda registrada en PostgreSQL como borrador. `LegalAcceptanceGate` consulta las aceptaciones al entrar al área autenticada: una cuenta al día continúa; una cuenta antigua debe leer y aceptar; una falla de consulta mantiene el acceso bloqueado y permite reintentar. La RPC existente conserva hora de servidor, inmutabilidad, identidad derivada de `auth.uid()` e idempotencia.

## Límites

- Los documentos requieren revisión jurídica externa antes de operación comercial.
- No se declara cumplimiento integral ni se reemplaza asesoría jurídica.
- La migración debe aplicarse al proyecto remoto antes de distribuir una compilación con esta versión.

## Validación

- TypeScript y ESLint aprobaron sin errores.
- Jest aprobó 65 suites y 427 pruebas, incluida la configuración sin marcadores, documentos, versión enviada durante el registro, servicio RPC y los tres estados del gate.
- El contrato pgTAP fue actualizado a la segunda versión; su ejecución local queda pendiente porque la pila local no estaba iniciada (`127.0.0.1:54322` rechazó la conexión).
- El `dry-run` remoto confirmó una sola migración pendiente y `20261218010000_legal_document_versions_v2.sql` fue aplicada correctamente al proyecto enlazado `contratame-dev`. La lista remota quedó alineada hasta `20261218010000`.
