import { writeFile, rename, mkdir } from 'node:fs/promises';
import { requireAdmin } from '@/lib/auth';
import { route, Fail, json } from '@/lib/http';

const SQLITE_MAGIC = Buffer.from('SQLite format 3\0');
const MAX_BYTES = 50 * 1024 * 1024;

function resetDbHandle() {
  globalThis.__mceDbVersion = 0;
  globalThis.__mceDb = undefined;
}

/** Replace data/votes.db with a SQLite upload (admin session required). */
export const PUT = route(async (req) => {
  await requireAdmin();
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length) throw new Fail('invalid', 400);
  if (buf.length > MAX_BYTES) throw new Fail('too_large', 413);
  if (buf.length < SQLITE_MAGIC.length || !buf.subarray(0, SQLITE_MAGIC.length).equals(SQLITE_MAGIC)) {
    throw new Fail('invalid', 400);
  }

  await mkdir('data', { recursive: true });
  const tmp = `data/votes.db.import-${Date.now()}`;
  await writeFile(tmp, buf);
  await rename(tmp, 'data/votes.db');
  resetDbHandle();
  return json({ ok: true, bytes: buf.length });
});
