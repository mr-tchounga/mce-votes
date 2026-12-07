'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { Loading } from '@/components/ui';

export default function Results() {
  const { t } = useI18n();
  const { fail } = useAdmin();
  const [data, setData] = useState(null);
  useEffect(() => { api('/api/admin/results').then(setData).catch(fail); }, [fail]);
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
      <h2 className="h6">{t('latest')}</h2>
      <ul className="list-group">
        {data.latest.map((b) => (
          <li className="list-group-item d-flex justify-content-between" key={b.id}>
            <span>{b.phone} → {b.category}</span>
            {b.lat == null ? <span className="text-secondary">{t('locate_off')}</span> : <a target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.lat}&mlon=${b.lng}#map=16/${b.lat}/${b.lng}`}>📍 ±{b.accuracy} m</a>}
          </li>))}
        {!data.latest.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
