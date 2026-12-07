'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/components/Admin';
import { useI18n } from '@/components/I18n';
import { EditBar } from '@/components/ui';

export default function Criteria({ params }) {
  const { id } = use(params);
  const { t } = useI18n();
  const { data, run, remove, fail } = useAdmin();
  const [name, setName] = useState('');
  const [score, setScore] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const category = data.categories.find((c) => c.id === Number(id));
  const list = category ? data.criteria.filter((k) => k.category_id === category.id) : [];
  if (!category) return <Link href="/admin/categories">{t('back')}</Link>;
  const complete = category.crit_sum === 100;

  function begin() {
    setDraft(Object.fromEntries(list.map((k) => [k.id, { name: k.name, score: String(k.score) }])));
    setEditing(true);
  }
  function cancel() { setEditing(false); setDraft({}); }
  function patch(id, partial) { setDraft((d) => ({ ...d, [id]: { ...d[id], ...partial } })); }
  async function add(e) {
    e.preventDefault();
    if (await run('addCriterion', { category_id: category.id, name, score: Number(score) })) { setName(''); setScore(''); }
  }
  async function save() {
    if (list.some((k) => !(draft[k.id]?.name || '').trim() || !Number(draft[k.id]?.score))) { fail(new Error('name_required')); return; }
    const changed = list.filter((k) => draft[k.id].name.trim() !== k.name || Number(draft[k.id].score) !== k.score);
    const ordered = [...changed.filter((k) => Number(draft[k.id].score) <= k.score), ...changed.filter((k) => Number(draft[k.id].score) > k.score)];
    for (const k of ordered) {
      if (!await run('setCriterion', { id: k.id, name: draft[k.id].name, score: Number(draft[k.id].score) })) return;
    }
    setEditing(false);
  }
  return (
    <>
      <Link href="/admin/categories">{t('back')}</Link>
      <div className="d-flex justify-content-between align-items-center gap-2 my-2">
        <h1 className="h4 mb-0">{category.name} · {t('criteria')}</h1>
        {!!list.length && <EditBar editing={editing} onEdit={begin} onSave={save} onCancel={cancel} />}
      </div>
      <p className="text-secondary">{t('mode')}: {t(`mode_${category.eff_mode}`)}</p>
      <div className={`alert ${complete ? 'alert-success' : 'alert-warning'}`}>{t('crit_total', { a: category.crit_sum })}{!complete && ` · ${t('must100')}`}</div>
      <form className="row g-2 mb-3" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('crit_name')} aria-label={t('crit_name')} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-8 col-md-3"><input className="form-control" type="number" min="1" max="100" step="1" placeholder={t('crit_score')} aria-label={t('crit_score')} value={score} onChange={(e) => setScore(e.target.value)} required /></div>
        <div className="col-4 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      <ul className="list-group">
        {list.map((k) => (
          <li className="list-group-item d-flex align-items-center gap-3" key={k.id}>
            {editing && draft[k.id] ? (
              <>
                <input className="form-control form-control-sm" aria-label={t('crit_name')} maxLength={120} value={draft[k.id]?.name ?? ''} onChange={(e) => patch(k.id, { name: e.target.value })} required />
                <input className="form-control form-control-sm" style={{ maxWidth: 110 }} type="number" min="1" max="100" step="1" aria-label={t('crit_score')} value={draft[k.id]?.score ?? ''} onChange={(e) => patch(k.id, { score: e.target.value })} required />
                <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${k.name}`} onClick={() => remove('criterion', k.id)}>✕</button>
              </>
            ) : <><span className="flex-grow-1">{k.name}</span><strong>/{k.score}</strong></>}
          </li>))}
        {!list.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </>
  );
}
