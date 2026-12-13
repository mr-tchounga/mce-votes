'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { useI18n } from './I18n';
import { Alert, CodeForm, Loading } from './ui';

const Context = createContext(null);
/** { data, run(action, payload), remove(type, id), codes, saveCode } */
export const useAdmin = () => useContext(Context);

const TABS = [['', 'event'], ['categories', 'categories'], ['groups', 'groups'], ['nominees', 'nominees'], ['chiefs', 'chiefs'], ['jury', 'jury_t'], ['results', 'results'], ['access', 'access_log']];

/** Sign-in gate, tab menu and shared data for every /admin page. */
export default function AdminShell({ children }) {
  const { t } = useI18n();
  const path = usePathname();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [signedOut, setSignedOut] = useState(false);
  const [notice, setNotice] = useState(null);
  const [codes, setCodes] = useState({}); // freshly generated codes, kept only in memory

  const fail = useCallback((e) => {
    if (e.status === 401 && e.message === 'expired') { setData(null); setSignedOut(true); }
    else setNotice({ kind: 'danger', message: e.message });
  }, []);
  const load = useCallback(() => api('/api/admin').then((d) => { setData(d); setSignedOut(false); return d; }).catch(fail), [fail]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setNotice(null); }, [path]);

  const run = async (action, payload) => {
    setNotice(null);
    try {
      const out = await api('/api/admin', { action, ...payload });
      await load();
      setNotice({ kind: 'success', message: 'saved' });
      return out;
    } catch (e) { fail(e); return null; }
  };
  const remove = (type, id) => { if (confirm(t('delq'))) run('remove', { type, id }); };

  async function login(key) {
    setNotice(null);
    try { await api('/api/admin/session', { key }); await load(); } catch (e) { setNotice({ kind: 'danger', message: e.message }); }
  }
  async function logout() {
    await api('/api/admin/session', undefined, 'DELETE');
    setData(null); setCodes({}); setSignedOut(true);
    router.push('/');
  }

  if (signedOut) return <CodeForm title={t('admin_key')} type="password" error={notice?.message} onSubmit={login} />;
  if (!data) return notice ? <Alert message={notice.message} /> : <Loading />;

  return (
    <Context.Provider value={{ data, run, remove, fail, reload: load, setNotice, codes, saveCode: (id, code) => setCodes((c) => ({ ...c, [id]: code })) }}>
      <div className="row">
        <div className="col-md-3">
          <div className="nav flex-md-column nav-pills gap-1 mb-3">
            {TABS.map(([slug, label]) => {
              const href = slug ? `/admin/${slug}` : '/admin';
              const active = slug ? path.startsWith(href) : path === href;
              return <Link key={label} href={href} className={`nav-link ${active ? 'active' : ''}`}>{t(label)}</Link>;
            })}
            <button className="btn btn-sm btn-outline-secondary mt-md-3" onClick={logout}>{t('signout')}</button>
          </div>
        </div>
        <div className="col-md-9">
          {notice && <Alert kind={notice.kind} message={notice.message} />}
          {children}
        </div>
      </div>
    </Context.Provider>
  );
}
