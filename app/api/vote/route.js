import { route, body, limiter, Fail } from '@/lib/http';
import { record } from '@/lib/audit';
import { getDb, q, one } from '@/lib/db';
import { isUnlocked } from '@/lib/auth';
import { ballotItems, category, settings } from '@/lib/votes';

export const POST = route(async (req) => {
  const b = await body(req);
  const limit = await limiter('vote', 20);
  await limit.hit();
  const cfg = await settings();
  if (!cfg.accepting) throw new Fail(cfg.scheduled ? 'not_started' : 'closed', 403);

  const c = await category(b.category_id);
  if (!c || !c.ready || !(await isUnlocked(c))) throw new Fail('not_ready', 403);

  const first = String(b.first_name ?? '').trim(), last = String(b.last_name ?? '').trim();
  if (!first || !last || first.length > 80 || last.length > 80) throw new Fail('name_required');
  const phone = String(b.phone ?? '').replace(/[\s.-]/g, '');
  if (!/^(\+?237)?[26]\d{8}$/.test(phone)) throw new Fail('bad_phone');
  const group = await one('SELECT id FROM vote_groups WHERE id = ?', [Number(b.group_id) || 0]);
  if (!group) throw new Fail('bad_group');
  let lat = null, lng = null, accuracy = null;
  if (c.eff_locate) {
    ({ lat, lng, accuracy } = b);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Fail('geo_required');
  }

  const nominees = (await q('SELECT id FROM nominees WHERE category_id = ?', [c.id])).map((n) => n.id);
  const criteria = c.eff_mode === 'rating' ? await q('SELECT id, score FROM criteria WHERE category_id = ? ORDER BY sort_order, id', [c.id]) : [];
  const { items, error } = ballotItems(c.eff_mode, nominees, criteria, b, c.eff_mode !== 'rating' || !!c.rate_all);
  if (error) throw new Fail(error);

  const short = phone.slice(-9);
  // One atomic batch: the ballot and its items are saved together or not at all.
  try {
    await (await getDb()).batch([
      { sql: 'INSERT INTO ballots (phone, first_name, last_name, category_id, group_id, lat, lng, accuracy, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        args: [short, first, last, c.id, group.id, lat, lng, Number.isFinite(accuracy) && accuracy >= 0 ? Math.round(accuracy) : null, Date.now()] },
      ...items.map((item) => ({
        sql: 'INSERT INTO ballot_items (ballot_id, nominee_id, criterion_id, score) VALUES ((SELECT id FROM ballots WHERE phone = ? AND category_id = ?), ?, ?, ?)',
        args: [short, c.id, ...item],
      })),
    ], 'write');
  } catch (e) {
    if (/UNIQUE/i.test(e.message)) throw new Fail('dup', 409);
    throw e;
  }
  await record('vote', { name: `${first} ${last}`, phone: short, category: c.name });
});
