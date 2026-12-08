'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { Alert, Loading } from '@/components/ui';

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
  const [clearing, setClearing] = useState(false);
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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

  function cancelClear() {
    setClearing(false);
    setKey('');
    setError('');
  }
  async function clearLogs(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/admin/access', { key }, 'DELETE');
      cancelClear();
      setAll(false);
      await load(query.trim(), false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Loading />;
  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
        <h1 className="h4 mb-0">{t('access_log')}</h1>
        {!!data.total && !clearing && (
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setClearing(true)}>{t('clear_audit')}</button>
        )}
      </div>
      <p className="text-secondary">{t('audit_totals', { n: data.total })}</p>
      {clearing && (
        <form className="card card-body mb-3" onSubmit={clearLogs}>
          <p className="mb-2">{t('clear_audit_confirm')}</p>
          <Alert message={error} />
          <label className="form-label" htmlFor="audit-key">{t('admin_key')}</label>
          <div className="d-flex flex-wrap gap-2">
            <input className="form-control" style={{ maxWidth: 280 }} id="audit-key" type="password" autoComplete="off" required
              value={key} onChange={(e) => setKey(e.target.value)} disabled={busy} />
            <button type="submit" className="btn btn-danger" disabled={busy || !key}>{t('clear_audit')}</button>
            <button type="button" className="btn btn-outline-secondary" onClick={cancelClear} disabled={busy}>{t('cancel')}</button>
          </div>
        </form>
      )}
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
