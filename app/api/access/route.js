import { route, json, body, limiter, Fail } from '@/lib/http';
import { one } from '@/lib/db';
import { accessUser, clearCookie, hmac, normalizeCode, setCookie } from '@/lib/auth';

export const GET = route(async () => json({ user: await accessUser() }));

export const POST = route(async (req) => {
  const { code } = await body(req);
  const limit = await limiter('access', 10);
  const hash = hmac(`code:${normalizeCode(code)}`);
  const p = await one('SELECT id FROM people WHERE code_hash = ?', [hash]);
  if (!p) {
    await limit.hit();
    throw new Fail('bad_code', 401);
  }
  await setCookie('mce_access', { id: p.id, k: hmac(`access:${hash}`) });
});

export const DELETE = route(async () => { await clearCookie('mce_access'); });
