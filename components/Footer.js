'use client';
import Link from 'next/link';
import { useI18n } from './I18n';

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="site-footer text-center text-secondary small">
      <div className="d-flex justify-content-center gap-3 mb-1">
        <Link href="/access">{t('access')}</Link><Link href="/admin">{t('admin')}</Link>
      </div>
      {t('copyright')}
    </footer>
  );
}
