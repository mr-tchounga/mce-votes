'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from './I18n';

const PUBLIC = [['/', 'home', HomeIcon], ['/nominees', 'nominees', PeopleIcon], ['/ranking', 'ranking', PodiumIcon]];

function HomeIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 4l8 7.5" /><path d="M7 10.5V20h10v-9.5" /></svg>;
}
function PeopleIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3" /><path d="M5.5 19c1.1-3 3.2-4.5 6.5-4.5s5.4 1.5 6.5 4.5" /></svg>;
}
function PodiumIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16" /><path d="M7 20V12h3v8" /><path d="M14 20V8h3v12" /><path d="M10.5 20V5h3v15" /></svg>;
}

export default function Navbar() {
  const { lang, t, toggle } = useI18n();
  const path = usePathname();
  const staff = path.startsWith('/admin') || path.startsWith('/access');
  const current = (href) => (path === href ? 'page' : undefined);
  return (
    <>
      <header className="site-header">
        <div className="container site-bar">
          <Link className="site-brand" href="/">✦ Awards MCE 2026</Link>
          <nav className="site-nav" aria-label="main">
            {PUBLIC.map(([href, label]) => <Link key={href} href={href} className="site-link" aria-current={current(href)}>{t(label)}</Link>)}
          </nav>
          {!staff && <Link href="/nominees" className="btn btn-sm btn-warning site-cta">{t('vote')}</Link>}
          <button className="btn btn-sm btn-outline-light" onClick={toggle}>{lang === 'fr' ? 'EN' : 'FR'}</button>
        </div>
      </header>
      {!staff && (
        <nav className="site-tabs" aria-label="mobile">
          {PUBLIC.map(([href, label, Icon]) => (
            <Link key={href} href={href} className="site-link" aria-current={current(href)}><Icon />{t(label)}</Link>))}
        </nav>)}
    </>
  );
}
