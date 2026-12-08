import { one, q } from './db.js';

export const MODES = ['single', 'multiple', 'rating'];
/** Voting accepts ballots from the optional opening time up to, but excluding, the closing time. */
export async function settings() {
  const s = await one('SELECT title, level, mode, is_open, locate, tagline, event_info, starts_at, ends_at, show_ranking, banner_v FROM settings');
  const now = Date.now();
  const enabled = !!s.is_open && (s.ends_at == null || now < s.ends_at);
  const scheduled = enabled && s.starts_at != null && now < s.starts_at;
  return { ...s, accepting: enabled && !scheduled, scheduled, checked_at: now };
}

const on = (v) => (v ? 1 : 0);
/** A category with no own value uses the event default. 0 is a real "off", not "missing". */
const effectiveLocate = (own, fallback) => (own == null ? on(fallback) : on(own));

/** Categories with eff_mode and eff_locate (own or event default), n (nominees), crit_sum, crit_n, ready. */
export async function categories() {
  const cfg = await settings();
  const rows = await q(`SELECT c.*,
      (SELECT COUNT(*) FROM nominees WHERE category_id = c.id) AS n,
      (SELECT COALESCE(SUM(score), 0) FROM criteria WHERE category_id = c.id) AS crit_sum,
      (SELECT COUNT(*) FROM criteria WHERE category_id = c.id) AS crit_n,
      (SELECT COUNT(*) FROM ballots WHERE category_id = c.id) AS ballots
    FROM categories c ORDER BY ord, id`);
  return rows.map((c) => {
    const eff_mode = c.mode || cfg.mode;
    const eff_locate = effectiveLocate(c.locate, cfg.locate);
    return { ...c, eff_mode, eff_locate, ready: c.n > 0 && (eff_mode !== 'rating' || c.crit_sum === 100) };
  });
}
export const category = async (id) => (await categories()).find((c) => c.id === Number(id));

/** What the public may know about a category: never its access code. */
export const publicCategory = (c) => ({
  id: c.id, name: c.name, eff_mode: c.eff_mode, eff_locate: c.eff_locate, n: c.n, ready: c.ready,
  ...(c.eff_mode === 'rating' ? { rate_all: c.rate_all == null ? true : !!c.rate_all } : {}),
});

const scorePresent = (v) => v != null && String(v).trim() !== '';

/**
 * Turns what the voter sent into ballot items.
 * single: exactly one nominee; multiple: one or more.
 * rating: every criterion of each nominee. When `rateAll` is false, nominees may be skipped,
 * but a nominee that is started must still be scored on every criterion.
 * Returns { items } or { error }.
 */
export function ballotItems(mode, nomineeIds, criteria, input, rateAll = true) {
  if (mode === 'rating') {
    const items = [];
    for (const nominee of nomineeIds) {
      const given = criteria.filter((k) => scorePresent(input.scores?.[nominee]?.[k.id]));
      if (!given.length) {
        if (rateAll) return { error: 'bad_scores' };
        continue;
      }
      if (given.length !== criteria.length) return { error: 'bad_scores' };
      for (const k of criteria) {
        const v = input.scores[nominee][k.id];
        const ok = scorePresent(v) && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= k.score;
        if (!ok) return { error: 'bad_scores' };
        items.push([nominee, k.id, Number(v)]);
      }
    }
    return items.length ? { items } : { error: 'bad_scores' };
  }
  const picked = [...new Set((Array.isArray(input.nominees) ? input.nominees : []).map(Number))];
  if (!picked.length || picked.some((id) => !nomineeIds.includes(id)) || (mode === 'single' && picked.length !== 1)) return { error: 'bad_selection' };
  return { items: picked.map((id) => [id, null, null]) };
}

/** A category with no ballots yet has nothing to rank. */
export const MIN_BALLOTS = 1;

/**
 * Per category: votes per nominee (single / multiple) or average out of 100 (rating).
 * `share` is the percentage of ballots that include the nominee, or the average itself in rating mode.
 */
export async function tally() {
  const nominees = await q(`SELECT n.id, n.name, n.photo_v, n.category_id, g.name AS group_name
    FROM nominees n LEFT JOIN vote_groups g ON g.id = n.group_id ORDER BY n.name`);
  const sums = await q('SELECT nominee_id, COUNT(*) AS votes, SUM(score) AS points, COUNT(DISTINCT ballot_id) AS raters FROM ballot_items GROUP BY nominee_id');
  return (await categories()).map((c) => ({
    ...c,
    nominees: nominees.filter((n) => n.category_id === c.id).map((n) => {
      const s = sums.find((x) => x.nominee_id === n.id);
      const rating = c.eff_mode === 'rating';
      // Average over the voters who actually rated this nominee, so a late addition is not penalised.
      const value = !s ? 0 : rating ? Math.round((s.points / s.raters) * 10) / 10 : s.votes;
      const share = rating ? value : c.ballots ? Math.round((value / c.ballots) * 1000) / 10 : 0;
      return { id: n.id, name: n.name, photo_v: n.photo_v, group_name: n.group_name, value, share };
    }).sort((a, b) => b.value - a.value),
  }));
}
