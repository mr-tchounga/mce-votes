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
  const [order, setOrder] = useState([]);
  const [saving, setSaving] = useState(false);
  const category = data.categories.find((c) => c.id === Number(id));
  const list = category ? data.criteria.filter((k) => k.category_id === category.id) : [];
  if (!category) return <Link href="/admin/categories">{t('back')}</Link>;
  const complete = category.crit_sum === 100;
  const positions = new Map(order.map((id, i) => [id, i]));
  const rows = editing ? [...list].sort((a, b) => (positions.get(a.id) ?? order.length) - (positions.get(b.id) ?? order.length)) : list;

  function begin() {
    setDraft({});
    setOrder(list.map((k) => k.id));
    setEditing(true);
  }
  function cancel() { setEditing(false); setDraft({}); setOrder([]); }
  function patch(k, partial) {
    setDraft((d) => ({ ...d, [k.id]: { ...(d[k.id] ?? { name: k.name, score: String(k.score) }), ...partial } }));
  }
  function move(i, step) {
    const ids = rows.map((k) => k.id), target = i + step;
    if (target < 0 || target >= ids.length) return;
    [ids[i], ids[target]] = [ids[target], ids[i]];
    setOrder(ids);
  }
  async function add(e) {
    e.preventDefault();
    if (await run('addCriterion', { category_id: category.id, name, score: Number(score) })) { setName(''); setScore(''); }
  }
  async function save() {
    if (saving) return;
    const edited = list.filter((k) => draft[k.id]);
    if (edited.some((k) => !draft[k.id].name.trim())) { fail(new Error('name_required')); return; }
    if (edited.some((k) => { const points = Number(draft[k.id].score); return !Number.isInteger(points) || points < 1 || points > 100; })) {
      fail(new Error('invalid')); return;
    }
    const changed = edited.filter((k) => draft[k.id].name.trim() !== k.name || Number(draft[k.id].score) !== k.score);
    const ordered = [...changed.filter((k) => Number(draft[k.id].score) <= k.score), ...changed.filter((k) => Number(draft[k.id].score) > k.score)];
    setSaving(true);
    try {
      for (const k of ordered) {
        if (!await run('setCriterion', { id: k.id, name: draft[k.id].name, score: Number(draft[k.id].score) })) return;
      }
      if (rows.some((k, i) => k.id !== list[i].id)
        && !await run('reorderCriteria', { category_id: category.id, ids: rows.map((k) => k.id) })) return;
      cancel();
    } finally { setSaving(false); }
  }
  return (
    <fieldset className="border-0 p-0 m-0" disabled={saving}>
      <Link href="/admin/categories">{t('back')}</Link>
      <div className="d-flex justify-content-between align-items-center gap-2 my-2">
        <h1 className="h4 mb-0">{category.name} · {t('criteria')}</h1>
        {(editing || !!list.length) && <EditBar editing={editing} onEdit={begin} onSave={save} onCancel={cancel} />}
      </div>
      <p className="text-secondary">{t('mode')}: {t(`mode_${category.eff_mode}`)}</p>
      <div className={`alert ${complete ? 'alert-success' : 'alert-warning'}`}>{t('crit_total', { a: category.crit_sum })}{!complete && ` · ${t('must100')}`}</div>
      <form className="row g-2 mb-3" onSubmit={add}>
        <div className="col-12 col-md"><input className="form-control" placeholder={t('crit_name')} aria-label={t('crit_name')} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="col-8 col-md-3"><input className="form-control" type="number" min="1" max="100" step="1" placeholder={t('crit_score')} aria-label={t('crit_score')} value={score} onChange={(e) => setScore(e.target.value)} required /></div>
        <div className="col-4 col-md-auto"><button className="btn btn-warning w-100">{t('add')}</button></div>
      </form>
      {editing && rows.length > 1 && <p className="small text-secondary mb-2">{t('criteria_order_help')}</p>}
      <ul className="list-group">
        {rows.map((k, i) => (
          <li className={`list-group-item d-flex align-items-center gap-2${editing ? ' flex-wrap' : ''}`} key={k.id}>
            {editing ? (
              <>
                <input className="form-control form-control-sm" style={{ flex: '1 1 11rem' }} aria-label={t('crit_name')} maxLength={120} value={draft[k.id]?.name ?? k.name} onChange={(e) => patch(k, { name: e.target.value })} required />
                <input className="form-control form-control-sm" style={{ maxWidth: 75 }} type="number" min="1" max="100" step="1" aria-label={t('crit_score')} value={draft[k.id]?.score ?? k.score} onChange={(e) => patch(k, { score: e.target.value })} required />
                {rows.length > 1 && <div className="btn-group">
                  <button type="button" className="btn btn-sm btn-outline-light" aria-label={t('move_criterion_up', { name: k.name })} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="btn btn-sm btn-outline-light" aria-label={t('move_criterion_down', { name: k.name })} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</button>
                </div>}
                <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`✕ ${k.name}`} onClick={() => remove('criterion', k.id)}>✕</button>
              </>
            ) : <><span className="flex-grow-1">{k.name}</span><strong>/{k.score}</strong></>}
          </li>))}
        {!list.length && <li className="list-group-item text-secondary">{t('empty')}</li>}
      </ul>
    </fieldset>
  );
}
