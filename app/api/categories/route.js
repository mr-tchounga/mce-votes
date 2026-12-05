import { route, json } from '@/lib/http';
import { isUnlocked } from '@/lib/auth';
import { categories, publicCategory, settings } from '@/lib/votes';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const list = [];
  for (const c of await categories()) list.push({ ...publicCategory(c), locked: !(await isUnlocked(c)) });
  return json({ settings: await settings(), categories: list });
});
