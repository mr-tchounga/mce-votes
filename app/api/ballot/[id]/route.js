import { route, json, Fail } from '@/lib/http';
import { q } from '@/lib/db';
import { isUnlocked } from '@/lib/auth';
import { category, publicCategory, settings } from '@/lib/votes';

export const GET = route(async (_req, { params }) => {
  const c = await category((await params).id);
  if (!c) throw new Fail('not_ready', 404);
  const cfg = await settings();
  // A locked category reveals nothing but its name: no nominees, no criteria.
  if (!(await isUnlocked(c))) return json({ locked: true, category: { id: c.id, name: c.name } });
  if (cfg.scheduled) throw new Fail('not_started', 409);
  if (!cfg.accepting || !c.ready) throw new Fail('not_ready', 409);
  return json({
    settings: cfg,
    category: publicCategory(c),
    nominees: await q(`SELECT n.id, n.name, n.photo_v, n.years, n.roles, n.about, g.name AS group_name FROM nominees n
      LEFT JOIN vote_groups g ON g.id = n.group_id WHERE n.category_id = ? ORDER BY n.name`, [c.id]),
    criteria: c.eff_mode === 'rating' ? await q('SELECT id, name, score FROM criteria WHERE category_id = ? ORDER BY sort_order, id', [c.id]) : [],
    groups: await q('SELECT id, name FROM vote_groups ORDER BY name'),
  });
});
