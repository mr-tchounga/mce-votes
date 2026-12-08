'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { Loading } from '@/components/ui';

function when(ms, lang) {
  return new Date(ms).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
}

function line(entry, t) {
  if (entry.kind === 'vote') return t('audit_vote', { name: entry.name, phone: entry.phone, category: entry.category });
  const out = entry.action === 'out';
  if (entry.kind === 'admin') return t(out ? 'audit_admin_out' : 'audit_admin');
  return t(out ? 'audit_access_out' : 'audit_access', { name: entry.name, role: t(entry.kind === 'jury' ? 'jury' : 'chief') });
}

export default function AccessLog() {
  const { t, lang } = useI18n();
  const { fail } = useAdmin();
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const ticket = useRef(0);
  const load = useCallback((q, everything) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (everything && !q) params.set('all', '1');
    const qs = params.toString();
    const mine = ++ticket.current;
    return api('/api/admin/access' + (qs ? `?${qs}` : ''))
      .then((d) => { if (mine === ticket.current) setData(d); })
      .catch((e) => { if (mine === ticket.current) fail(e); });
  }, [fail]);
  useEffect(() => { load(query.trim(), all); }, [load, query, all]);

  if (!data) return <Loading />;
  return (
    <>
      <h1 className="h4">{t('access_log')}</h1>
      <p className="text-secondary">{t('audit_totals', { n: data.total })}</p>
      <input className="form-control mb-3" type="search" placeholder={t('find_audit')} aria-label={t('find_audit')} value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="list-group">
        {data.entries.map((entry) => (
          <li className="list-group-item" key={entry.id}>
            {line(entry, t)}
            <small className="d-block text-secondary">{when(entry.created_at, lang)}</small>
          </li>
        ))}
        {!data.entries.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
      {!query.trim() && !all && data.entries.length < data.total && (
        <button type="button" className="btn btn-outline-secondary w-100 mt-2" onClick={() => setAll(true)}>{t('more_audit')}</button>
      )}
    </>
  );
}
