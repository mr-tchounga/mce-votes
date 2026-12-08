'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useI18n } from '@/components/I18n';
import { Alert, CodeForm, Loading } from '@/components/ui';

export default function Access() {
  const { t } = useI18n();
  const router = useRouter();
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const leaving = useRef(false);
  const refresh = useCallback(() => api('/api/access').then((d) => setUser(d.user)).catch((e) => { setUser(null); setError(e.message); }), []);
  useEffect(() => { refresh(); }, [refresh]);

  const expireQuietly = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    // Do not DELETE: automatic expiry must not write a sign-out to the access log.
    setUser(null);
    setToast(t('session_expired'));
    setTimeout(() => router.push('/'), 2200);
  }, [router, t]);

  useEffect(() => {
    if (!user?.expires_at) return undefined;
    const left = user.expires_at - Date.now();
    if (left <= 0) { expireQuietly(); return undefined; }
    const id = setTimeout(expireQuietly, left);
    return () => clearTimeout(id);
  }, [user?.expires_at, expireQuietly]);

  async function login(code) {
    setError('');
    try { await api('/api/access', { code }); await refresh(); } catch (e) { setError(e.message); }
  }
  async function logout() {
    await api('/api/access', undefined, 'DELETE');
    setUser(null);
    router.push('/');
  }

  return (
    <>
      {toast && (
        <div className="session-toast" role="status" aria-live="polite">{toast}</div>
      )}
      {user === undefined ? <Loading />
        : !user ? <CodeForm title={t('access_t')} subtitle={t('access_s')} uppercase error={error} onSubmit={login} />
        : (
          <>
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div><h1 className="h4 mb-1">{t('voters_t')}</h1><span className="text-secondary">{user.name}</span>{' '}
                <span className="badge text-bg-secondary">{t(user.role === 'jury' ? 'jury' : 'chief')}</span></div>
              <button className="btn btn-sm btn-outline-secondary" onClick={logout}>{t('signout')}</button>
            </div>
            <p className="text-secondary mt-2">{t(user.role === 'jury' ? 'jury_choices' : 'hidden')}</p>
            <VoterList jury={user.role === 'jury'} onExpired={expireQuietly} />
          </>
        )}
    </>
  );
}

function VoterList({ jury, onExpired }) {
  const { t } = useI18n();
  const [query, setQuery] = useState({ q: '', group: '', page: 1 });
  const [draft, setDraft] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stale = false;
    api(`/api/access/voters?${new URLSearchParams(query)}`)
      .then((d) => { if (!stale) { setData(d); setError(''); } })
      .catch((e) => { if (e.status === 401) onExpired(); else setError(e.message); });
    return () => { stale = true; };
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return error ? <Alert message={error} /> : <Loading />;

  return (
    <>
      <Alert message={error} />
      <form className="row g-2 mb-3" onSubmit={(e) => { e.preventDefault(); setQuery({ ...query, q: draft, page: 1 }); }}>
        <div className="col-12 col-md-6"><input className="form-control" placeholder={t('search')} aria-label={t('search')} value={draft} onChange={(e) => setDraft(e.target.value)} /></div>
        <div className="col-8 col-md-4"><select className="form-select" aria-label={t('groups')} value={query.group} onChange={(e) => setQuery({ ...query, group: e.target.value, page: 1 })}>
          <option value="">{t('all')}</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select></div>
        <div className="col-4 col-md-2"><button className="btn btn-outline-warning w-100">{t('search')}</button></div>
      </form>
      <ul className="list-group mb-3">
        {data.voters.map((v) => (
          <li className="list-group-item" key={`${v.phone}-${v.group_id}`}>
            <div className="d-flex justify-content-between align-items-center">
              <div><strong>{v.first_name} {v.last_name}</strong><br /><small className="text-secondary">{v.phone} · {v.group_name}</small></div>
              <span className="badge text-bg-secondary">{v.cats}/{data.categories} {t('cat')}</span>
            </div>
            {jury && !!v.ballots?.length && (
              <div className="jury-votes">
                {v.ballots.map((b) => (
                  <div className="jury-ballot" key={b.category_id}>
                    <div className="jury-cat">{b.category}</div>
                    {b.picks.map((p) => (
                      <div className="jury-pick" key={p.nominee}>
                        <div className="jury-who">
                          <strong>{p.nominee}</strong>
                          {p.group_name && <small>{p.group_name}</small>}
                          {p.total != null && <b className="jury-total">{p.total}<small>/100</small></b>}
                        </div>
                        {!!p.scores?.length && (
                          <div className="jury-scores">
                            {p.scores.map((s) => <span key={s.criterion}>{s.criterion} <b>{s.score}</b>/{s.max}</span>)}
                          </div>
                        )}
                      </div>))}
                  </div>))}
              </div>)}
          </li>))}
        {!data.voters.length && <li className="list-group-item text-secondary">{t('none_voters')}</li>}
      </ul>
      {data.pages > 1 && (
        <div className="d-flex justify-content-center align-items-center gap-3">
          <button className="btn btn-sm btn-outline-secondary" disabled={data.page <= 1} onClick={() => setQuery({ ...query, page: data.page - 1 })}>{t('previous')}</button>
          <span>{data.page} / {data.pages}</span>
          <button className="btn btn-sm btn-outline-secondary" disabled={data.page >= data.pages} onClick={() => setQuery({ ...query, page: data.page + 1 })}>{t('next')}</button>
        </div>)}
    </>
  );
}
