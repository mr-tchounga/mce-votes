'use client';
import Link from 'next/link';
import { useI18n } from '@/components/I18n';
import { Alert, Avatar, Loading } from '@/components/ui';
import { Countdown, NomineeCard, Reveal, usePublic } from '@/components/stage';

export default function Welcome() {
  const { t } = useI18n();
  const [data, error] = usePublic();
  if (!data) return <div className="container py-4">{error ? <Alert message={error} /> : <Loading />}</div>;
  const { settings, categories, nominees, groups } = data;
  const byId = new Map(categories.map((c) => [c.id, c]));
  const stats = [[categories.length, 'n_categories'], [categories.reduce((a, c) => a + c.n, 0), 'n_nominees'], [groups, settings.level === 'district' ? 'n_district' : 'n_parish']];

  return (
    <>
      <section className="hero-stage" style={settings.banner_v ? { '--banner': `url(/api/banner?v=${settings.banner_v})` } : undefined}>
        <div className="beam beam-left" aria-hidden="true" /><div className="beam beam-right" aria-hidden="true" />
        <div className="container hero-body">
          <h1>{settings.title}</h1>
          <p className="hero-tagline">{settings.tagline || t('hero_default')}</p>
          {settings.event_info && <p className="hero-info">{settings.event_info}</p>}
          {settings.scheduled ? <Countdown key="opening" until={settings.starts_at} checkedAt={settings.checked_at} opening />
            : !settings.accepting ? <p className="hero-status">{t('closed')}</p>
            : settings.ends_at != null ? <Countdown key="closing" until={settings.ends_at} checkedAt={settings.checked_at} />
            : <p className="hero-status">{t('voting_is_open')}</p>}
          <div className="hero-actions">
            {settings.accepting && <Link href="/nominees" className="btn btn-lg btn-warning">{t('vote_now')}</Link>}
            <Link href={settings.show_ranking ? '/ranking' : '/nominees'} className="btn btn-lg btn-outline-light">{t(settings.show_ranking ? 'ranking' : 'see_nominees')}</Link>
          </div>
        </div>
      </section>

      <div className="container">
        <dl className="stats">
          {stats.map(([n, label]) => <div key={label}><dt>{t(label)}</dt><dd>{n}</dd></div>)}
        </dl>

        <section className="block">
          <Reveal><h2>{t('categories_title')}</h2></Reveal>
          <div className="category-grid">
            {categories.map((c, i) => {
              const faces = nominees.filter((n) => n.category_id === c.id).slice(0, 4);
              return (
                <Reveal key={c.id} delay={(i % 3) * 90}>
                  <Link className="category-tile" href={c.locked && !faces.length ? `/vote/${c.id}` : `/nominees?c=${c.id}`}>
                    <h3>{c.locked && '🔒 '}{c.name}</h3>
                    <span>{t('nn', { n: c.n })}</span>
                    <span>{t(c.eff_mode === 'single' ? 'pick_one' : c.eff_mode === 'multiple' ? 'pick_many' : c.rate_all ? 'rate_all' : 'rate_some')}</span>
                    <div className="faces">{faces.map((n) => <Avatar key={n.id} nominee={n} size={40} />)}</div>
                  </Link>
                </Reveal>);
            })}
          </div>
          {!categories.length && <p className="text-secondary">{t('nocat')}</p>}
        </section>

        {!!nominees.length && (
          <section className="block">
            <Reveal className="block-head"><h2>{t('meet')}</h2><Link href="/nominees">{t('see_all')}</Link></Reveal>
            <Reveal>
              <div className="strip">
                {nominees.slice(0, 12).map((n) => <NomineeCard key={n.id} nominee={n} category={byId.get(n.category_id)} canVote={settings.accepting && byId.get(n.category_id).ready} />)}
              </div>
            </Reveal>
          </section>)}

        <section className="block">
          <Reveal><h2>{t('how')}</h2></Reveal>
          <ol className="how">
            {[1, 2, 3].map((i) => (
              <li key={i}>
                <Reveal className="how-card" delay={(i - 1) * 120}>
                  <span className="how-n" aria-hidden="true">{i}</span>
                  <h3>{t(`how${i}`)}</h3>
                  <p>{t(`how${i}d`)}</p>
                </Reveal>
              </li>))}
          </ol>
        </section>
      </div>
    </>
  );
}
