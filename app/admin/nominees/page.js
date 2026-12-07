'use client';
import { useRef, useState } from 'react';
import { shrink } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { Avatar, EditBar } from '@/components/ui';

export default function Nominees() {
  const { t } = useI18n();
  const { data, run, remove, fail } = useAdmin();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [group, setGroup] = useState('');
  const [photo, setPhoto] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const file = useRef(null);
  const place = t(data.settings.level === 'district' ? 'district' : 'parish');

  const read = async (input) => {
    if (!input.files[0]) return '';
    try { return await shrink(input.files[0]); } catch { input.value = ''; fail(new Error('bad_photo')); return ''; }
  };
  function begin() {
    setDraft(Object.fromEntries(data.nominees.map((n) => [n.id, { name: n.name, group_id: n.group_id || '' }])));
    setEditing(true);
  }
  function cancel() { setEditing(false); setDraft({}); }
  function patch(id, partial) { setDraft((d) => ({ ...d, [id]: { ...d[id], ...partial } })); }
  async function add(e) {
    e.preventDefault();
    if (await run('addNominee', { name, category_id: category, group_id: group, photo })) { setName(''); setPhoto(''); file.current.value = ''; }
  }
  async function save() {
    if (data.nominees.some((n) => !(draft[n.id]?.name || '').trim())) { fail(new Error('name_required')); return; }
    for (const n of data.nominees) {
      const d = draft[n.id];
      if (d.name.trim() !== n.name && !await run('setNomineeName', { id: n.id, name: d.name })) return;
      if (d.group_id && String(d.group_id) !== String(n.group_id || '') && !await run('setNomineeGroup', { id: n.id, group_id: d.group_id })) return;
    }
    setEditing(false);
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h4 mb-0">{t('nominees')}</h1>
        {!!data.nominees.length && <EditBar editing={editing} onEdit={begin} onSave={save} onCancel={cancel} />}
      </div>
      <form className="row g-2 mb-3 align-items-center" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-12 col-md"><select className="form-select" aria-label={t('category_ph')} value={category} onChange={(e) => setCategory(e.target.value)} required>
          <option value="">{t('category_ph')}</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></div>
        <div className="col-12 col-md"><select className="form-select" aria-label={place} value={group} onChange={(e) => setGroup(e.target.value)} required>
          <option value="">{t('nominee_place', { g: place })}</option>{data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select></div>
        <div className="col-12 col-md"><input ref={file} className="form-control" type="file" accept="image/*" aria-label={t('photo')} onChange={async (e) => setPhoto(await read(e.target))} /></div>
        {photo && <div className="col-auto"><img className="preview" src={photo} alt="" /></div>}
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {data.nominees.map((n) => (
          <li className="list-group-item d-flex align-items-center gap-3 flex-wrap" key={n.id}>
            <Avatar nominee={n} size={44} />
            {editing && draft[n.id] ? (
              <>
                <div className="flex-grow-1" style={{ minWidth: 160 }}>
                  <input className="form-control form-control-sm" aria-label={`${t('name')} ${n.name}`} value={draft[n.id]?.name ?? ''} onChange={(e) => patch(n.id, { name: e.target.value })} required />
                  <div className="small text-secondary mt-1">{n.category}</div>
                </div>
                <select className="form-select form-select-sm" style={{ maxWidth: 220 }} aria-label={`${place} ${n.name}`} value={draft[n.id]?.group_id ?? ''} onChange={(e) => patch(n.id, { group_id: e.target.value })}>
                  {!n.group_id && <option value="">{t('nominee_place', { g: place })}</option>}
                  {data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <label className="btn btn-sm btn-outline-secondary mb-0">📷<input type="file" accept="image/*" hidden aria-label={`${t('photo')} ${n.name}`}
                  onChange={async (e) => { const input = e.target, image = await read(input); if (image) await run('setPhoto', { id: n.id, photo: image }); input.value = ''; }} /></label>
                <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${n.name}`} onClick={() => remove('nominee', n.id)}>✕</button>
              </>
            ) : (
              <div className="flex-grow-1"><strong>{n.name}</strong><div className="small text-secondary">{n.category}{n.group_name ? ` · ${n.group_name}` : ''}</div></div>
            )}
          </li>))}
        {!data.nominees.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
