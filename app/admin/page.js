'use client';
import { useState } from 'react';
import { shrinkWide } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import ModeSelect from '@/components/ModeSelect';

/** Epoch milliseconds to the value a datetime-local input expects, in this browser's time zone. */
const toLocal = (ms) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export default function Event() {
  const { t } = useI18n();
  const { data, run, fail } = useAdmin();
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
      <h2 className="h6 border-top pt-3">{t('welcome_page')}</h2>
      <label className="form-label" htmlFor="tagline">{t('tagline')}</label>
      <textarea className="form-control mb-3" id="tagline" rows="2" maxLength={240} placeholder={t('hero_default')} value={form.tagline} onChange={set('tagline')} />
      <label className="form-label" htmlFor="info">{t('event_info')}</label>
      <input className="form-control mb-3" id="info" maxLength={160} placeholder={t('event_info_ph')} value={form.event_info} onChange={set('event_info')} />
      <label className="form-label" htmlFor="ends">{t('ends_at')}</label>
      <input className="form-control mb-1" id="ends" type="datetime-local" value={toLocal(form.ends_at)}
        onChange={(e) => setForm({ ...form, ends_at: e.target.value ? new Date(e.target.value).getTime() : null })} />
      <div className="form-text mb-3">{t('ends_help')}</div>
      <label className="form-label" htmlFor="banner">{t('banner')}</label>
      <div className="d-flex gap-2 mb-3">
        <input className="form-control" id="banner" type="file" accept="image/*" onChange={async (e) => {
          const input = e.target;
          if (!input.files[0]) return;
          try { await run('setBanner', { photo: await shrinkWide(input.files[0]) }); } catch { fail(new Error('bad_photo')); }
          input.value = '';
        }} />
        {!!data.settings.banner_v && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => run('setBanner', { photo: '' })}>{t('remove_banner')}</button>}
      </div>
      <div className="form-check form-switch mb-1">
        <input className="form-check-input" type="checkbox" id="ranking" checked={!!form.show_ranking} onChange={(e) => setForm({ ...form, show_ranking: e.target.checked ? 1 : 0 })} />
        <label className="form-check-label" htmlFor="ranking">{t('show_ranking')}</label>
      </div>
      <div className="form-text mb-3">{t('show_ranking_help')}</div>
      <button className="btn btn-warning align-self-start">{t('save')}</button>
    </form>
  );
}
