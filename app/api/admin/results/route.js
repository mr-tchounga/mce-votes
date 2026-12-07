import { route, json } from '@/lib/http';
import { q, one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { tally } from '@/lib/votes';

// single / multiple: number of votes per nominee. rating: average total (/100) per nominee.
export const GET = route(async (req) => {
  await requireAdmin();
  const url = new URL(req.url);
  const digits = (url.searchParams.get('q') || '').replace(/\D/g, '').slice(-9);
  const all = url.searchParams.get('all') === '1';
  const cats = (await tally()).map((c) => ({
    id: c.id, name: c.name, is_private: c.is_private, eff_mode: c.eff_mode, ballots: c.ballots,
    nominees: c.nominees.map(({ id, name, group_name, value }) => ({ id, name, group_name, value })),
  }));
  return json({
    categories: cats,
    // A number search, or an explicit request, lists every match. Otherwise only the newest votes.
    latest: await q(`SELECT x.id, x.phone, x.first_name, x.last_name, x.lat, x.lng, x.accuracy, x.created_at, c.name AS category FROM ballots x
      JOIN categories c ON c.id = x.category_id ${digits ? 'WHERE x.phone LIKE ?' : ''} ORDER BY x.created_at DESC, x.id DESC ${digits || all ? '' : 'LIMIT 15'}`,
      digits ? [`%${digits}%`] : []),
    deleted: (await q(`SELECT d.id, d.phone, d.first_name, d.last_name, d.lat, d.lng, d.accuracy, d.created_at, d.deleted_at, c.name AS category,
      EXISTS(SELECT 1 FROM ballots x WHERE x.phone = d.phone AND x.category_id = d.category_id) AS taken
      FROM deleted_ballots d LEFT JOIN categories c ON c.id = d.category_id
      ${digits ? 'WHERE d.phone LIKE ?' : ''} ORDER BY d.deleted_at DESC`, digits ? [`%${digits}%`] : []))
      .map((d) => ({ ...d, taken: !!Number(d.taken) })),
    ...(await one('SELECT COUNT(*) AS votes, COUNT(DISTINCT phone) AS voters FROM ballots')),
  });
});
