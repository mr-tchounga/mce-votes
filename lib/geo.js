/* Geolocation helper: works on desktop (macOS/Windows) and mobile (iOS/Android).
   Browsers cannot force the OS location switch, so we (1) trigger the browser prompt,
   (2) detect why it failed, (3) show OS-specific steps and, where the OS allows it, a link to system settings. */
export function platform() {
  const ua = navigator.userAgent, pf = navigator.platform || '';
  return /iPhone|iPad|iPod/.test(ua) || (pf === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios'
    : /Android/.test(ua) ? 'android' : /Mac/.test(pf) ? 'mac' : /Win/.test(pf) ? 'windows' : 'other';
}

// iOS exposes no link to Settings for web pages.
export const settingsLink = (p) => ({
  android: 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end',
  mac: 'x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices',
  windows: 'ms-settings:privacy-location',
}[p] || null);

const position = (options) => new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, ko, options));

/** Resolves {lat, lng, accuracy} or throws {type}. */
export async function locate() {
  if (!window.isSecureContext) throw { type: 'insecure' }; // geolocation needs HTTPS (or localhost)
  if (!navigator.geolocation) throw { type: 'unsupported' };
  let p;
  try {
    p = await position({ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  } catch (e) {
    if (e.code === 1) throw { type: 'denied' };
    try { // desktops often time out with high accuracy: retry with Wi-Fi / network location
      p = await position({ enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 });
    } catch (e2) {
      throw { type: e2.code === 1 ? 'denied' : e2.code === 3 ? 'timeout' : 'unavailable' };
    }
  }
  return { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: Math.round(p.coords.accuracy) };
}
