import { route, json } from '@/lib/http';
import { isUnlocked } from '@/lib/auth';
import { MIN_BALLOTS, settings, tally } from '@/lib/votes';

export const dynamic = 'force-dynamic';

// Public ranking, only when the admin publishes it. Sends positions and percentages, never vote counts.
export const GET = route(async () => {
  if (!(await settings()).show_ranking) return json({ enabled: false });
  const list = [];
  for (const c of await tally()) {
    const base = { id: c.id, name: c.name, eff_mode: c.eff_mode };
    // A private category hides its ranking unless the admin publishes that ranking, or this visitor has the code.
    if (c.is_private && !c.rank_public && !(await isUnlocked(c))) list.push({ ...base, locked: true });
    else if (c.ballots < MIN_BALLOTS) list.push({ ...base, enough: false });
    else list.push({
      ...base, enough: true,
      nominees: c.nominees.map(({ id, name, photo_v, group_name, value, share }) =>
        ({ id, name, photo_v, group_name, share, rank: 1 + c.nominees.filter((o) => o.value > value).length })),
    });
  }
  return json({ enabled: true, categories: list });
});
