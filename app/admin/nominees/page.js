'use client';
import { useRef, useState } from 'react';
import { shrink } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { Avatar } from '@/components/ui';

export default function Nominees() {
  const { t } = useI18n();
  const { data, run, remove, fail } = useAdmin();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [photo, setPhoto] = useState('');
  const file = useRef(null);

  const read = async (input) => {
    if (!input.files[0]) return '';
    try { return await shrink(input.files[0]); } catch { input.value = ''; fail(new Error('bad_photo')); return ''; }
  };
  async function add(e) {
    e.preventDefault();
    if (await run('addNominee', { name, category_id: category, photo })) { setName(''); setPhoto(''); file.current.value = ''; }
  }
  return (
    <>
      <h1 className="h4 mb-3">{t('nominees')}</h1>
      <form className="row g-2 mb-3 align-items-center" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-12 col-md"><select className="form-select" aria-label={t('category_ph')} value={category} onChange={(e) => setCategory(e.target.value)} required>
          <option value="">{t('category_ph')}</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></div>
        <div className="col-12 col-md"><input ref={file} className="form-control" type="file" accept="image/*" aria-label={t('photo')} onChange={async (e) => setPhoto(await read(e.target))} /></div>
        {photo && <div className="col-auto"><img className="preview" src={photo} alt="" /></div>}
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {data.nominees.map((n) => (
          <li className="list-group-item d-flex align-items-center gap-3 flex-wrap" key={n.id}>
            <Avatar nominee={n} size={44} />
            <div className="flex-grow-1"><strong>{n.name}</strong><div className="small text-secondary">{n.category}</div></div>
            <label className="btn btn-sm btn-outline-secondary mb-0">📷<input type="file" accept="image/*" hidden aria-label={`${t('photo')} ${n.name}`}
              onChange={async (e) => { const input = e.target, image = await read(input); if (image) await run('setPhoto', { id: n.id, photo: image }); input.value = ''; }} /></label>
            <button className="btn btn-sm btn-outline-danger" aria-label={`✕ ${n.name}`} onClick={() => remove('nominee', n.id)}>✕</button>
          </li>))}
        {!data.nominees.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
