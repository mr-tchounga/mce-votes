import { route, json } from '@/lib/http';
import { q, one } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { categories } from '@/lib/votes';

// single / multiple: number of votes per nominee. rating: average total (/100) per nominee.
export const GET = route(async () => {
  await requireAdmin();
  const nominees = await q('SELECT id, name, category_id FROM nominees ORDER BY name');
  const sums = await q('SELECT nominee_id, COUNT(*) AS votes, SUM(score) AS points, COUNT(DISTINCT ballot_id) AS raters FROM ballot_items GROUP BY nominee_id');
  const cats = (await categories()).map((c) => ({
    id: c.id, name: c.name, is_private: c.is_private, eff_mode: c.eff_mode, ballots: c.ballots,
    nominees: nominees.filter((n) => n.category_id === c.id).map((n) => {
      const s = sums.find((x) => x.nominee_id === n.id);
      // Average over the voters who actually rated this nominee, so a late addition is not penalised.
      const value = !s ? 0 : c.eff_mode === 'rating' ? Math.round((s.points / s.raters) * 10) / 10 : s.votes;
      return { id: n.id, name: n.name, value };
    }).sort((a, b) => b.value - a.value),
  }));
  return json({
    categories: cats,
    latest: await q(`SELECT x.id, x.phone, x.lat, x.lng, x.accuracy, c.name AS category FROM ballots x
      JOIN categories c ON c.id = x.category_id ORDER BY x.id DESC LIMIT 15`),
    ...(await one('SELECT COUNT(*) AS votes, COUNT(DISTINCT phone) AS voters FROM ballots')),
  });
});
