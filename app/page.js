'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { useI18n } from '@/components/I18n';
import { Alert, Loading, Steps } from '@/components/ui';

export default function Categories() {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/api/categories').then(setData).catch((e) => setError(e.message)); }, []);
  if (!data) return error ? <Alert message={error} /> : <Loading />;

  return (
    <>
      <div className="text-center mb-3"><h1 className="display-6 brand">{data.settings.title}</h1><p className="text-secondary">{t('sub')}</p></div>
      <Steps current={1} />
      {!data.settings.is_open ? <div className="alert alert-warning text-center">{t('closed')}</div> : <>
        <h2 className="h5 mb-3">{t('p1')}</h2>
        <div className="row g-3">
          {data.categories.map((c) => {
            const enabled = c.ready || c.locked;
            const card = (
              <div className="card-body text-center">
                <div className="fw-bold mb-1">{c.locked && '🔒 '}{c.name}</div>
                <span className="badge text-bg-secondary">{t(`mode_${c.eff_mode}`)}</span>
                <div><small className="text-secondary">{c.ready ? t('nn', { n: c.n }) : t('not_ready')}</small></div>
              </div>);
            return (
              <div className="col-12 col-md-4" key={c.id}>
                {enabled ? <Link href={`/vote/${c.id}`} className="card card-hover h-100 text-decoration-none">{card}</Link>
                  : <div className="card h-100 opacity-50">{card}</div>}
              </div>);
          })}
          {!data.categories.length && <p className="text-secondary">{t('nocat')}</p>}
        </div>
      </>}
    </>
  );
}
