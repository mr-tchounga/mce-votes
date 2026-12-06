'use client';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { locate } from '@/lib/geo';
import { useI18n } from '@/components/I18n';
import LocationField from '@/components/LocationField';
import { Alert, Avatar, CodeForm, Loading, Steps } from '@/components/ui';

const emptyDetails = { first_name: '', last_name: '', phone: '', group_id: '' };
const filledScores = (scores, id, criteria) => criteria.filter((k) => String(scores[id]?.[k.id] ?? '').trim() !== '').length;
/** Mandatory: every nominee is complete. Optional: at least one, and none left half scored. */
function ratingComplete(nominees, criteria, scores, rateAll) {
  if (nominees.some((n) => { const nFilled = filledScores(scores, n.id, criteria); return nFilled > 0 && nFilled < criteria.length; })) return false;
  const done = nominees.filter((n) => filledScores(scores, n.id, criteria) === criteria.length).length;
  return rateAll ? done === nominees.length : done > 0;
}

export default function Ballot({ params }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [picked, setPicked] = useState([]);
  const [scores, setScores] = useState({});
  const [details, setDetails] = useState(emptyDetails);
  const [location, setLocation] = useState(null);
  const [failure, setFailure] = useState('');
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);

  const load = useCallback(() => api(`/api/ballot/${id}`).then(setData).catch((e) => setLoadError(e.message)), [id]);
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

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (data.category.eff_mode === 'rating') {
      if (!ratingComplete(data.nominees, data.criteria, scores, data.category.rate_all)) return setError('bad_scores');
    } else if (!picked.length) return setError('bad_selection');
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
        // The setup may have changed since the page loaded.
        if (['bad_selection', 'bad_scores', 'not_ready', 'closed'].includes(e.message)) load();
      }
    }
    setSending(false);
  }

  async function unlock(code) {
    setError('');
    try { await api(`/api/ballot/${id}/unlock`, { code }); await load(); } catch (e) { setError(e.message); }
  }

  const back = <Link href="/nominees">{t('back')}</Link>;
  if (!data) return loadError ? <>{back}<div className="mt-3"><Alert message={loadError} /></div></> : <Loading />;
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

      <form onSubmit={submit}>
        <div className="row g-3 mb-4">
          {nominees.map((n) => mode === 'rating' ? (
            <div className="col-12 col-md-6" key={n.id} id={`nominee-${n.id}`}>
              <fieldset className="card h-100"><div className="card-body">
                <div className="d-flex align-items-center gap-3 mb-2"><Avatar nominee={n} /><strong>{n.name}</strong>
                  <span className="ms-auto badge text-bg-warning">{total(n.id)} / 100</span></div>
                {criteria.map((k) => (
                  <label className="d-flex align-items-center gap-2 mb-1" key={k.id}>
                    <span className="flex-grow-1 small">{k.name} <span className="text-secondary">(/{k.score})</span></span>
                    <input className="form-control form-control-sm rate-in" type="number" inputMode="numeric" min="0" max={k.score} step="1" required={!!category.rate_all}
                      aria-label={`${n.name} – ${k.name}`} value={scores[n.id]?.[k.id] ?? ''}
                      onChange={(e) => setScores({ ...scores, [n.id]: { ...scores[n.id], [k.id]: e.target.value } })} />
                  </label>))}
              </div></fieldset>
            </div>
          ) : (
            <div className="col-6 col-md-3" key={n.id}>
              <label className="card h-100 text-center pick"><span className="card-body d-flex flex-column align-items-center gap-2">
                <Avatar nominee={n} />
                <span className="fw-bold">{n.name}</span>
                <input className="form-check-input mt-auto" type={mode === 'single' ? 'radio' : 'checkbox'} name="nominee" required={mode === 'single'}
                  checked={picked.includes(n.id)} onChange={(e) => choose(n.id, e.target.checked)} />
              </span></label>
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
          <div className="col-12"><Alert message={error} /><button className="btn btn-warning w-100 fw-bold" disabled={sending}>{t('ok_btn')}</button></div>
        </div></div></div>
      </form>
    </>
  );
}
