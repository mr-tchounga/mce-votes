'use client';
import { usePathname } from 'next/navigation';

/** Public pages get the stage theme and a page transition; admin and access keep the plain container. */
export default function Frame({ children }) {
  const path = usePathname();
  const isPublic = !path.startsWith('/admin') && !path.startsWith('/access');
  if (!isPublic) return <main className="container py-4">{children}</main>;
  return <main className="public"><div key={path} className={`page ${path === '/' ? '' : 'container py-4'}`}>{children}</div></main>;
}
