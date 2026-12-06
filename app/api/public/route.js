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
    if (!locked) open.push(c.id);
  }
  const nominees = await q('SELECT id, name, photo_v, category_id FROM nominees ORDER BY name');
  return json({
    settings: await settings(),
    categories: list,
    nominees: nominees.filter((n) => open.includes(n.category_id)),
    groups: (await one('SELECT COUNT(*) AS n FROM vote_groups')).n,
  });
});
