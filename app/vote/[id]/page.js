'use client';
import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { locate } from '@/lib/geo';
import { useI18n } from '@/components/I18n';
import LocationField from '@/components/LocationField';
import { NomineeFacts } from '@/components/stage';
import { Alert, Avatar, CodeForm, Loading, Steps } from '@/components/ui';

const emptyDetails = { first_name: '', last_name: '', phone: '', group_id: '' };
const PHONE = /^(\+?237)?[26]\d{8}$/;
const blankScore = (scores, nominee, criterion) => String(scores[nominee]?.[criterion] ?? '').trim() === '';

/** Why a rating ballot cannot be sent, or null when it can. Names the nominee and the criteria. */
function ratingIssue(nominees, criteria, scores, rateAll) {
  for (const n of nominees) {
    for (const k of criteria) {
      if (blankScore(scores, n.id, k.id)) continue;
      const num = Number(scores[n.id][k.id]);
      if (!Number.isInteger(num) || num < 0 || num > k.score) return { key: 'rate_range', params: { name: n.name, criterion: k.name, max: k.score }, mark: [`${n.id}:${k.id}`] };
    }
  }
  const partial = nominees.find((n) => criteria.some((k) => !blankScore(scores, n.id, k.id)) && criteria.some((k) => blankScore(scores, n.id, k.id)));
  if (partial) {
    const missing = criteria.filter((k) => blankScore(scores, partial.id, k.id));
    return { key: 'rate_partial', params: { name: partial.name, criteria: missing.map((k) => k.name).join(', ') }, mark: missing.map((k) => `${partial.id}:${k.id}`) };
  }
  const missing = nominees.filter((n) => criteria.some((k) => blankScore(scores, n.id, k.id)));
  if (rateAll && missing.length) {
    return { key: 'rate_missing', params: { names: missing.map((n) => n.name).join(', ') }, mark: missing.flatMap((n) => criteria.filter((k) => blankScore(scores, n.id, k.id)).map((k) => `${n.id}:${k.id}`)) };
  }
  if (!rateAll && missing.length === nominees.length) {
    return { key: 'rate_none', mark: nominees.flatMap((n) => criteria.map((k) => `${n.id}:${k.id}`)) };
  }
  return null;
}

export default function Ballot({ params }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [errorParams, setErrorParams] = useState({});
  const [invalid, setInvalid] = useState([]);
  const notice = useRef(null);
  const [picked, setPicked] = useState([]);
  const [scores, setScores] = useState({});
  const [details, setDetails] = useState(emptyDetails);
  const [location, setLocation] = useState(null);
  const [failure, setFailure] = useState('');
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);

  const load = useCallback(() => api(`/api/ballot/${id}`).then((ballot) => {
    setLoadError('');
    setData(ballot);
  }).catch((e) => {
    setLoadError(e.message);
    if (e.message === 'not_started') setData(null);
  }), [id]);
  useEffect(() => { load(); }, [load]);
  // Arriving from a nominee card (?n=12): tick that nominee, or open their rating card.
  const loaded = !!data?.nominees;
  useEffect(() => {
    if (!loaded) return;
    const wanted = Number(new URLSearchParams(window.location.search).get('n'));
    if (!data.nominees.some((n) => n.id === wanted)) return;
    if (data.category.eff_mode === 'rating') document.getElementById(`nominee-${wanted}`)?.scrollIntoView({ block: 'center' });
    else setPicked([wanted]);
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  async function ask() {
    setLocating(true); setFailure('');
    try {
      const position = await locate();
      setLocation(position);
      return position;
    } catch (e) { setFailure(e.type || 'unavailable'); return null; }
    finally { setLocating(false); }
  }

  function reject(key, params = {}, mark = []) {
    setError(key);
    setErrorParams(params);
    setInvalid(mark);
    setSending(false);
    requestAnimationFrame(() => notice.current?.scrollIntoView({ block: 'center' }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setErrorParams({});
    setInvalid([]);
    if (data.category.eff_mode === 'rating') {
      const issue = ratingIssue(data.nominees, data.criteria, scores, data.category.rate_all);
      if (issue) return reject(issue.key, issue.params, issue.mark);
    } else if (!picked.length) return reject('pick_required');
    const first = details.first_name.trim(), last = details.last_name.trim();
    if (!first || !last) return reject('vote_name');
    if (!PHONE.test(details.phone.replace(/[\s.-]/g, ''))) return reject('vote_phone');
    if (!details.group_id) return reject('vote_group', { g: t(data.settings.level === 'district' ? 'district' : 'parish') });
    setSending(true);
    const needsLocation = !!data.category.eff_locate;
    const position = needsLocation ? (location || (await ask())) : null; // ask now if the voter has not shared it yet
    if (!needsLocation || position) {
      try {
        await api('/api/vote', { category_id: data.category.id, ...details, ...(position || {}), nominees: picked, scores });
        router.push('/vote/done');
        return;
      } catch (e) {
        setError(e.message);
        setErrorParams({});
        setInvalid([]);
        // The setup may have changed since the page loaded.
        if (['bad_selection', 'bad_scores', 'not_ready', 'not_started', 'closed'].includes(e.message)) load();
      }
    }
    setSending(false);
  }

  async function unlock(code) {
    setError('');
    try { await api(`/api/ballot/${id}/unlock`, { code }); await load(); } catch (e) { setError(e.message); }
  }

  const back = <Link href="/nominees">{t('back')}</Link>;
  if (!data) return loadError ? <>{back}<div className="mt-3"><Alert message={loadError} />
    {loadError === 'not_started' && <button className="btn btn-outline-warning" type="button" onClick={load}>{t('retry')}</button>}
  </div></> : <Loading />;
  if (data.locked) return <>{back}<CodeForm title={`🔒 ${data.category.name}`} subtitle={t('unlock_s')} uppercase error={error} onSubmit={unlock} /></>;

  const { category, nominees, criteria, groups, settings } = data;
  const mode = category.eff_mode;
  const group = t(settings.level === 'district' ? 'district' : 'parish');
  const field = (name) => ({ name, value: details[name], required: true, onChange: (e) => setDetails({ ...details, [name]: e.target.value }) });
  const total = (nominee) => criteria.reduce((sum, k) => sum + (Number(scores[nominee]?.[k.id]) || 0), 0);
  const choose = (nominee, checked) => setPicked(mode === 'single' ? [nominee] : checked ? [...picked, nominee] : picked.filter((x) => x !== nominee));

  return (
    <>
      <Steps current={2} />
      {back}
      <h2 className="h4 my-2">{category.name} <span className="badge text-bg-secondary fs-6">{t(`mode_${mode}`)}</span></h2>
      <p className="text-secondary">{t(mode === 'single' ? 'pick_one' : mode === 'multiple' ? 'pick_many' : category.rate_all ? 'rate_all' : 'rate_some')}</p>

      <form noValidate onSubmit={submit}>
        <div className="row g-3 mb-4">
          {nominees.map((n) => mode === 'rating' ? (
            <div className="col-12 col-md-6" key={n.id} id={`nominee-${n.id}`}>
              <fieldset className={`card h-100 ${criteria.some((k) => invalid.includes(`${n.id}:${k.id}`)) ? 'border-danger' : ''}`}><div className="card-body">
                <div className="d-flex align-items-center gap-3 mb-2"><Avatar nominee={n} />
                  <div><strong className="d-block">{n.name}</strong>{n.group_name && <small className="text-secondary">{n.group_name}</small>}<NomineeFacts nominee={n} /></div>
                  <span className="ms-auto badge text-bg-warning">{total(n.id)} / 100</span></div>
                {criteria.map((k) => (
                  <label className="d-flex align-items-center gap-2 mb-1" key={k.id}>
                    <span className="flex-grow-1 small">{k.name} <span className="text-secondary">(/{k.score})</span></span>
                    <input className={`form-control form-control-sm rate-in ${invalid.includes(`${n.id}:${k.id}`) ? 'is-invalid' : ''}`} type="number" inputMode="numeric" min="0" max={k.score} step="1"
                      aria-invalid={invalid.includes(`${n.id}:${k.id}`) || undefined} aria-label={`${n.name} – ${k.name}`} value={scores[n.id]?.[k.id] ?? ''}
                      onChange={(e) => { setScores({ ...scores, [n.id]: { ...scores[n.id], [k.id]: e.target.value } }); setError(''); setInvalid([]); }} />
                  </label>))}
              </div></fieldset>
            </div>
          ) : (
            <div className="col-6 col-md-3" key={n.id}>
              <div className="card h-100 text-center pick"><div className="card-body d-flex flex-column align-items-center gap-2">
                <label className="d-flex flex-column align-items-center gap-2 w-100" htmlFor={`pick-${n.id}`}>
                  <Avatar nominee={n} />
                  <span className="fw-bold">{n.name}</span>
                  {n.group_name && <span className="small text-secondary">{n.group_name}</span>}
                </label>
                <NomineeFacts nominee={n} />
                <input id={`pick-${n.id}`} className="form-check-input mt-auto" type={mode === 'single' ? 'radio' : 'checkbox'} name="nominee"
                  checked={picked.includes(n.id)} onChange={(e) => choose(n.id, e.target.checked)} />
              </div></div>
            </div>
          ))}
        </div>

        <div className="card mx-auto" style={{ maxWidth: 560 }}><div className="card-body"><div className="row g-2">
          <div className="col-6"><input className="form-control" placeholder={t('first_name')} aria-label={t('first_name')} maxLength={80} autoComplete="given-name" {...field('first_name')} /></div>
          <div className="col-6"><input className="form-control" placeholder={t('last_name')} aria-label={t('last_name')} maxLength={80} autoComplete="family-name" {...field('last_name')} /></div>
          <div className="col-12 col-sm-6"><input className="form-control" type="tel" inputMode="tel" placeholder={t('phone')} aria-label={t('phone')} autoComplete="tel" {...field('phone')} /></div>
          <div className="col-12 col-sm-6">
            <select className="form-select" aria-label={group} {...field('group_id')}>
              <option value="">{t('select_group', { g: group })}</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </div>
          {!!category.eff_locate && <div className="col-12"><LocationField location={location} failure={failure} busy={locating} ask={ask} /></div>}
          <div className="col-12" ref={notice}><Alert message={error} params={errorParams} /><button className="btn btn-warning w-100 fw-bold" disabled={sending}>{t('ok_btn')}</button></div>
        </div></div></div>
      </form>
    </>
  );
}
