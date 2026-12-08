import { route, json, body, Fail } from '@/lib/http';
import { q, one } from '@/lib/db';
import { adminKey, requireAdmin, safeEqual } from '@/lib/auth';

export const GET = route(async (req) => {
  await requireAdmin();
  const url = new URL(req.url);
  const all = url.searchParams.get('all') === '1';
  const qtext = (url.searchParams.get('q') || '').trim();
  const digits = qtext.replace(/\D/g, '').slice(-9);
  const where = [];
  const args = [];
  if (digits) {
    where.push('phone LIKE ?');
    args.push(`%${digits}%`);
  } else if (qtext) {
    where.push('(name LIKE ? OR category LIKE ? OR kind LIKE ?)');
    args.push(`%${qtext}%`, `%${qtext}%`, `%${qtext}%`);
  }
  const filter = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return json({
    entries: await q(
      `SELECT id, kind, action, name, phone, category, created_at FROM access_logs ${filter}
        ORDER BY created_at DESC, id DESC ${digits || qtext || all ? '' : 'LIMIT 40'}`,
      args,
    ),
    ...(await one('SELECT COUNT(*) AS total FROM access_logs')),
  });
});

/** Clears the access log after the administrator key is confirmed again. */
export const DELETE = route(async (req) => {
  await requireAdmin();
  const { key } = await body(req);
  if (!safeEqual(adminKey(), String(key ?? ''))) throw new Fail('bad_code', 401);
  await q('DELETE FROM access_logs');
  return json({ ok: true });
});
