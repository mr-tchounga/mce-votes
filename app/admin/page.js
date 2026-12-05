'use client';
import { useState } from 'react';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import ModeSelect from '@/components/ModeSelect';

export default function Event() {
  const { t } = useI18n();
  const { data, run } = useAdmin();
  const [form, setForm] = useState(data.settings);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <form className="card card-body" onSubmit={(e) => { e.preventDefault(); run('saveEvent', form); }}>
      <label className="form-label" htmlFor="title">{t('event_title')}</label>
      <input className="form-control mb-3" id="title" value={form.title} onChange={set('title')} required />
      <label className="form-label" htmlFor="level">{t('level')}</label>
      <select className="form-select mb-3" id="level" value={form.level} onChange={set('level')}>
        <option value="parish">{t('lvl_parish')}</option><option value="district">{t('lvl_district')}</option>
      </select>
      <label className="form-label">{t('default_mode')}</label>
      <ModeSelect className="mb-1" value={form.mode} onChange={set('mode')} />
      <div className="form-text mb-3">{t('default_mode_help')}</div>
      <div className="form-check form-switch mb-1">
        <input className="form-check-input" type="checkbox" id="locate" checked={!!Number(form.locate)} onChange={(e) => setForm({ ...form, locate: e.target.checked ? 1 : 0 })} />
        <label className="form-check-label" htmlFor="locate">{t('default_locate')}</label>
      </div>
      <div className="form-text mb-3">{t('default_locate_help')}</div>
      <div className="form-check form-switch mb-3">
        <input className="form-check-input" type="checkbox" id="open" checked={!!form.is_open} onChange={(e) => setForm({ ...form, is_open: e.target.checked })} />
        <label className="form-check-label" htmlFor="open">{t('voting_open')}</label>
      </div>
      <button className="btn btn-warning align-self-start">{t('save')}</button>
    </form>
  );
}
