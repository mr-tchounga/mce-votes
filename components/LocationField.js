'use client';
import { useEffect, useState } from 'react';
import { platform, settingsLink } from '@/lib/geo';
import { useI18n } from './I18n';

/** Button, status and OS-specific help. `ask` captures the position. */
export default function LocationField({ location, failure, busy, ask }) {
  const { t } = useI18n();
  const [os, setOs] = useState('other');
  useEffect(() => { setOs(platform()); }, []);
  // Retry by itself once the user allows location in the browser.
  useEffect(() => {
    if (failure !== 'denied') return;
    let status;
    navigator.permissions?.query({ name: 'geolocation' }).then((s) => { status = s; s.onchange = () => { if (s.state === 'granted') ask(); }; }).catch(() => {});
    return () => { if (status) status.onchange = null; };
  }, [failure]); // eslint-disable-line react-hooks/exhaustive-deps

  const link = settingsLink(os);
  return (
    <div>
      <button type="button" className={`btn w-100 ${location ? 'btn-success' : 'btn-outline-warning'}`} disabled={busy} onClick={ask}>📍 {t('loc')}</button>
      <div className={`small mt-1 ${failure ? 'text-danger' : 'text-success'}`} role="status">
        {busy ? '…' : failure ? t(`geo_${failure}`) : location ? `✓ ${t('locok')} (±${location.accuracy} m)` : t('geo_required')}
      </div>
      {failure && (
        <div className="alert alert-warning mt-2">
          <p className="mb-2">{t(`steps_${os}`)}</p>
          {link && ['denied', 'unavailable', 'timeout'].includes(failure) && <a className="btn btn-sm btn-warning me-2" href={link}>{t('open_settings')}</a>}
          <button type="button" className="btn btn-sm btn-outline-dark" onClick={ask}>{t('retry')}</button>
        </div>
      )}
    </div>
  );
}
