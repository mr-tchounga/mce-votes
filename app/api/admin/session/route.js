import { route, body, limiter, Fail } from '@/lib/http';
import { record } from '@/lib/audit';
import { adminKey, clearCookie, hmac, readCookie, safeEqual, setCookie } from '@/lib/auth';

export const POST = route(async (req) => {
  const { key } = await body(req);
  const limit = await limiter('admin', 10);
  if (!safeEqual(adminKey(), String(key ?? ''))) {
    await limit.hit();
    throw new Fail('bad_code', 401);
  }
  await setCookie('mce_admin', { k: hmac(`admin:${adminKey()}`) });
  await record('admin');
});

export const DELETE = route(async () => {
  const session = await readCookie('mce_admin');
  const signedIn = !!session && session.k === hmac(`admin:${adminKey()}`);
  await clearCookie('mce_admin');
  if (signedIn) await record('admin', { action: 'out' });
});
