-- IMP-060 / RF-184 — Segunda versión de los documentos legales del piloto.
-- El contenido sigue marcado como borrador hasta revisión profesional, pero
-- reemplaza los valores visibles pendientes y activa la reaceptación en la app.

insert into public.legal_document_versions (document, version, effective_date, is_draft)
values
  ('terms', '2026-12-18-borrador-2', date '2026-12-18', true),
  ('privacy', '2026-12-18-borrador-2', date '2026-12-18', true)
on conflict (document, version) do nothing;
