'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import LocateSelect from '@/components/LocateSelect';
import ModeSelect from '@/components/ModeSelect';

const blank = { name: '', mode: '', locate: '', rate_all: '1', is_private: false };

function RateAllSelect({ value, onChange, disabled, small }) {
  const { t } = useI18n();
  return (
    <select className={`form-select ${small ? 'form-select-sm' : ''}`} aria-label={t('rate_rule')} value={value} disabled={disabled} onChange={onChange}>
      <option value="1">{t('rate_mandatory')}</option>
      <option value="0">{t('rate_optional')}</option>
    </select>
  );
}

export default function Categories() {
  const { t } = useI18n();
  const { data, run } = useAdmin();
  const [form, setForm] = useState(blank);
  const addingRating = (form.mode || data.settings.mode) === 'rating';
  async function add(e) {
    e.preventDefault();
    const payload = addingRating ? form : { ...form, rate_all: undefined };
    if (await run('addCategory', payload)) setForm(blank);
  }
  return (
    <>
      <h1 className="h4 mb-3">{t('categories')}</h1>
      <form className="row g-2 mb-3 align-items-center" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('name')} aria-label={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
        <div className="col-6 col-md-3"><ModeSelect inherit={data.settings.mode} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} /></div>
        {addingRating && <div className="col-12 col-md-4"><RateAllSelect value={form.rate_all} onChange={(e) => setForm({ ...form, rate_all: e.target.value })} /></div>}
        <div className="col-6 col-md-3"><LocateSelect inherit={data.settings.locate} value={form.locate} onChange={(e) => setForm({ ...form, locate: e.target.value })} /></div>
        <div className="col-5 col-md-auto"><label className="form-check"><input className="form-check-input" type="checkbox" checked={form.is_private} onChange={(e) => setForm({ ...form, is_private: e.target.checked })} /> 🔒 {t('private')}</label></div>
        <div className="col-12 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {data.categories.map((c) => <Row key={c.id} c={c} />)}
        {!data.categories.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}

function Row({ c }) {
  const { t } = useI18n();
  const { data, run, remove } = useAdmin();
  const [mode, setMode] = useState(c.mode || '');
  const [locate, setLocate] = useState(c.locate == null ? '' : (c.locate ? '1' : '0'));
  const [rateAll, setRateAll] = useState(c.rate_all ? '1' : '0');
  const [priv, setPriv] = useState(!!c.is_private);
  const rating = (mode || data.settings.mode) === 'rating';
  return (
    <li className="list-group-item">
      <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
        <div><strong>{c.is_private ? '🔒 ' : ''}{c.name}</strong>
          <div className="small text-secondary">{t('nn', { n: c.n })}
            {c.eff_mode === 'rating' && <> · <span className={c.crit_sum === 100 ? 'text-success' : 'text-warning'}>{t('crit_total', { a: c.crit_sum })}</span></>}</div></div>
        <button className="btn btn-sm btn-outline-danger" aria-label={`✕ ${c.name}`} onClick={() => remove('category', c.id)}>✕</button>
      </div>
      <form className="row g-2 mt-1 align-items-center" onSubmit={(e) => { e.preventDefault(); run('categorySettings', { id: c.id, mode, locate, is_private: priv, ...(rating ? { rate_all: rateAll } : {}) }); }}>
        <div className="col-12 col-sm-5"><ModeSelect className="form-select-sm" inherit={data.settings.mode} value={mode} onChange={(e) => setMode(e.target.value)} /></div>
        {rating && <div className="col-12 col-sm-5"><RateAllSelect small value={rateAll} onChange={(e) => setRateAll(e.target.value)} /></div>}
        <div className="col-12 col-sm-5"><LocateSelect className="form-select-sm" inherit={data.settings.locate} value={locate} onChange={(e) => setLocate(e.target.value)} /></div>
        <div className="col-auto"><label className="form-check"><input className="form-check-input" type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> 🔒 {t('private')}</label></div>
        <div className="col-auto"><button className="btn btn-sm btn-outline-warning">{t('save')}</button></div>
        {c.eff_mode === 'rating' && <div className="col-auto"><Link className="btn btn-sm btn-outline-secondary" href={`/admin/categories/${c.id}`}>{t('criteria')} ({c.crit_n})</Link></div>}
      </form>
      {!!c.is_private && (
        <div className="d-flex align-items-center gap-2 mt-2">
          <span className="small text-secondary">{t('cat_code')}</span><code className="code">{c.access_code}</code>
          <button className="btn btn-sm btn-outline-warning" onClick={() => confirm(t('reset_q')) && run('categoryCode', { id: c.id })}>{t('reset')}</button>
        </div>)}
    </li>
  );
}
