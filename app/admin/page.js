'use client';
import { useState } from 'react';
import { putFile, shrinkWide } from '@/lib/client';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import ModeSelect from '@/components/ModeSelect';
import { EditBar } from '@/components/ui';

/** Epoch milliseconds to the value a datetime-local input expects, in this browser's time zone. */
const toLocal = (ms) => {
  if (ms == null) return '';
  const date = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function Event() {
  const { t } = useI18n();
  const { data, run, fail, reload, setNotice } = useAdmin();
  const [form, setForm] = useState(data.settings);
  const [editing, setEditing] = useState(false);
  const [importing, setImporting] = useState(false);
  const shown = editing ? form : data.settings;
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setDate = (key) => (e) => {
    const value = e.currentTarget.value;
    setForm((draft) => ({ ...draft, [key]: value ? new Date(value).getTime() : null }));
  };
  async function save(e) {
    e.preventDefault();
    if (await run('saveEvent', form)) setEditing(false);
  }
  return (
    <form className="card card-body" onSubmit={save}>
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h4 mb-0">{t('event')}</h1>
        <EditBar editing={editing} submit onEdit={() => { setForm(data.settings); setEditing(true); }} onCancel={() => setEditing(false)} />
      </div>
      <fieldset disabled={!editing} className="border-0 p-0 m-0">
      <label className="form-label" htmlFor="title">{t('event_title')}</label>
      <input className="form-control mb-3" id="title" value={shown.title} onChange={set('title')} required />
      <label className="form-label" htmlFor="level">{t('level')}</label>
      <select className="form-select mb-3" id="level" value={shown.level} onChange={set('level')}>
        <option value="parish">{t('lvl_parish')}</option><option value="district">{t('lvl_district')}</option>
      </select>
      <label className="form-label">{t('default_mode')}</label>
      <ModeSelect className="mb-1" value={shown.mode} onChange={set('mode')} />
      <div className="form-text mb-3">{t('default_mode_help')}</div>
      <div className="form-check form-switch mb-1">
        <input className="form-check-input" type="checkbox" id="locate" checked={!!Number(shown.locate)} onChange={(e) => setForm({ ...form, locate: e.target.checked ? 1 : 0 })} />
        <label className="form-check-label" htmlFor="locate">{t('default_locate')}</label>
      </div>
      <div className="form-text mb-3">{t('default_locate_help')}</div>
      <div className="form-check form-switch mb-3">
        <input className="form-check-input" type="checkbox" id="open" checked={!!shown.is_open} onChange={(e) => setForm({ ...form, is_open: e.target.checked })} />
        <label className="form-check-label" htmlFor="open">{t('voting_open')}</label>
      </div>
      {[['starts_at', 'starts_help'], ['ends_at', 'ends_help']].map(([key, help]) => (
        <div className="mb-3" key={key}>
          <label className="form-label" htmlFor={key}>{t(key)}</label>
          <input className="form-control mb-1" id={key} type="datetime-local" value={toLocal(shown[key])} onChange={setDate(key)} aria-describedby={help} />
          <div className="form-text" id={help}>{t(help)}</div>
        </div>
      ))}
      <h2 className="h6 border-top pt-3">{t('welcome_page')}</h2>
      <label className="form-label" htmlFor="tagline">{t('tagline')}</label>
      <textarea className="form-control mb-3" id="tagline" rows="2" maxLength={240} placeholder={t('hero_default')} value={shown.tagline || ''} onChange={set('tagline')} />
      <label className="form-label" htmlFor="info">{t('event_info')}</label>
      <input className="form-control mb-3" id="info" maxLength={160} placeholder={t('event_info_ph')} value={shown.event_info || ''} onChange={set('event_info')} />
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
        <input className="form-check-input" type="checkbox" id="ranking" checked={!!shown.show_ranking} onChange={(e) => setForm({ ...form, show_ranking: e.target.checked ? 1 : 0 })} />
        <label className="form-check-label" htmlFor="ranking">{t('show_ranking')}</label>
      </div>
      <div className="form-text mb-3">{t('show_ranking_help')}</div>
      </fieldset>
      <div className="border-top pt-3">
        <h2 className="h6">{t('import_db')}</h2>
        <p className="form-text mb-2">{t('import_db_help')}</p>
        <input className="form-control" id="import-db" type="file" accept=".db,application/x-sqlite3,application/octet-stream" disabled={importing}
          onChange={async (e) => {
            const input = e.target;
            const file = input.files?.[0];
            input.value = '';
            if (!file) return;
            if (!confirm(t('import_db_confirm'))) return;
            setImporting(true);
            setNotice(null);
            try {
              await putFile('/api/admin/database', file);
              const next = await reload();
              if (next?.settings) setForm(next.settings);
              setNotice({ kind: 'success', message: 'import_db_ok' });
            } catch (err) {
              fail(err);
            } finally {
              setImporting(false);
            }
          }} />
      </div>
    </form>
  );
}
