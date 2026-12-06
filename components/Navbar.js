'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from './I18n';

const PUBLIC = [['/', 'home'], ['/nominees', 'nominees'], ['/ranking', 'ranking']];

export default function Navbar() {
  const { lang, t, toggle } = useI18n();
  const path = usePathname();
  const staff = path.startsWith('/admin') || path.startsWith('/access');
  const links = PUBLIC.map(([href, label]) => (
    <Link key={href} href={href} className="site-link" aria-current={path === href ? 'page' : undefined}>{t(label)}</Link>));
  return (
    <>
      <header className="site-header">
        <div className="container site-bar">
          <Link className="site-brand" href="/">✦ Awards MCE 2026</Link>
          <nav className="site-nav" aria-label="main">{links}</nav>
          {!staff && <Link href="/nominees" className="btn btn-sm btn-warning site-cta">{t('vote')}</Link>}
          <button className="btn btn-sm btn-outline-light" onClick={toggle}>{lang === 'fr' ? 'EN' : 'FR'}</button>
        </div>
      </header>
      {!staff && <nav className="site-tabs" aria-label="mobile">{links}</nav>}
    </>
  );
}
