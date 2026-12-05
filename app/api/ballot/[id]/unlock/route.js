import { route, body, limiter, Fail } from '@/lib/http';
import { normalizeCode, readCookie, safeEqual, setCookie, unlockStamp } from '@/lib/auth';
import { category } from '@/lib/votes';

export const POST = route(async (req, { params }) => {
  const { code } = await body(req);
  const c = await category((await params).id);
  if (!c?.is_private) throw new Fail('not_ready', 404);
  // Only wrong codes count, so a hall sharing one network is not blocked by correct entries.
  const limit = await limiter(`unlock:${c.id}`, 10);
  if (!safeEqual(c.access_code, normalizeCode(code))) {
    await limit.hit();
    throw new Fail('bad_code', 401);
  }
  const cats = (await readCookie('mce_unlock'))?.cats || {};
  await setCookie('mce_unlock', { cats: { ...cats, [c.id]: unlockStamp(c) } });
});
