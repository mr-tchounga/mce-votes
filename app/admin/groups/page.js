'use client';
import { useState } from 'react';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { EditBar } from '@/components/ui';

export default function Groups() {
  const { t } = useI18n();
  const { data, run, remove, fail } = useAdmin();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});

  function begin() {
    setDraft(Object.fromEntries(data.groups.map((g) => [g.id, g.name])));
    setEditing(true);
  }
  function cancel() { setEditing(false); setDraft({}); }
  async function save() {
    if (data.groups.some((g) => !(draft[g.id] || '').trim())) { fail(new Error('name_required')); return; }
    for (const g of data.groups) {
      if (draft[g.id].trim() === g.name) continue;
      if (!await run('setGroup', { id: g.id, name: draft[g.id] })) return;
    }
    setEditing(false);
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h4 mb-0">{t('groups')}</h1>
        {!!data.groups.length && <EditBar editing={editing} onEdit={begin} onSave={save} onCancel={cancel} />}
      </div>
      <form className="row g-2 mb-3" onSubmit={async (e) => { e.preventDefault(); if (await run('addGroup', { name })) setName(''); }}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {data.groups.map((g) => (
          <li className="list-group-item d-flex align-items-center gap-3" key={g.id}>
            {editing && draft[g.id] != null
              ? <input className="form-control form-control-sm flex-grow-1" aria-label={t('name')} value={draft[g.id]} onChange={(e) => setDraft({ ...draft, [g.id]: e.target.value })} required />
              : <strong className="flex-grow-1">{g.name}</strong>}
            {editing && draft[g.id] != null && <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${g.name}`} onClick={() => remove('group', g.id)}>✕</button>}
          </li>))}
        {!data.groups.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
