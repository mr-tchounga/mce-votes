import { route, json, Fail } from '@/lib/http';
import { q, one } from '@/lib/db';
import { accessUser } from '@/lib/auth';

const PER_PAGE = 30;

/** Groups a jury member's choice rows onto the voters of this page. */
function attachChoices(voters, rows) {
  const byVoter = new Map(voters.map((v) => [`${v.phone}:${v.group_id}`, v]));
  for (const v of voters) v.ballots = [];
  const ballots = new Map();
  for (const r of rows) {
    const voter = byVoter.get(`${r.phone}:${r.group_id}`);
    if (!voter) continue;
    const key = `${r.phone}:${r.group_id}:${r.category_id}`;
    let ballot = ballots.get(key);
    if (!ballot) {
      ballot = { category_id: r.category_id, category: r.category, picks: [] };
      ballots.set(key, ballot);
      voter.ballots.push(ballot);
    }
    let pick = ballot.picks.find((p) => p.nominee === r.nominee);
    if (!pick) {
      pick = { nominee: r.nominee, group_name: r.nominee_group };
      ballot.picks.push(pick);
    }
    if (r.criterion) {
      pick.scores ??= [];
      pick.scores.push({ criterion: r.criterion, score: Number(r.score), max: Number(r.max_score) });
    }
  }
  for (const ballot of ballots.values()) {
    for (const pick of ballot.picks) {
      if (pick.scores) pick.total = pick.scores.reduce((sum, s) => sum + s.score, 0);
    }
  }
}

// Representatives see who voted. The jury also sees what they chose. Neither sees a position.
export const GET = route(async (req) => {
  const user = await accessUser();
  if (!user) throw new Fail('expired', 401);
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
  const voters = await q(`SELECT b.phone, b.group_id, g.name AS group_name, MAX(b.first_name) AS first_name, MAX(b.last_name) AS last_name,
      COUNT(*) AS cats, MAX(b.created_at) AS last_at ${base} ORDER BY last_at DESC LIMIT ? OFFSET ?`, [...args, PER_PAGE, (page - 1) * PER_PAGE]);
  if (user.role === 'jury' && voters.length) {
    const match = voters.map(() => '(b.phone = ? AND b.group_id = ?)').join(' OR ');
    const rows = await q(`SELECT b.phone, b.group_id, b.category_id, c.name AS category, n.name AS nominee, ng.name AS nominee_group,
        k.name AS criterion, k.score AS max_score, i.score
      FROM ballots b
      JOIN categories c ON c.id = b.category_id
      JOIN ballot_items i ON i.ballot_id = b.id
      JOIN nominees n ON n.id = i.nominee_id
      LEFT JOIN vote_groups ng ON ng.id = n.group_id
      LEFT JOIN criteria k ON k.id = i.criterion_id
      WHERE ${match}
      ORDER BY b.id, n.name, k.sort_order, k.id`, voters.flatMap((v) => [v.phone, v.group_id]));
    attachChoices(voters, rows);
  }
  return json({
    voters,
    page, pages, total,
    groups: await q('SELECT id, name FROM vote_groups ORDER BY name'),
    categories: (await one('SELECT COUNT(*) AS n FROM categories')).n,
  });
});
