/** JSON fetch. Throws an Error whose message is a translation key. */
export async function api(url, data, method) {
  let res, out;
  try {
    res = await fetch(url, data === undefined ? { method: method || 'GET', cache: 'no-store' }
      : { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    out = await res.json();
  } catch { throw new Error('server_error'); }
  if (!res.ok) throw Object.assign(new Error(out.error || 'server_error'), { status: res.status });
  return out;
}

/** Crops to a square and shrinks before upload, to keep pictures light on mobile data. */
export async function shrink(file) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(400, side);
  canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
