import { q } from './db';

/** Appends one durable access/audit row for the admin log. */
export function record(kind, { action = 'in', name = '', phone = null, category = null } = {}) {
  return q(
    'INSERT INTO access_logs (kind, action, name, phone, category, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [kind, action === 'out' ? 'out' : 'in', String(name || '').trim(), phone, category, Date.now()],
  );
}
