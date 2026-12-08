import { route, json, body, limiter, Fail } from '@/lib/http';
import { record } from '@/lib/audit';
import { one } from '@/lib/db';
import { ACCESS_TTL, accessUser, clearCookie, hmac, normalizeCode, setCookie } from '@/lib/auth';

export const GET = route(async () => json({ user: await accessUser() }));

export const POST = route(async (req) => {
  const { code } = await body(req);
  const limit = await limiter('access', 10);
  const hash = hmac(`code:${normalizeCode(code)}`);
  const p = await one('SELECT id, name, role FROM people WHERE code_hash = ?', [hash]);
  if (!p || (p.role !== 'chief' && p.role !== 'jury')) {
    await limit.hit();
    throw new Fail('bad_code', 401);
  }
  await setCookie('mce_access', { id: p.id, k: hmac(`access:${hash}`) }, ACCESS_TTL);
  await record(p.role, { name: p.name });
});

export const DELETE = route(async () => {
  const user = await accessUser();
  await clearCookie('mce_access');
  if (user) await record(user.role, { action: 'out', name: user.name });
});
