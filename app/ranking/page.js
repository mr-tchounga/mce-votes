'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { useI18n } from '@/components/I18n';
import { Alert, Avatar, Loading } from '@/components/ui';

export default function Ranking() {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState(0);
  useEffect(() => {
    const load = () => api('/api/ranking').then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => clearInterval(id);
  }, []);
  if (!data) return error ? <Alert message={error} /> : <Loading />;

  const title = <h1 className="page-title">{t('ranking')}</h1>;
  if (!data.enabled) return <>{title}<p className="text-secondary">{t('ranking_off')}</p><Link className="btn btn-warning" href="/nominees">{t('see_nominees')}</Link></>;
  const category = data.categories.find((c) => c.id === chosen) || data.categories[0];
  if (!category) return <>{title}<p className="text-secondary">{t('nocat')}</p></>;
  const unit = category.eff_mode === 'rating' ? ' / 100' : ' %';
  const top = category.nominees?.slice(0, 3) || [];

  return (
    <>
      {title}
      <p className="text-secondary">{t('ranking_live')}</p>
      <div className="chips">{data.categories.map((c) => <button key={c.id} aria-pressed={c.id === category.id} onClick={() => setChosen(c.id)}>{c.locked && '🔒 '}{c.name}</button>)}</div>
      <div key={category.id} className="swap">
        {category.locked ? <p><Link href={`/vote/${category.id}`}>{t('private_ranking')}</Link></p>
          : !category.enough ? <p className="text-secondary">{t('ranking_few')}</p> : <>
            <ol className="podium">
              {top.map((n, i) => (
                <li key={n.id} className={`place-${i + 1}`}>
                  <Avatar nominee={n} size={i === 0 ? 96 : 72} />
                  <strong>{n.name}</strong>
                  {n.group_name && <small className="d-block">{n.group_name}</small>}
                  <span>{n.share}{unit}</span>
                  <div className="step">{n.rank}</div>
                </li>))}
            </ol>
            <ol className="board">
              {category.nominees.map((n) => (
                <li key={n.id}>
                  <b>{n.rank}</b>
                  <Avatar nominee={n} size={40} />
                  <div>
                    <div className="d-flex justify-content-between gap-2"><span>{n.name}{n.group_name && <small className="d-block text-secondary">{n.group_name}</small>}</span><strong>{n.share}{unit}</strong></div>
                    <div className="meter"><i style={{ width: `${Math.min(100, n.share)}%` }} /></div>
                  </div>
                </li>))}
            </ol>
          </>}
      </div>
    </>
  );
}
