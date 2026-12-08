import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { one } from './db.js';
import { Fail } from './http.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const normalizeCode = (v) => String(v ?? '').trim().toUpperCase();

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must have at least 32 characters');
  return s;
}
/** Keyed hash: used for stored access codes and to sign cookies. */
export const hmac = (v) => createHmac('sha256', secret()).update(v).digest('base64url');
const digest = (v) => createHash('sha256').update(String(v)).digest();
export const safeEqual = (a, b) => timingSafeEqual(digest(a), digest(b));

export function adminKey() {
  const k = process.env.ADMIN_KEY;
  if (!k || k.length < 8 || k === 'change-me') throw new Error('Set ADMIN_KEY (at least 8 characters)');
  return k;
}

/** Jury / representative sessions last 30 minutes. Admin and unlock keep a longer day. */
export const ACCESS_TTL = 30 * 60;

export async function setCookie(name, data, seconds = 12 * 3600) {
  const value = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + seconds * 1000 })).toString('base64url');
  const secure = !!(await headers()).get('x-forwarded-proto')?.startsWith('https');
  (await cookies()).set(name, `${value}.${hmac(`${name}.${value}`)}`, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: seconds });
}
export async function readCookie(name) {
  const [value, mac] = ((await cookies()).get(name)?.value || '').split('.');
  if (!value || !mac || !safeEqual(mac, hmac(`${name}.${value}`))) return null;
  const data = JSON.parse(Buffer.from(value, 'base64url').toString());
  return data.exp > Date.now() ? data : null;
}
export const clearCookie = async (name) => (await cookies()).delete(name);

export async function requireAdmin() {
  const s = await readCookie('mce_admin');
  // The stamp makes a changed ADMIN_KEY sign everyone out.
  if (!s || s.k !== hmac(`admin:${adminKey()}`)) throw new Fail('expired', 401);
}

/** Jury member or representative; a reset code ends the old session. */
export async function accessUser() {
  const s = await readCookie('mce_access');
  if (!s) return null;
  const p = await one('SELECT id, name, role, code_hash FROM people WHERE id = ?', [s.id]);
  return p?.code_hash && s.k === hmac(`access:${p.code_hash}`)
    ? { id: p.id, name: p.name, role: p.role, expires_at: s.exp }
    : null;
}

/** A private category stays unlocked only while its code is unchanged. */
export const unlockStamp = (c) => hmac(`unlock:${c.id}:${c.access_code}`);
export async function isUnlocked(c) {
  if (!c.is_private) return true;
  return (await readCookie('mce_unlock'))?.cats?.[c.id] === unlockStamp(c);
}
