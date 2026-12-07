'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/components/I18n';
import { Alert, Loading } from '@/components/ui';
import { NomineeCard, usePublic } from '@/components/stage';

export default function Nominees() {
  const { t } = useI18n();
  const [data, error] = usePublic();
  const [filter, setFilter] = useState(0);
  const [search, setSearch] = useState('');
  useEffect(() => { setFilter(Number(new URLSearchParams(window.location.search).get('c')) || 0); }, []);
  if (!data) return error ? <Alert message={error} /> : <Loading />;
  const { settings, categories, nominees } = data;
  const q = search.trim().toLowerCase();
  const match = (n) => n.name.toLowerCase().includes(q) || (n.group_name || '').toLowerCase().includes(q);
  const shown = categories.filter((c) => !filter || c.id === filter);
  const found = shown.some((c) => c.locked || nominees.some((n) => n.category_id === c.id && match(n)));
  const pick = (id) => { setFilter(id); window.history.replaceState(null, '', id ? `/nominees?c=${id}` : '/nominees'); };

  return (
    <>
      <h1 className="page-title">{t('nominees')}</h1>
      {!settings.accepting && <div className="alert alert-warning">{t('closed')}</div>}
      <input className="form-control search" type="search" placeholder={t('find')} aria-label={t('find')} value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="chips">
        <button aria-pressed={!filter} onClick={() => pick(0)}>{t('all')}</button>
        {categories.map((c) => <button key={c.id} aria-pressed={filter === c.id} onClick={() => pick(c.id)}>{c.locked && '🔒 '}{c.name}</button>)}
      </div>
      <div key={filter} className="swap">
        {shown.map((c) => {
          const list = nominees.filter((n) => n.category_id === c.id && match(n));
          if (!c.locked && !list.length) return null;
          return (
            <section className="mb-5" key={c.id}>
              <h2 className="section-title">{c.name}</h2>
              {c.locked ? <Link className="btn btn-outline-warning" href={`/vote/${c.id}`}>🔒 {t('private_open')}</Link> : <>
                {!c.ready && <p className="text-secondary">{t('not_ready')}</p>}
                <div className="nominee-grid">{list.map((n) => <NomineeCard key={n.id} nominee={n} category={c} canVote={settings.accepting && c.ready} />)}</div>
              </>}
            </section>);
        })}
        {!found && <p className="text-secondary">{t(search ? 'no_match' : 'nonom')}</p>}
      </div>
    </>
  );
}
