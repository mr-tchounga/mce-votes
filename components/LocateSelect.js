'use client';
import { useI18n } from './I18n';

/** With `inherit` (0 or 1), adds an empty "use the event setting" choice. */
export default function LocateSelect({ inherit, className = '', ...props }) {
  const { t } = useI18n();
  const label = (v) => t(Number(v) ? 'locate_on' : 'locate_off');
  return (
    <select className={`form-select ${className}`} aria-label={t('default_locate')} {...props}>
      {inherit != null && <option value="">{t('locate_inherit', { m: label(inherit) })}</option>}
      <option value="1">{t('locate_on')}</option>
      <option value="0">{t('locate_off')}</option>
    </select>
  );
}
