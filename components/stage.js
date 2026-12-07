'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client';
import { useI18n } from './I18n';
import { Avatar } from './ui';

/** Loads /api/public once. Returns [data, errorKey]. */
export function usePublic() {
  const [state, setState] = useState([null, '']);
  useEffect(() => { api('/api/public').then((d) => setState([d, ''])).catch((e) => setState([null, e.message])); }, []);
  return state;
}

/** Brings its content in when it scrolls into view. Always visible with reduced motion (see CSS). */
export function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) { setSeen(true); return undefined; }
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); watch.disconnect(); } }, { threshold: 0.12 });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={ref} className={`reveal ${seen ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

export function Countdown({ until }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, Math.floor((until - now) / 1000));
  if (!left) return <p className="hero-status">{t('closed')}</p>;
  const parts = [[Math.floor(left / 86400), 'days'], [Math.floor(left / 3600) % 24, 'hours'], [Math.floor(left / 60) % 60, 'minutes'], [left % 60, 'seconds']];
  return (
    <div className="countdown">
      <p className="mb-2">{t('closes_in')}</p>
      <div role="timer">
        {parts.map(([value, label]) => (
          <span className="count" key={label}><b key={value}>{String(value).padStart(2, '0')}</b><small>{t(label)}</small></span>))}
      </div>
    </div>
  );
}

/** Responsibilities are stored one per line, and a leading hyphen is only the bullet. */
export const roleList = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);

export function NomineeFacts({ nominee, collapsible = false, showYears = true }) {
  const { t } = useI18n();
  const years = showYears ? nominee.years : null;
  const roles = roleList(nominee.roles);
  if (years == null && !roles.length && !nominee.about) return null;
  const facts = (
    <div className="facts">
      {years != null && <p><span className="label">{t('years')}</span> {t('years_n', { n: years })}</p>}
      {!!roles.length && (
        <>
          <p className="label">{t('roles')}</p>
          <ul role="list">{roles.map((role, i) => <li key={i}>{role}</li>)}</ul>
        </>
      )}
      {nominee.about && <p className="about">“{nominee.about}”</p>}
    </div>
  );
  return collapsible ? (
    <details className="nominee-details">
      <summary aria-label={t('view_nominee_details', { name: nominee.name })}>{t('view_details')}</summary>
      {facts}
    </details>
  ) : facts;
}

export function NomineeCard({ nominee, category, canVote, inCategory = false }) {
  const { t } = useI18n();
  const { group_name: group, years } = nominee;
  const tenure = inCategory && years != null ? t(years === 1 ? 'service_year_one' : 'service_year_many', { n: years }) : '';
  const place = group && tenure ? `${group} (${tenure})` : group || tenure;
  return (
    <article className="nominee">
      <div className="portrait"><Avatar nominee={nominee} size={160} /></div>
      <h3>{nominee.name}</h3>
      {place && <p className="place">{place}</p>}
      {!inCategory && <p>{category.name}</p>}
      <NomineeFacts nominee={nominee} collapsible={!inCategory} showYears={!inCategory} />
      {canVote && (
        <Link className="btn btn-warning w-100" href={`/vote/${category.id}?n=${nominee.id}`} aria-label={`${t(category.eff_mode === 'rating' ? 'rate_action' : 'vote_action')} ${nominee.name}`}>
          {t(category.eff_mode === 'rating' ? 'rate_action' : 'vote_action')}
        </Link>)}
    </article>
  );
}
