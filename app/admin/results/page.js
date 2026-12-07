'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { EditBar, Loading } from '@/components/ui';

function when(ms, lang) {
  return new Date(ms).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
}

export default function Results() {
  const { t, lang } = useI18n();
  const { fail } = useAdmin();
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(() => new Set());
  const ticket = useRef(0);
  const load = useCallback((q, everything) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (everything && !q) params.set('all', '1');
    const qs = params.toString();
    const mine = ++ticket.current;
    return api('/api/admin/results' + (qs ? `?${qs}` : ''))
      .then((d) => { if (mine === ticket.current) setData(d); })
      .catch((e) => { if (mine === ticket.current) fail(e); });
  }, [fail]);
  useEffect(() => { load(query.trim(), all); }, [load, query, all]);

  function toggle(b) {
    setPending((prev) => {
      const next = new Set(prev);
      if (next.has(b.id)) next.delete(b.id);
      else next.add(b.id);
      return next;
    });
  }
  function cancel() { setPending(new Set()); setEditing(false); }
  async function save() {
    const ids = [...pending];
    if (!ids.length) { setEditing(false); return; }
    const left = new Set(ids);
    for (const id of ids) {
      try { await api('/api/admin', { action: 'removeBallot', id }); left.delete(id); }
      catch (e) { setPending(left); fail(e); await load(query.trim(), all); return; }
    }
    setPending(new Set());
    setEditing(false);
    await load(query.trim(), all);
  }
  async function restore(b) {
    try { await api('/api/admin', { action: 'restoreBallot', id: b.id }); await load(query.trim(), all); }
    catch (e) { fail(e); await load(query.trim(), all); }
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
        {(editing || !!data.latest.length) && <EditBar editing={editing} onEdit={() => { setPending(new Set()); setEditing(true); }} onSave={save} onCancel={cancel} />}
      </div>
      <input className="form-control mb-3" type="search" placeholder={t('find_vote')} aria-label={t('find_vote')} value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="list-group">
        {data.latest.map((b) => {
          const gone = pending.has(b.id);
          return (
            <li className="list-group-item d-flex align-items-center justify-content-between gap-2" key={b.id}>
              <span className={gone ? 'text-decoration-line-through text-secondary' : ''}>
                {b.phone} · {b.first_name} {b.last_name} → {b.category}
                <small className="d-block text-secondary">{when(b.created_at, lang)}</small>
              </span>
              <span className="d-flex align-items-center gap-2">
                {b.lat == null ? <span className="text-secondary">{t('locate_off')}</span> : <a target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.lat}&mlon=${b.lng}#map=16/${b.lat}/${b.lng}`}>📍 ±{b.accuracy} m</a>}
                {editing && <button type="button" className={`btn btn-sm ${gone ? 'btn-outline-secondary' : 'btn-outline-danger'}`} aria-label={gone ? `${t('cancel')} ${b.phone}` : `✕ ${b.phone}`} onClick={() => toggle(b)}>{gone ? t('cancel') : '✕'}</button>}
              </span>
            </li>
          );
        })}
        {!data.latest.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
      {!query.trim() && !all && data.latest.length < data.votes && <button type="button" className="btn btn-outline-secondary w-100 mt-2" onClick={() => setAll(true)}>{t('more_votes')}</button>}
      {!!data.deleted.length && <>
        <h2 className="h6 mt-4">{t('deleted_votes')}</h2>
        <ul className="list-group">
          {data.deleted.map((b) => (
            <li className="list-group-item d-flex align-items-center justify-content-between gap-2" key={b.id}>
              <span>{b.phone} · {b.first_name} {b.last_name} → {b.category || '—'}
                <small className="d-block text-secondary">{t('vote_times', { a: when(b.created_at, lang), b: when(b.deleted_at, lang) })}</small></span>
              {b.taken
                ? <small className="text-secondary">{t('voted_again')}</small>
                : <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => restore(b)}>{t('undo')}</button>}
            </li>
          ))}
        </ul>
      </>}
    </>
  );
}
