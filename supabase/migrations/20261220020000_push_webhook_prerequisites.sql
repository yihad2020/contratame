-- MOD-11 / RF-205: asynchronous delivery of canonical notification inserts.
-- pg_net performs the webhook request after commit without blocking the
-- transaction that generated the notification.

create extension if not exists pg_net with schema extensions;
