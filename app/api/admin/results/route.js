import { route, json } from '@/lib/http';
import { q, one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { tally } from '@/lib/votes';

// single / multiple: number of votes per nominee. rating: average total (/100) per nominee.
export const GET = route(async (req) => {
  await requireAdmin();
  const digits = (new URL(req.url).searchParams.get('q') || '').replace(/\D/g, '').slice(-9);
  const cats = (await tally()).map((c) => ({
    id: c.id, name: c.name, is_private: c.is_private, eff_mode: c.eff_mode, ballots: c.ballots,
    nominees: c.nominees.map(({ id, name, group_name, value }) => ({ id, name, group_name, value })),
  }));
  return json({
    categories: cats,
    // A number search lists every match. Otherwise only the newest votes, so the page stays short.
    latest: await q(`SELECT x.id, x.phone, x.first_name, x.last_name, x.lat, x.lng, x.accuracy, c.name AS category FROM ballots x
      JOIN categories c ON c.id = x.category_id ${digits ? 'WHERE x.phone LIKE ?' : ''} ORDER BY x.id DESC ${digits ? '' : 'LIMIT 15'}`,
      digits ? [`%${digits}%`] : []),
    ...(await one('SELECT COUNT(*) AS votes, COUNT(DISTINCT phone) AS voters FROM ballots')),
  });
});
