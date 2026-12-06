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
  if (!cfg.accepting || !c.ready) throw new Fail('not_ready', 409);
  return json({
    settings: cfg,
    category: publicCategory(c),
    nominees: await q('SELECT id, name, photo_v FROM nominees WHERE category_id = ? ORDER BY name', [c.id]),
    criteria: c.eff_mode === 'rating' ? await q('SELECT id, name, score FROM criteria WHERE category_id = ? ORDER BY id', [c.id]) : [],
    groups: await q('SELECT id, name FROM vote_groups ORDER BY name'),
  });
});
