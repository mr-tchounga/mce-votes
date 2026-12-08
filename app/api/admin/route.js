import { route, json, body, Fail } from '@/lib/http';
import { getDb, q, one } from '@/lib/db';
import { hmac, newCode, requireAdmin } from '@/lib/auth';
import { MODES, categories, settings } from '@/lib/votes';

export const GET = route(async () => {
  await requireAdmin();
  return json({
    settings: await settings(),
    categories: await categories(),
    criteria: await q('SELECT * FROM criteria ORDER BY category_id, sort_order, id'),
    groups: await q('SELECT * FROM vote_groups ORDER BY name'),
    nominees: await q(`SELECT n.id, n.name, n.photo_v, n.category_id, n.group_id, n.years, n.roles, n.about, c.name AS category, g.name AS group_name
      FROM nominees n JOIN categories c ON c.id = n.category_id
      LEFT JOIN vote_groups g ON g.id = n.group_id ORDER BY c.ord, n.name`),
    people: await q(`SELECT p.id, p.name, p.role, p.group_id, g.name AS group_name, p.code_hash IS NOT NULL AS has_code
      FROM people p LEFT JOIN vote_groups g ON g.id = p.group_id ORDER BY p.name`),
  });
});

/** Empty stays empty. A number of years is optional and stays within a lifetime. */
const yearsOrNull = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 80) throw new Fail('invalid');
  return n;
};
/** One responsibility per line. A leading hyphen is the bullet, not part of the text. */
const roleText = (v) => String(v ?? '').split(/\r?\n/)
  .map((s) => s.replace(/^\s*[-•–—]\s*/, '').trim()).filter(Boolean).slice(0, 12).map((s) => s.slice(0, 120)).join('\n');
const note = (v, max) => String(v ?? '').trim().slice(0, max);
const dateOrNull = (v, fallback) => {
  if (v === undefined) return fallback;
  if (v === null || v === '') return null;
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) throw new Fail('invalid');
  const ms = Number(v);
  if (!Number.isSafeInteger(ms) || Math.abs(ms) > 8.64e15) throw new Fail('invalid');
  return ms;
};
const name = (v, max = 150) => {
  const s = String(v ?? '').trim();
  if (!s || s.length > max) throw new Fail('name_required');
  return s;
};
const modeOrNull = (v) => {
  if (!v) return null;
  if (!MODES.includes(v)) throw new Fail('invalid');
  return v;
};
/** null inherits the event. 1 requires a position, 0 does not. */
const locateOrNull = (v) => {
  if (v === '' || v == null) return null;
  if (v === true || v === 1 || v === '1') return 1;
  if (v === false || v === 0 || v === '0') return 0;
  throw new Fail('invalid');
};
const locateFlag = (v) => {
  const n = locateOrNull(v);
  if (n == null) throw new Fail('invalid');
  return n;
};
/** A private category can publish its ranking or its nominees. Omitted keeps `fallback`. A public category never does. */
const visibleFlag = (priv, v, fallback = 0) => {
  if (!priv) return 0;
  if (v === undefined) return fallback ? 1 : 0;
  if (v === false || v === 0 || v === '0') return 0;
  if (v === true || v === 1 || v === '1') return 1;
  throw new Fail('invalid');
};
/** 1: every nominee must be rated. 0: nominees may be skipped. Omitted keeps `fallback`. */
const rateAllFlag = (v, fallback) => {
  if (v === undefined) return fallback;
  if (v === true || v === 1 || v === '1') return 1;
  if (v === false || v === 0 || v === '0') return 0;
  throw new Fail('invalid');
};
const find = async (table, id) => {
  const row = await one(`SELECT * FROM ${table} WHERE id = ?`, [Number(id) || 0]);
  if (!row) throw new Fail('invalid', 404);
  return row;
};
const refuseIfUsed = async (sql, id) => { if (await one(sql, [id])) throw new Fail('in_use', 409); };
const photo = (v, max = 400000) => {
  if (typeof v !== 'string' || v.length > max || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) throw new Fail('bad_photo');
  return v;
};

const actions = {
  async saveEvent(b) {
    if (!['parish', 'district'].includes(b.level) || !MODES.includes(b.mode)) throw new Fail('invalid');
    const locate = locateFlag(b.locate);
    const cfg = await settings();
    // Changing a default must not change categories that already have votes and still inherit it.
    if (b.mode !== cfg.mode) {
      if (await one('SELECT 1 FROM ballots x JOIN categories c ON c.id = x.category_id WHERE c.mode IS NULL')) throw new Fail('locked_mode', 409);
    }
    if (locate !== (cfg.locate ? 1 : 0)) {
      if (await one('SELECT 1 FROM ballots x JOIN categories c ON c.id = x.category_id WHERE c.locate IS NULL')) throw new Fail('locked_locate', 409);
    }
    const optional = (v, old, max) => (v === undefined ? old : String(v ?? '').trim().slice(0, max));
    const starts = dateOrNull(b.starts_at, cfg.starts_at);
    const ends = dateOrNull(b.ends_at, cfg.ends_at);
    if (starts != null && ends != null && starts >= ends) throw new Fail('voting_dates_order');
    const ranking = b.show_ranking === undefined ? cfg.show_ranking : b.show_ranking ? 1 : 0;
    await q('UPDATE settings SET title = ?, level = ?, mode = ?, is_open = ?, locate = ?, tagline = ?, event_info = ?, starts_at = ?, ends_at = ?, show_ranking = ?',
      [name(b.title), b.level, b.mode, b.is_open ? 1 : 0, locate, optional(b.tagline, cfg.tagline, 240), optional(b.event_info, cfg.event_info, 160), starts, ends, ranking]);
  },
  async setBanner(b) {
    const image = b.photo ? photo(b.photo, 900000) : null;
    await q('UPDATE settings SET banner = ?, banner_v = ?', [image, image ? Date.now() : 0]);
  },
  async addCategory(b) {
    const priv = b.is_private ? 1 : 0;
    await q('INSERT INTO categories (name, ord, mode, locate, rate_all, is_private, rank_public, noms_public, access_code) VALUES (?, (SELECT COALESCE(MAX(ord), 0) + 1 FROM categories), ?, ?, ?, ?, ?, ?, ?)',
      [name(b.name), modeOrNull(b.mode), locateOrNull(b.locate), rateAllFlag(b.rate_all, 1), priv, visibleFlag(priv, b.rank_public), visibleFlag(priv, b.noms_public), priv ? newCode() : null]);
  },
  async categorySettings(b) {
    const c = await find('categories', b.id);
    const mode = modeOrNull(b.mode), locate = locateOrNull(b.locate), priv = b.is_private ? 1 : 0;
    const rateAll = rateAllFlag(b.rate_all, c.rate_all ? 1 : 0);
    const cfg = await settings();
    const voted = () => one('SELECT 1 FROM ballots WHERE category_id = ?', [c.id]);
    if ((mode || cfg.mode) !== (c.mode || cfg.mode)) {
      if (await voted()) throw new Fail('locked_mode', 409);
    }
    const was = c.locate == null ? (cfg.locate ? 1 : 0) : (c.locate ? 1 : 0);
    if ((locate == null ? (cfg.locate ? 1 : 0) : locate) !== was) {
      if (await voted()) throw new Fail('locked_locate', 409);
    }
    await q('UPDATE categories SET name = ?, mode = ?, locate = ?, rate_all = ?, is_private = ?, rank_public = ?, noms_public = ?, access_code = ? WHERE id = ?',
      [b.name === undefined ? c.name : name(b.name), mode, locate, rateAll, priv, visibleFlag(priv, b.rank_public, c.rank_public), visibleFlag(priv, b.noms_public, c.noms_public), priv ? c.access_code || newCode() : null, c.id]);
  },
  async categoryCode(b) {
    await q('UPDATE categories SET access_code = ? WHERE id = ? AND is_private = 1', [newCode(), Number(b.id)]);
  },
  async addCriterion(b) {
    const c = await find('categories', b.category_id);
    const score = Number(b.score);
    if (!Number.isInteger(score) || score < 1 || score > 100) throw new Fail('invalid');
    const label = name(b.name, 120);
    // The condition is part of the insert, so two quick submissions cannot push the total past 100.
    const added = await q(`INSERT INTO criteria (category_id, name, score, sort_order)
      SELECT ?, ?, ?, COALESCE(MAX(sort_order), 0) + 1 FROM criteria WHERE category_id = ?
      HAVING COALESCE(SUM(score), 0) + ? <= 100 RETURNING id`, [c.id, label, score, c.id, score]);
    if (!added.length) throw new Fail('over100');
  },
  async setCriterion(b) {
    const k = await find('criteria', b.id);
    const score = Number(b.score);
    if (!Number.isInteger(score) || score < 1 || score > 100) throw new Fail('invalid');
    if (await one('SELECT 1 FROM ballot_items WHERE criterion_id = ? AND score > ?', [k.id, score])) throw new Fail('score_low', 409);
    const label = name(b.name, 120);
    const updated = await q(`UPDATE criteria SET name = ?, score = ? WHERE id = ?
      AND (SELECT COALESCE(SUM(score), 0) FROM criteria WHERE category_id = ? AND id != ?) + ? <= 100 RETURNING id`,
      [label, score, k.id, k.category_id, k.id, score]);
    if (!updated.length) throw new Fail('over100');
  },
  async reorderCriteria(b) {
    const c = await find('categories', b.category_id);
    const ids = b.ids;
    if (!Array.isArray(ids) || !ids.length || ids.some((id) => !Number.isSafeInteger(id) || id < 1)
      || new Set(ids).size !== ids.length) throw new Fail('invalid');
    // Validate the entire category and update every position in one statement.
    const updated = await q(`WITH new_order AS (SELECT value AS id, key + 1 AS position FROM json_each(?))
      UPDATE criteria SET sort_order = (SELECT position FROM new_order WHERE id = criteria.id)
      WHERE category_id = ?
        AND (SELECT COUNT(*) FROM criteria WHERE category_id = ?) = ?
        AND NOT EXISTS (SELECT id FROM criteria WHERE category_id = ? EXCEPT SELECT id FROM new_order)
      RETURNING id`, [JSON.stringify(ids), c.id, c.id, ids.length, c.id]);
    if (!updated.length) throw new Fail('criteria_order_changed', 409);
  },
  async addGroup(b) { await q('INSERT INTO vote_groups (name) VALUES (?)', [name(b.name)]); },
  async setGroup(b) {
    const g = await find('vote_groups', b.id);
    await q('UPDATE vote_groups SET name = ? WHERE id = ?', [name(b.name), g.id]);
  },
  async addNominee(b) {
    const c = await find('categories', b.category_id);
    const group = await find('vote_groups', b.group_id);
    const image = b.photo ? photo(b.photo) : null;
    await q('INSERT INTO nominees (name, category_id, group_id, photo, photo_v, years, roles, about) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name(b.name), c.id, group.id, image, image ? Date.now() : 0, yearsOrNull(b.years), roleText(b.roles), note(b.about, 400)]);
  },
  async setNomineeProfile(b) {
    const n = await find('nominees', b.id);
    await q('UPDATE nominees SET years = ?, roles = ?, about = ? WHERE id = ?', [yearsOrNull(b.years), roleText(b.roles), note(b.about, 400), n.id]);
  },
  async setNomineeName(b) {
    const n = await find('nominees', b.id);
    await q('UPDATE nominees SET name = ? WHERE id = ?', [name(b.name), n.id]);
  },
  async setNomineeGroup(b) {
    const n = await find('nominees', b.id);
    const group = await find('vote_groups', b.group_id);
    await q('UPDATE nominees SET group_id = ? WHERE id = ?', [group.id, n.id]);
  },
  async setPhoto(b) {
    await find('nominees', b.id);
    await q('UPDATE nominees SET photo = ?, photo_v = ? WHERE id = ?', [photo(b.photo), Date.now(), Number(b.id)]);
  },
  async addPerson(b) {
    if (!['chief', 'jury'].includes(b.role)) throw new Fail('invalid');
    const group = b.role === 'chief' ? (await find('vote_groups', b.group_id)).id : null;
    await q('INSERT INTO people (name, role, group_id) VALUES (?, ?, ?)', [name(b.name), b.role, group]);
  },
  async setPerson(b) {
    const p = await find('people', b.id);
    const group = p.role === 'chief' ? (await find('vote_groups', b.group_id)).id : null;
    await q('UPDATE people SET name = ?, group_id = ? WHERE id = ?', [name(b.name), group, p.id]);
  },
  /** Generates or resets a code. Returned once; only its hash is stored. */
  async personCode(b) {
    const p = await find('people', b.id);
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        await q('UPDATE people SET code_hash = ? WHERE id = ?', [hmac(`code:${code}`), p.id]);
        return { code };
      } catch (e) { if (!/UNIQUE/i.test(e.message)) throw e; }
    }
    throw new Fail('server_error', 500);
  },
  /** Removes one ballot so its phone can vote again. The ballot is kept so it can be restored until then. */
  async removeBallot(b) {
    const row = await find('ballots', b.id);
    const items = await q('SELECT nominee_id, criterion_id, score FROM ballot_items WHERE ballot_id = ?', [row.id]);
    await (await getDb()).batch([
      { sql: `INSERT INTO deleted_ballots (phone, first_name, last_name, category_id, group_id, lat, lng, accuracy, created_at, deleted_at, items)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        args: [row.phone, row.first_name, row.last_name, row.category_id, row.group_id, row.lat, row.lng, row.accuracy, row.created_at, Date.now(), JSON.stringify(items)] },
      { sql: 'DELETE FROM ballot_items WHERE ballot_id = ?', args: [row.id] },
      { sql: 'DELETE FROM ballots WHERE id = ?', args: [row.id] },
    ], 'write');
  },
  /** Puts a deleted ballot back, unless that number has already voted again in the category. */
  async restoreBallot(b) {
    const row = await find('deleted_ballots', b.id);
    if (await one('SELECT 1 FROM ballots WHERE phone = ? AND category_id = ?', [row.phone, row.category_id])) throw new Fail('voted_again', 409);
    let items;
    try { items = JSON.parse(row.items); } catch { throw new Fail('invalid'); }
    if (!Array.isArray(items)) throw new Fail('invalid');
    try {
      await (await getDb()).batch([
        { sql: `INSERT INTO ballots (phone, first_name, last_name, category_id, group_id, lat, lng, accuracy, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
          args: [row.phone, row.first_name, row.last_name, row.category_id, row.group_id, row.lat, row.lng, row.accuracy, row.created_at] },
        ...items.map((item) => ({
          sql: 'INSERT INTO ballot_items (ballot_id, nominee_id, criterion_id, score) VALUES ((SELECT id FROM ballots WHERE phone = ? AND category_id = ?), ?, ?, ?)',
          args: [row.phone, row.category_id, item.nominee_id, item.criterion_id, item.score],
        })),
        { sql: 'DELETE FROM deleted_ballots WHERE id = ?', args: [row.id] },
      ], 'write');
    } catch (e) {
      if (/UNIQUE/i.test(e.message)) throw new Fail('voted_again', 409);
      if (/FOREIGN KEY/i.test(e.message)) throw new Fail('invalid');
      throw e;
    }
  },
  async remove(b) {
    const id = Number(b.id);
    const rules = {
      category: ['categories', ['SELECT 1 FROM nominees WHERE category_id = ?', 'SELECT 1 FROM ballots WHERE category_id = ?']],
      criterion: ['criteria', ['SELECT 1 FROM ballot_items WHERE criterion_id = ?']],
      group: ['vote_groups', ['SELECT 1 FROM ballots WHERE group_id = ?', 'SELECT 1 FROM people WHERE group_id = ?', 'SELECT 1 FROM nominees WHERE group_id = ?']],
      nominee: ['nominees', ['SELECT 1 FROM ballot_items WHERE nominee_id = ?']],
      person: ['people', []],
    };
    if (!Object.hasOwn(rules, b.type)) throw new Fail('invalid');
    const [table, checks] = rules[b.type];
    for (const sql of checks) await refuseIfUsed(sql, id);
    if (b.type === 'category') await q('DELETE FROM criteria WHERE category_id = ?', [id]);
    await q(`DELETE FROM ${table} WHERE id = ?`, [id]);
  },
};

export const POST = route(async (req) => {
  await requireAdmin();
  const b = await body(req);
  if (!Object.hasOwn(actions, b.action)) throw new Fail('invalid');
  return json({ ok: true, ...(await actions[b.action](b)) });
});
