import { route, json } from '@/lib/http';
import { q, one } from '@/lib/db';
import { isUnlocked } from '@/lib/auth';
import { categories, publicCategory, settings } from '@/lib/votes';

export const dynamic = 'force-dynamic';

// Everything the welcome and nominees pages need. No vote figures, no codes.
export const GET = route(async () => {
  const list = [], open = [];
  for (const c of await categories()) {
    const locked = !(await isUnlocked(c));
    list.push({ ...publicCategory(c), locked });
    // A private category can show its nominees without letting anyone vote.
    if (!locked || c.noms_public) open.push(c.id);
  }
  const nominees = await q(`SELECT n.id, n.name, n.photo_v, n.category_id, n.years, n.roles, n.about, g.name AS group_name
    FROM nominees n LEFT JOIN vote_groups g ON g.id = n.group_id ORDER BY n.name`);
  return json({
    settings: await settings(),
    categories: list,
    nominees: nominees.filter((n) => open.includes(n.category_id)),
    groups: (await one('SELECT COUNT(*) AS n FROM vote_groups')).n,
  });
});
