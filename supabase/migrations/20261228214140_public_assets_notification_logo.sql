-- MOD-11: public, read-only bucket for static brand assets used by push notifications.
-- The full-color original Contrátame! bear logo is served from here as the
-- notification image (PUSH_NOTIFICATION_LOGO_URL). Public buckets are readable
-- by URL; no INSERT/UPDATE/DELETE policies are granted, so only privileged
-- server-side uploads can change its contents.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('public-assets', 'public-assets', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
