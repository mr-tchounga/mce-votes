import { route, json, Fail } from '@/lib/http';
import { q, one } from '@/lib/db';
import { accessUser } from '@/lib/auth';

const PER_PAGE = 30;

// Jury and representatives see who voted. This query never touches ballot_items.
export const GET = route(async (req) => {
  if (!(await accessUser())) throw new Fail('expired', 401);
  const p = new URL(req.url).searchParams;
  const where = [], args = [];
  if (Number(p.get('group'))) { where.push('b.group_id = ?'); args.push(Number(p.get('group'))); }
  if (p.get('q')) {
    const s = `%${p.get('q').slice(0, 80)}%`;
    where.push('(b.phone LIKE ? OR b.first_name LIKE ? OR b.last_name LIKE ?)');
    args.push(s, s, s);
  }
  const base = `FROM ballots b JOIN vote_groups g ON g.id = b.group_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    GROUP BY b.phone, b.group_id, g.name`;
  const { total } = await one(`SELECT COUNT(*) AS total FROM (SELECT 1 ${base})`, args);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(p.get('page')) || 1));
  return json({
    voters: await q(`SELECT b.phone, b.group_id, g.name AS group_name, MAX(b.first_name) AS first_name, MAX(b.last_name) AS last_name,
      COUNT(*) AS cats, MAX(b.created_at) AS last_at ${base} ORDER BY last_at DESC LIMIT ? OFFSET ?`, [...args, PER_PAGE, (page - 1) * PER_PAGE]),
    page, pages, total,
    groups: await q('SELECT id, name FROM vote_groups ORDER BY name'),
    categories: (await one('SELECT COUNT(*) AS n FROM categories')).n,
  });
});
