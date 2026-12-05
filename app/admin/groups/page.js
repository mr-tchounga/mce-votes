'use client';
import { useState } from 'react';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';

export default function Groups() {
  const { t } = useI18n();
  const { data, run, remove } = useAdmin();
  const [name, setName] = useState('');
  return (
    <>
      <h1 className="h4 mb-3">{t('groups')}</h1>
      <form className="row g-2 mb-3" onSubmit={async (e) => { e.preventDefault(); if (await run('addGroup', { name })) setName(''); }}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {data.groups.map((g) => (
          <li className="list-group-item d-flex align-items-center gap-3" key={g.id}>
            <strong className="flex-grow-1">{g.name}</strong>
            <button className="btn btn-sm btn-outline-danger" aria-label={`✕ ${g.name}`} onClick={() => remove('group', g.id)}>✕</button>
          </li>))}
        {!data.groups.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
