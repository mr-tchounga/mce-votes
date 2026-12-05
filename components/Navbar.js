'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from './I18n';

export default function Navbar() {
  const { lang, t, toggle } = useI18n();
  const path = usePathname();
  const item = (href, label, active) => <Link href={href} className={`btn btn-sm ${active ? 'btn-warning' : 'btn-outline-secondary'}`}>{t(label)}</Link>;
  return (
    <nav className="navbar border-bottom sticky-top">
      <div className="container">
        <Link className="navbar-brand brand" href="/">✦ Awards MCE 2026</Link>
        <div className="d-flex align-items-center gap-1">
          {item('/', 'vote', path === '/' || path.startsWith('/vote'))}
          {item('/access', 'access', path.startsWith('/access'))}
          {item('/admin', 'admin', path.startsWith('/admin'))}
          <button className="btn btn-sm btn-outline-light ms-2" onClick={toggle}>{lang === 'fr' ? 'EN' : 'FR'}</button>
        </div>
      </div>
    </nav>
  );
}
