'use client';
import { useI18n } from './I18n';

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="site-footer text-center text-secondary small">{t('copyright')}</footer>
  );
}
