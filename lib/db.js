import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), title TEXT NOT NULL DEFAULT 'Awards MCE 2026',
    level TEXT NOT NULL DEFAULT 'parish', mode TEXT NOT NULL DEFAULT 'single', is_open INTEGER NOT NULL DEFAULT 1,
    locate INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, ord INTEGER NOT NULL DEFAULT 0,
    mode TEXT, locate INTEGER, rate_all INTEGER NOT NULL DEFAULT 1, is_private INTEGER NOT NULL DEFAULT 0,
    rank_public INTEGER NOT NULL DEFAULT 0, noms_public INTEGER NOT NULL DEFAULT 0, access_code TEXT)`,
  `CREATE TABLE IF NOT EXISTS criteria (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL, score INTEGER NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS vote_groups (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS nominees (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, photo TEXT, photo_v INTEGER NOT NULL DEFAULT 0,
    category_id INTEGER NOT NULL REFERENCES categories(id), group_id INTEGER REFERENCES vote_groups(id),
    years INTEGER, roles TEXT NOT NULL DEFAULT '', about TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT NOT NULL,
    group_id INTEGER REFERENCES vote_groups(id), code_hash TEXT UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS ballots (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
    category_id INTEGER NOT NULL REFERENCES categories(id), group_id INTEGER NOT NULL REFERENCES vote_groups(id),
    lat REAL, lng REAL, accuracy INTEGER, created_at INTEGER NOT NULL, UNIQUE (phone, category_id))`,
  `CREATE TABLE IF NOT EXISTS ballot_items (id INTEGER PRIMARY KEY AUTOINCREMENT, ballot_id INTEGER NOT NULL REFERENCES ballots(id) ON DELETE CASCADE,
    nominee_id INTEGER NOT NULL REFERENCES nominees(id), criterion_id INTEGER REFERENCES criteria(id), score INTEGER)`,
  `CREATE TABLE IF NOT EXISTS deleted_ballots (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
    category_id INTEGER NOT NULL, group_id INTEGER NOT NULL, lat REAL, lng REAL, accuracy INTEGER,
    created_at INTEGER NOT NULL, deleted_at INTEGER NOT NULL, items TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts (bucket TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS access_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL,
    action TEXT NOT NULL DEFAULT 'in', name TEXT NOT NULL DEFAULT '', phone TEXT, category TEXT, created_at INTEGER NOT NULL)`,
  `INSERT OR IGNORE INTO settings (id) VALUES (1)`,
];

const rowsOf = (r) => r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));

/** Adds location columns to a database created before that setting existed. */
async function migrate(db) {
  const info = async (table) => rowsOf(await db.execute(`PRAGMA table_info(${table})`));
  if (!(await info('settings')).some((c) => c.name === 'locate')) {
    await db.execute('ALTER TABLE settings ADD COLUMN locate INTEGER NOT NULL DEFAULT 1');
  }
  if (!(await info('categories')).some((c) => c.name === 'locate')) {
    await db.execute('ALTER TABLE categories ADD COLUMN locate INTEGER');
  }
  if (!(await info('categories')).some((c) => c.name === 'rate_all')) {
    await db.execute('ALTER TABLE categories ADD COLUMN rate_all INTEGER NOT NULL DEFAULT 1');
  }
  if (!(await info('categories')).some((c) => c.name === 'rank_public')) {
    await db.execute('ALTER TABLE categories ADD COLUMN rank_public INTEGER NOT NULL DEFAULT 0');
  }
  if (!(await info('categories')).some((c) => c.name === 'noms_public')) {
    await db.execute('ALTER TABLE categories ADD COLUMN noms_public INTEGER NOT NULL DEFAULT 0');
  }
  if (!(await info('criteria')).some((c) => c.name === 'sort_order')) {
    await db.execute('ALTER TABLE criteria ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
  }
  if (!(await info('nominees')).some((c) => c.name === 'group_id')) {
    await db.execute('ALTER TABLE nominees ADD COLUMN group_id INTEGER REFERENCES vote_groups(id)');
  }
  const nomineeCols = (await info('nominees')).map((c) => c.name);
  for (const [column, type] of [['years', 'INTEGER'], ['roles', "TEXT NOT NULL DEFAULT ''"], ['about', "TEXT NOT NULL DEFAULT ''"]]) {
    if (!nomineeCols.includes(column)) await db.execute(`ALTER TABLE nominees ADD COLUMN ${column} ${type}`);
  }
  const settings = (await info('settings')).map((c) => c.name);
  for (const [column, type] of [['tagline', "TEXT NOT NULL DEFAULT ''"], ['event_info', "TEXT NOT NULL DEFAULT ''"],
    ['starts_at', 'INTEGER'], ['ends_at', 'INTEGER'], ['show_ranking', 'INTEGER NOT NULL DEFAULT 0'], ['banner', 'TEXT'], ['banner_v', 'INTEGER NOT NULL DEFAULT 0']]) {
    if (!settings.includes(column)) await db.execute(`ALTER TABLE settings ADD COLUMN ${column} ${type}`);
  }
  if (!(await info('access_logs')).some((c) => c.name === 'action')) {
    await db.execute("ALTER TABLE access_logs ADD COLUMN action TEXT NOT NULL DEFAULT 'in'");
  }
  // Older ballots required coordinates. Location can now be turned off, so they may be empty.
  if (Number((await info('ballots')).find((c) => c.name === 'lat')?.notnull)) {
    await db.execute('PRAGMA foreign_keys = OFF');
    await db.batch([
      `CREATE TABLE ballots_new (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
        category_id INTEGER NOT NULL REFERENCES categories(id), group_id INTEGER NOT NULL REFERENCES vote_groups(id),
        lat REAL, lng REAL, accuracy INTEGER, created_at INTEGER NOT NULL, UNIQUE (phone, category_id))`,
      `INSERT INTO ballots_new (id, phone, first_name, last_name, category_id, group_id, lat, lng, accuracy, created_at)
        SELECT id, phone, first_name, last_name, category_id, group_id, lat, lng, accuracy, created_at FROM ballots`,
      'DROP TABLE ballots',
      'ALTER TABLE ballots_new RENAME TO ballots',
    ], 'write');
    await db.execute('PRAGMA foreign_keys = ON');
  }
}

async function init() {
  const url = process.env.DATABASE_URL || 'file:./data/votes.db';
  if (url.startsWith('file:./data/')) mkdirSync('./data', { recursive: true });
  const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  await db.batch(SCHEMA, 'write');
  await migrate(db);
  return db;
}

const SCHEMA_VERSION = 13;
export function getDb() {
  if (globalThis.__mceDbVersion !== SCHEMA_VERSION) {
    globalThis.__mceDbVersion = SCHEMA_VERSION;
    globalThis.__mceDb = init().catch((e) => { globalThis.__mceDbVersion = 0; throw e; });
  }
  return globalThis.__mceDb;
}

/** Runs one statement and returns plain objects. */
export async function q(sql, args = []) {
  const r = await (await getDb()).execute({ sql, args });
  return r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));
}
export const one = async (sql, args) => (await q(sql, args))[0];
