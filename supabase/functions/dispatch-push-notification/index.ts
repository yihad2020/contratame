import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

import { PUSH_NOTIFICATION_TYPES } from './push-types.ts';

type WebhookPayload = {
  type?: unknown;
  table?: unknown;
  schema?: unknown;
  record?: { id?: unknown } | null;
};

type ExpoTicket = {
  status?: unknown;
  id?: unknown;
  message?: unknown;
  details?: { error?: unknown } | null;
};

const ALLOWED_TYPES = new Set<string>(PUSH_NOTIFICATION_TYPES);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

async function sameSecret(left: string, right: string) {
  if (!left || !right) return false;
  const encoder = new TextEncoder();
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(left)),
    crypto.subtle.digest('SHA-256', encoder.encode(right)),
  ]);
  const leftBytes = new Uint8Array(leftHash);
  const rightBytes = new Uint8Array(rightHash);
  return leftBytes.every((value, index) => value === rightBytes[index]);
}

async function authorized(request: Request, expectedSecrets: string[]) {
  const supplied = [
    request.headers.get('x-push-webhook-secret') ?? '',
    request.headers.get('apikey') ?? '',
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '',
  ].filter(Boolean);

  for (const candidate of expectedSecrets.filter((secret) => secret.length >= 32)) {
    for (const value of supplied) {
      if (await sameSecret(value, candidate)) return true;
    }
  }
  return false;
}

function managedSecretKeys() {
  const keys = [Deno.env.get('SUPABASE_SECRET_KEY') ?? ''];
  const serialized = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (!serialized) return keys;
  try {
    const named = JSON.parse(serialized) as Record<string, unknown>;
    for (const value of Object.values(named)) {
      if (typeof value === 'string') keys.push(value);
    }
  } catch {
    console.error('push_secret_key_configuration_invalid');
  }
  return keys;
}

function configuredLogoUrl() {
  const raw = (Deno.env.get('PUSH_NOTIFICATION_LOGO_URL') ?? '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function channelForType(type: string) {
  if (type === 'message_received') return 'messages';
  if (type === 'platform_announcement') return 'news';
  return 'service_updates';
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const webhookSecret = Deno.env.get('PUSH_WEBHOOK_SECRET') ?? '';
  if (!await authorized(request, [webhookSecret, serviceRoleKey, ...managedSecretKeys()])) {
    return json(401, { error: 'unauthorized' });
  }

  let payload: WebhookPayload;
  try {
    payload = await request.json() as WebhookPayload;
  } catch {
    return json(400, { error: 'invalid_json' });
  }

  const notificationId = payload.record?.id;
  if (payload.type !== 'INSERT' || payload.schema !== 'public' || payload.table !== 'notifications'
      || typeof notificationId !== 'string' || !UUID_PATTERN.test(notificationId)) {
    return json(202, { skipped: true });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKeyForData = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKeyForData) return json(500, { error: 'server_not_configured' });

  const supabase = createClient(supabaseUrl, serviceRoleKeyForData, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: notification, error: notificationError } = await supabase
    .from('notifications')
    .select('id,profile_id,type,title,body')
    .eq('id', notificationId)
    .maybeSingle();

  if (notificationError) {
    console.error('push_notification_lookup_failed', { notificationId, code: notificationError.code });
    return json(500, { error: 'notification_lookup_failed' });
  }
  if (!notification || !ALLOWED_TYPES.has(notification.type)) return json(202, { skipped: true });

  const { data: tokens, error: tokenError } = await supabase
    .from('device_push_tokens')
    .select('id,token')
    .eq('profile_id', notification.profile_id)
    .is('revoked_at', null);

  if (tokenError) {
    console.error('push_token_lookup_failed', { notificationId, code: tokenError.code });
    return json(500, { error: 'token_lookup_failed' });
  }
  if (!tokens?.length) return json(200, { delivered: 0, reason: 'no_active_devices' });

  const channelId = channelForType(notification.type);
  const logoUrl = configuredLogoUrl();
  let accepted = 0;
  const invalidTokenIds: string[] = [];

  for (const tokenChunk of chunks(tokens, 100)) {
    const messages = tokenChunk.map(({ token }) => ({
      to: token,
      title: notification.title,
      body: notification.body,
      sound: 'default',
      priority: notification.type === 'message_received' ? 'high' : 'default',
      channelId,
      ...(logoUrl ? { richContent: { image: logoUrl } } : {}),
      data: { notificationId: notification.id },
    }));

    let response: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'accept-encoding': 'gzip, deflate',
          'content-type': 'application/json',
        },
        body: JSON.stringify(messages),
      });
      if (response.ok || (response.status !== 429 && response.status < 500)) break;
      await new Promise((resolve) => setTimeout(resolve, 250 * (2 ** attempt)));
    }

    if (!response?.ok) {
      console.error('expo_push_request_failed', { notificationId, status: response?.status ?? 0 });
      return json(502, { error: 'push_provider_unavailable' });
    }

    const result = await response.json() as { data?: ExpoTicket[] };
    const tickets = Array.isArray(result.data) ? result.data : [];
    tickets.forEach((ticket, index) => {
      if (ticket.status === 'ok') accepted += 1;
      if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
        const tokenId = tokenChunk[index]?.id;
        if (tokenId) invalidTokenIds.push(tokenId);
      }
    });
  }

  if (invalidTokenIds.length) {
    const { error } = await supabase
      .from('device_push_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .in('id', invalidTokenIds);
    if (error) console.error('push_token_revocation_failed', { count: invalidTokenIds.length, code: error.code });
  }

  console.log('push_dispatch_complete', {
    notificationId,
    devices: tokens.length,
    accepted,
    revoked: invalidTokenIds.length,
  });
  return json(200, { delivered: accepted, revoked: invalidTokenIds.length });
});
