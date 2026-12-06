import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const projectUrl = process.env.DEMO_SUPABASE_URL;
const anonKey = process.env.DEMO_SUPABASE_ANON_KEY;
const password = process.env.DEMO_WORKER_PASSWORD;
const assetsDir = process.env.DEMO_AVATAR_DIR;

if (!projectUrl || !anonKey || !password || !assetsDir) {
  throw new Error('Missing demo avatar upload environment');
}

const workers = [
  ['mariela-vargas', 1],
  ['jorge-mendoza', 2],
  ['lucia-cabrera', 3],
  ['ruben-suarez', 4],
  ['paola-rojas', 5],
  ['diego-ortiz', 6],
  ['valeria-cespedes', 7],
  ['carlos-vaca', 8],
  ['andrea-flores', 9],
  ['marcos-rivero', 10],
  ['sofia-salazar', 11],
  ['fernando-gutierrez', 12],
];

function id(prefix, number) {
  return `${prefix}000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
}

async function request(path, init = {}) {
  const response = await fetch(`${projectUrl}${path}`, init);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`${response.status} ${path}: ${body.slice(0, 300)}`);
  }
  return body ? JSON.parse(body) : null;
}

for (const [slug, number] of workers) {
  const profileId = id('d1', number);
  const avatarId = id('d5', number);
  const avatarPath = `${profileId}/${avatarId}.jpg`;
  const email = `demo.worker${String(number).padStart(2, '0')}@contratame.invalid`;
  const session = await request('/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const authHeaders = { apikey: anonKey, Authorization: `Bearer ${session.access_token}` };
  const image = await readFile(join(assetsDir, `${slug}.jpg`));
  const upload = await fetch(`${projectUrl}/storage/v1/object/avatars/${avatarPath}`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
    body: image,
  });
  if (!upload.ok && upload.status !== 400) {
    throw new Error(`${upload.status} avatar upload for ${slug}: ${(await upload.text()).slice(0, 300)}`);
  }
  await request('/rest/v1/rpc/set_my_avatar', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_avatar_path: avatarPath }),
  });
  process.stdout.write(`Avatar ready: ${slug}\n`);
}
