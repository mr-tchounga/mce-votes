import { route, body, limiter, Fail } from '@/lib/http';
import { adminKey, clearCookie, hmac, safeEqual, setCookie } from '@/lib/auth';

export const POST = route(async (req) => {
  const { key } = await body(req);
  const limit = await limiter('admin', 10);
  if (!safeEqual(adminKey(), String(key ?? ''))) {
    await limit.hit();
    throw new Fail('bad_code', 401);
  }
  await setCookie('mce_admin', { k: hmac(`admin:${adminKey()}`) });
});

export const DELETE = route(async () => { await clearCookie('mce_admin'); });
