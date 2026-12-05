'use client';
import { useI18n } from './I18n';

/** With `inherit`, adds an empty "use the event mode" choice. */
export default function ModeSelect({ inherit, className = '', ...props }) {
  const { t } = useI18n();
  return (
    <select className={`form-select ${className}`} aria-label={t('default_mode')} {...props}>
      {inherit && <option value="">{t('mode_default', { m: t(`mode_${inherit}`) })}</option>}
      {['single', 'multiple', 'rating'].map((m) => <option key={m} value={m}>{t(`mode_${m}`)}</option>)}
    </select>
  );
}
