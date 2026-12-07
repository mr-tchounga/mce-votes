'use client';
import { useState } from 'react';
import { useAdmin } from './Admin';
import { useI18n } from './I18n';
import { EditBar } from './ui';

/** Representatives (role "chief") and jury members share this screen. */
export default function People({ role }) {
  const { t } = useI18n();
  const { data, run, remove, fail, codes, saveCode } = useAdmin();
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const label = t(data.settings.level === 'district' ? 'district' : 'parish');
  const list = data.people.filter((p) => p.role === role);

  function begin() {
    setDraft(Object.fromEntries(list.map((p) => [p.id, { name: p.name, group_id: p.group_id || '' }])));
    setEditing(true);
  }
  function cancel() { setEditing(false); setDraft({}); }
  function patch(id, partial) { setDraft((d) => ({ ...d, [id]: { ...d[id], ...partial } })); }
  async function add(e) {
    e.preventDefault();
    if (await run('addPerson', { role, name, group_id: group })) { setName(''); setGroup(''); }
  }
  async function generate(p) {
    if (p.has_code && !confirm(t('reset_q'))) return;
    const out = await run('personCode', { id: p.id });
    if (out) saveCode(p.id, out.code);
  }
  async function save() {
    const missing = list.some((p) => !(draft[p.id]?.name || '').trim() || (role === 'chief' && !draft[p.id]?.group_id));
    if (missing) { fail(new Error('name_required')); return; }
    for (const p of list) {
      const d = draft[p.id];
      const moved = role === 'chief' && String(d.group_id) !== String(p.group_id || '');
      if (d.name.trim() === p.name && !moved) continue;
      if (!await run('setPerson', { id: p.id, name: d.name, group_id: role === 'chief' ? d.group_id : p.group_id })) return;
    }
    setEditing(false);
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h4 mb-0">{t(role === 'chief' ? 'chiefs' : 'jury_t')}</h1>
        {!!list.length && <EditBar editing={editing} onEdit={begin} onSave={save} onCancel={cancel} />}
      </div>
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
            {editing && draft[p.id] ? (
              <div className="flex-grow-1" style={{ minWidth: 160 }}>
                <input className="form-control form-control-sm" aria-label={`${t('name')} ${p.name}`} value={draft[p.id]?.name ?? ''} onChange={(e) => patch(p.id, { name: e.target.value })} required />
              </div>
            ) : (
              <div className="flex-grow-1"><strong>{p.name}</strong>
                {p.group_name && <div className="small text-secondary">{p.group_name}</div>}
              </div>
            )}
            {editing && draft[p.id] && role === 'chief' && <select className="form-select form-select-sm" style={{ maxWidth: 220 }} aria-label={`${label} ${p.name}`} value={draft[p.id].group_id} onChange={(e) => patch(p.id, { group_id: e.target.value })}>
              {data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>}
            {codes[p.id] && <div className="small text-warning">{t('copy_code')}</div>}
            {codes[p.id] && <code className="code">{codes[p.id]}</code>}
            <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => generate(p)}>{t(p.has_code ? 'reset' : 'gen')}</button>
            {editing && draft[p.id] && <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${p.name}`} onClick={() => remove('person', p.id)}>✕</button>}
          </li>))}
        {!list.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
