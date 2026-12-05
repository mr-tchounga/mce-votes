'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';

export default function Criteria({ params }) {
  const { id } = use(params);
  const { t } = useI18n();
  const { data, run, remove } = useAdmin();
  const [name, setName] = useState('');
  const [score, setScore] = useState('');
  const category = data.categories.find((c) => c.id === Number(id));
  if (!category) return <Link href="/admin/categories">{t('back')}</Link>;
  const list = data.criteria.filter((k) => k.category_id === category.id);
  const complete = category.crit_sum === 100;

  async function add(e) {
    e.preventDefault();
    if (await run('addCriterion', { category_id: category.id, name, score: Number(score) })) { setName(''); setScore(''); }
  }
  return (
    <>
      <Link href="/admin/categories">{t('back')}</Link>
      <h1 className="h4 my-2">{category.name} · {t('criteria')}</h1>
      <div className={`alert ${complete ? 'alert-success' : 'alert-warning'}`}>{t('crit_total', { a: category.crit_sum })}{!complete && ` · ${t('must100')}`}</div>
      <form className="row g-2 mb-3" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('crit_name')} aria-label={t('crit_name')} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-8 col-md-3"><input className="form-control" type="number" min="1" max="100" step="1" placeholder={t('crit_score')} aria-label={t('crit_score')} value={score} onChange={(e) => setScore(e.target.value)} required /></div>
        <div className="col-4 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {list.map((k) => (
          <li className="list-group-item d-flex align-items-center gap-3" key={k.id}>
            <span className="flex-grow-1">{k.name}</span><strong>/{k.score}</strong>
            <button className="btn btn-sm btn-outline-danger" aria-label={`✕ ${k.name}`} onClick={() => remove('criterion', k.id)}>✕</button>
          </li>))}
        {!list.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
