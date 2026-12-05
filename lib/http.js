import { headers } from 'next/headers';
import { q, one } from './db.js';

export const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

/** Throw this anywhere inside a route; `error` is a translation key. */
export class Fail extends Error {
  constructor(error, status = 400) { super(error); this.status = status; }
}

export const route = (handler) => async (req, ctx) => {
  try { return (await handler(req, ctx)) ?? json({ ok: true }); }
  catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'server_error' }, 500);
  }
};

export const body = async (req) => {
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') throw new Fail('invalid');
  return b;
};

/** Rate limit per client address. Call hit() to count a try. */
export async function limiter(name, max, seconds = 60) {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const bucket = `${name}:${ip}`, now = Date.now();
  await q('DELETE FROM attempts WHERE at < ?', [now - 3600e3]);
  const { n } = await one('SELECT COUNT(*) AS n FROM attempts WHERE bucket = ? AND at > ?', [bucket, now - seconds * 1000]);
  if (n >= max) throw new Fail('too_many', 429);
  return { hit: () => q('INSERT INTO attempts VALUES (?, ?)', [bucket, now]) };
}
