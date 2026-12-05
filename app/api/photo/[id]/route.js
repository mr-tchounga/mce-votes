import { route } from '@/lib/http';
import { one } from '@/lib/db';

export const GET = route(async (_req, { params }) => {
  const n = await one('SELECT photo FROM nominees WHERE id = ?', [Number((await params).id) || 0]);
  if (!n?.photo) return new Response(null, { status: 404 });
  const [head, data] = n.photo.split(',');
  return new Response(Buffer.from(data, 'base64'), {
    headers: { 'Content-Type': head.slice(5).split(';')[0], 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
});
