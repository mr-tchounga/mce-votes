'use client';
import { useI18n } from './I18n';

export function Avatar({ nominee, size = 64 }) {
  const box = { width: size, height: size, fontSize: size / 3.2 };
  if (nominee.photo_v) return <img className="avatar" style={box} src={`/api/photo/${nominee.id}?v=${nominee.photo_v}`} alt="" />;
  const hue = [...nominee.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const initials = nominee.name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span className="avatar" style={{ ...box, '--h': hue }}>{initials}</span>;
}

export function Steps({ current }) {
  const { t } = useI18n();
  return <div className="steps mb-4">{['s1', 's2', 's3'].map((k, i) => <span key={k} className={current > i ? 'on' : ''}>{i + 1}. {t(k)}</span>)}</div>;
}

export function Alert({ kind = 'danger', message, params }) {
  const { t } = useI18n();
  return message ? <div className={`alert alert-${kind}`} role="alert">{t(message, params)}</div> : null;
}

/** Read-only until Edit. Save and Cancel then apply or drop the draft. Omit save when the only action applies immediately. */
export function EditBar({ editing, onEdit, onSave, onCancel, submit = false, save = true }) {
  const { t } = useI18n();
  if (!editing) return <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onEdit}>✎ {t('edit')}</button>;
  return (
    <div className="d-flex gap-2">
      {save && <button type={submit ? 'submit' : 'button'} className="btn btn-sm btn-warning" onClick={submit ? undefined : onSave}>{t('save')}</button>}
      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onCancel}>{t('cancel')}</button>
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return <p className="text-secondary text-center py-5">{t('loading')}</p>;
}

/** A small card with one code or key field. */
export function CodeForm({ title, subtitle, type = 'text', uppercase, error, onSubmit }) {
  const { t } = useI18n();
  return (
    <div className="card mx-auto mt-3" style={{ maxWidth: 380 }}><div className="card-body">
      <h1 className="h4">{title}</h1>
      {subtitle && <p className="text-secondary">{subtitle}</p>}
      <Alert message={error} />
      <form className="d-flex gap-2" onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.target).get('value')); }}>
        <input className={`form-control ${uppercase ? 'text-uppercase' : ''}`} name="value" type={type} maxLength={uppercase ? 6 : undefined}
          style={uppercase ? { letterSpacing: 3 } : undefined} aria-label={title} autoComplete="off" required autoFocus />
        <button className="btn btn-warning">{t('enter')}</button>
      </form>
    </div></div>
  );
}
