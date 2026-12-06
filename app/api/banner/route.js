import { route } from '@/lib/http';
import { one } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const s = await one('SELECT banner FROM settings');
  if (!s?.banner) return new Response(null, { status: 404 });
  const [head, data] = s.banner.split(',');
  return new Response(Buffer.from(data, 'base64'), {
    headers: { 'Content-Type': head.slice(5).split(';')[0], 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
});
