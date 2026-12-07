'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import LocateSelect from '@/components/LocateSelect';
import ModeSelect from '@/components/ModeSelect';
import { EditBar } from '@/components/ui';

const blank = { name: '', mode: '', locate: '', rate_all: '1', is_private: false };
const locateOf = (c) => (c.locate == null ? '' : (c.locate ? '1' : '0'));
const draftOf = (c) => ({ name: c.name, mode: c.mode || '', locate: locateOf(c), rate_all: c.rate_all ? '1' : '0', is_private: !!c.is_private });

function RateAllSelect({ value, onChange, small }) {
  const { t } = useI18n();
  return (
    <select className={`form-select ${small ? 'form-select-sm' : ''}`} aria-label={t('rate_rule')} value={value} onChange={onChange}>
      <option value="1">{t('rate_mandatory')}</option>
      <option value="0">{t('rate_optional')}</option>
    </select>
  );
}

export default function Categories() {
  const { t } = useI18n();
  const { data, run, fail } = useAdmin();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const addingRating = (form.mode || data.settings.mode) === 'rating';

  function begin() {
    setDraft(Object.fromEntries(data.categories.map((c) => [c.id, draftOf(c)])));
    setEditing(true);
  }
  function cancel() { setEditing(false); setDraft({}); }
  function patch(id, partial) { setDraft((d) => ({ ...d, [id]: { ...d[id], ...partial } })); }
  async function add(e) {
    e.preventDefault();
    const payload = addingRating ? form : { ...form, rate_all: undefined };
    if (await run('addCategory', payload)) setForm(blank);
  }
  async function save() {
    if (data.categories.some((c) => !(draft[c.id]?.name || '').trim())) { fail(new Error('name_required')); return; }
    for (const c of data.categories) {
      const d = draft[c.id];
      const rating = (d.mode || data.settings.mode) === 'rating';
      const same = d.name.trim() === c.name && d.mode === (c.mode || '') && d.locate === locateOf(c)
        && d.is_private === !!c.is_private && (!rating || d.rate_all === (c.rate_all ? '1' : '0'));
      if (same) continue;
      const saved = await run('categorySettings', { id: c.id, name: d.name, mode: d.mode, locate: d.locate, is_private: d.is_private, ...(rating ? { rate_all: d.rate_all } : {}) });
      if (!saved) return;
    }
    setEditing(false);
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h4 mb-0">{t('categories')}</h1>
        {!!data.categories.length && <EditBar editing={editing} onEdit={begin} onSave={save} onCancel={cancel} />}
      </div>
      <form className="row g-2 mb-3 align-items-center" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
        <div className="col-6 col-md-3"><label className="form-label small mb-0">{t('mode')}</label><ModeSelect inherit={data.settings.mode} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} /></div>
        {addingRating && <div className="col-12 col-md-4"><RateAllSelect value={form.rate_all} onChange={(e) => setForm({ ...form, rate_all: e.target.value })} /></div>}
        <div className="col-6 col-md-3"><LocateSelect inherit={data.settings.locate} value={form.locate} onChange={(e) => setForm({ ...form, locate: e.target.value })} /></div>
        <div className="col-5 col-md-auto"><label className="form-check"><input className="form-check-input" type="checkbox" checked={form.is_private} onChange={(e) => setForm({ ...form, is_private: e.target.checked })} /> 🔒 {t('private')}</label></div>
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {data.categories.map((c) => <Row key={c.id} c={c} editing={editing} draft={draft[c.id]} patch={(partial) => patch(c.id, partial)} />)}
        {!data.categories.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}

function Row({ c, editing, draft, patch }) {
  const { t } = useI18n();
  const { data, run, remove } = useAdmin();
  const live = editing && draft;
  const rating = ((live ? draft.mode : c.mode) || data.settings.mode) === 'rating';
  return (
    <li className="list-group-item">
      {live ? (
        <>
          <div className="d-flex justify-content-end mb-2">
            <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${c.name}`} onClick={() => remove('category', c.id)}>✕</button>
          </div>
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4"><label className="form-label small mb-0">{t('name')}</label>
              <input className="form-control form-control-sm" aria-label={t('name')} value={draft.name} onChange={(e) => patch({ name: e.target.value })} required /></div>
            <div className="col-12 col-sm-6 col-md-4"><label className="form-label small mb-0">{t('mode')}</label>
              <ModeSelect className="form-select-sm" inherit={data.settings.mode} value={draft.mode} onChange={(e) => patch({ mode: e.target.value })} /></div>
            {rating && <div className="col-12 col-md-4"><label className="form-label small mb-0">{t('rate_rule')}</label>
              <RateAllSelect small value={draft.rate_all} onChange={(e) => patch({ rate_all: e.target.value })} /></div>}
            <div className="col-12 col-sm-6 col-md-4"><LocateSelect className="form-select-sm" inherit={data.settings.locate} value={draft.locate} onChange={(e) => patch({ locate: e.target.value })} /></div>
            <div className="col-auto"><label className="form-check"><input className="form-check-input" type="checkbox" checked={draft.is_private} onChange={(e) => patch({ is_private: e.target.checked })} /> 🔒 {t('private')}</label></div>
            {rating && <div className="col-auto"><Link className="btn btn-sm btn-outline-secondary" href={`/admin/categories/${c.id}`}>{t('criteria')} ({c.crit_n})</Link></div>}
          </div>
        </>
      ) : (
        <div className="d-flex justify-content-between align-items-start gap-2">
          <div>
            <strong>{c.is_private ? '🔒 ' : ''}{c.name}</strong>
            <div className="small text-secondary">{t('nn', { n: c.n })} · {t(`mode_${c.eff_mode}`)}
              {c.eff_mode === 'rating' && <> · {t(c.rate_all ? 'rate_mandatory' : 'rate_optional')}</>}
              {' · '}{t(c.eff_locate ? 'locate_on' : 'locate_off')}
              {c.eff_mode === 'rating' && <> · <span className={c.crit_sum === 100 ? 'text-success' : 'text-warning'}>{t('crit_total', { a: c.crit_sum })}</span></>}
            </div>
          </div>
          {c.eff_mode === 'rating' && <Link className="btn btn-sm btn-outline-secondary" href={`/admin/categories/${c.id}`}>{t('criteria')} ({c.crit_n})</Link>}
        </div>
      )}
      {!!c.is_private && (
        <div className="d-flex align-items-center gap-2 mt-2">
          <span className="small text-secondary">{t('cat_code')}</span><code className="code">{c.access_code}</code>
          {live && <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => confirm(t('reset_q')) && run('categoryCode', { id: c.id })}>{t('reset')}</button>}
        </div>)}
    </li>
  );
}
