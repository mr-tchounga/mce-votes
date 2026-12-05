'use client';
import { useState } from 'react';
import { useAdmin } from './Admin';
import { useI18n } from './I18n';

/** Representatives (role "chief") and jury members share this screen. */
export default function People({ role }) {
  const { t } = useI18n();
  const { data, run, remove, codes, saveCode } = useAdmin();
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const label = t(data.settings.level === 'district' ? 'district' : 'parish');
  const list = data.people.filter((p) => p.role === role);

  async function add(e) {
    e.preventDefault();
    if (await run('addPerson', { role, name, group_id: group })) { setName(''); setGroup(''); }
  }
  async function generate(p) {
    if (p.has_code && !confirm(t('reset_q'))) return;
    const out = await run('personCode', { id: p.id });
    if (out) saveCode(p.id, out.code);
  }

  return (
    <>
      <h1 className="h4 mb-3">{t(role === 'chief' ? 'chiefs' : 'jury_t')}</h1>
      <form className="row g-2 mb-3" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        {role === 'chief' && <div className="col-12 col-md"><select className="form-select" aria-label={label} value={group} onChange={(e) => setGroup(e.target.value)} required>
          <option value="">{t('select_group', { g: label })}</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select></div>}
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {list.map((p) => (
          <li className="list-group-item d-flex align-items-center gap-3 flex-wrap" key={p.id}>
            <div className="flex-grow-1"><strong>{p.name}</strong>
              {p.group_name && <div className="small text-secondary">{p.group_name}</div>}
              {codes[p.id] && <div className="small text-warning">{t('copy_code')}</div>}
            </div>
            {codes[p.id] && <code className="code">{codes[p.id]}</code>}
            <button className="btn btn-sm btn-outline-warning" onClick={() => generate(p)}>{t(p.has_code ? 'reset' : 'gen')}</button>
            <button className="btn btn-sm btn-outline-danger" aria-label={`✕ ${p.name}`} onClick={() => remove('person', p.id)}>✕</button>
          </li>))}
        {!list.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
