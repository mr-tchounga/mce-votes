import { one, q } from './db.js';

export const MODES = ['single', 'multiple', 'rating'];
export const settings = () => one('SELECT title, level, mode, is_open, locate FROM settings');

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
export const publicCategory = (c) => ({ id: c.id, name: c.name, eff_mode: c.eff_mode, eff_locate: c.eff_locate, n: c.n, ready: c.ready });

/**
 * Turns what the voter sent into ballot items.
 * single: exactly one nominee; multiple: one or more; rating: every nominee on every criterion.
 * Returns { items } or { error }.
 */
export function ballotItems(mode, nomineeIds, criteria, input) {
  if (mode === 'rating') {
    const items = [];
    for (const nominee of nomineeIds) {
      for (const k of criteria) {
        const v = input.scores?.[nominee]?.[k.id];
        const ok = (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isInteger(Number(v)) && v >= 0 && v <= k.score;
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
