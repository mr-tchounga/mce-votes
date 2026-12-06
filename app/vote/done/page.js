'use client';
import Link from 'next/link';
import { useI18n } from '@/components/I18n';

export default function Done() {
  const { t } = useI18n();
  return <div className="text-center py-5"><div className="display-3">✓</div><p className="lead">{t('done')}</p><Link className="btn btn-warning" href="/nominees">{t('again')}</Link></div>;
}
