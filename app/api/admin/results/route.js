import { route, json } from '@/lib/http';
import { q, one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { tally } from '@/lib/votes';

// single / multiple: number of votes per nominee. rating: average total (/100) per nominee.
export const GET = route(async () => {
  await requireAdmin();
  const cats = (await tally()).map((c) => ({
    id: c.id, name: c.name, is_private: c.is_private, eff_mode: c.eff_mode, ballots: c.ballots,
    nominees: c.nominees.map(({ id, name, group_name, value }) => ({ id, name, group_name, value })),
  }));
  return json({
    categories: cats,
    latest: await q(`SELECT x.id, x.phone, x.lat, x.lng, x.accuracy, c.name AS category FROM ballots x
      JOIN categories c ON c.id = x.category_id ORDER BY x.id DESC LIMIT 15`),
    ...(await one('SELECT COUNT(*) AS votes, COUNT(DISTINCT phone) AS voters FROM ballots')),
  });
});
