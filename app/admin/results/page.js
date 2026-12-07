'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { EditBar, Loading } from '@/components/ui';

export default function Results() {
  const { t } = useI18n();
  const { fail } = useAdmin();
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState('');
  const [editing, setEditing] = useState(false);
  const load = useCallback((q) => api('/api/admin/results' + (q ? `?q=${encodeURIComponent(q)}` : '')).then(setData).catch(fail), [fail]);
  useEffect(() => { load(shown); }, [load, shown]);

  async function drop(b) {
    if (!confirm(t('del_vote', { phone: b.phone }))) return;
    try { await api('/api/admin', { action: 'removeBallot', id: b.id }); await load(shown); }
    catch (e) { fail(e); }
  }

  if (!data) return <Loading />;
  return (
    <>
      <h1 className="h4">{t('results')}</h1>
      <p className="text-secondary">{t('totals', { a: data.voters, b: data.votes })}</p>
      {data.categories.map((c) => (
        <div className="card mb-3" key={c.id}><div className="card-body">
          <h2 className="h6">{c.is_private ? '🔒 ' : ''}{c.name} <span className="badge text-bg-secondary">{t(`mode_${c.eff_mode}`)}</span>
            <small className="text-secondary ms-1">{t('raters', { n: c.ballots })}</small></h2>
          {c.nominees.map((n, i) => (
            <div className="d-flex justify-content-between border-bottom py-1" key={n.id}>
              <span>{i + 1}. {n.name}{n.group_name && <small className="text-secondary"> · {n.group_name}</small>}</span><strong>{n.value}{c.eff_mode === 'rating' ? ' / 100' : ''}</strong>
            </div>))}
          {!c.nominees.length && <small className="text-secondary">{t('nonom')}</small>}
        </div></div>))}
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
        <h2 className="h6 mb-0">{t('latest')}</h2>
        {!!data.latest.length && <EditBar editing={editing} onEdit={() => setEditing(true)} onCancel={() => setEditing(false)} save={false} />}
      </div>
      <form className="d-flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); setShown(query.trim()); }}>
        <input className="form-control" placeholder={t('find_vote')} aria-label={t('find_vote')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn btn-outline-secondary" aria-label={t('find_vote')}>⌕</button>
      </form>
      <ul className="list-group">
        {data.latest.map((b) => (
          <li className="list-group-item d-flex align-items-center justify-content-between gap-2" key={b.id}>
            <span>{b.phone} · {b.first_name} {b.last_name} → {b.category}</span>
            <span className="d-flex align-items-center gap-2">
              {b.lat == null ? <span className="text-secondary">{t('locate_off')}</span> : <a target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.lat}&mlon=${b.lng}#map=16/${b.lat}/${b.lng}`}>📍 ±{b.accuracy} m</a>}
              {editing && <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${b.phone}`} onClick={() => drop(b)}>✕</button>}
            </span>
          </li>))}
        {!data.latest.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
