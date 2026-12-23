-- IMP-063 / RF-184 — Publica los documentos legales vigentes y retira las
-- etiquetas visibles de prueba o borrador. La nueva versión exige aceptación
-- explícita y queda registrada de manera inmutable por el flujo existente.

insert into public.legal_document_versions (document, version, effective_date, is_draft)
values
  ('terms', '2026-12-19', date '2026-12-19', false),
  ('privacy', '2026-12-19', date '2026-12-19', false)
on conflict (document, version) do nothing;
