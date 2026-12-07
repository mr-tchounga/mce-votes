import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/young-serif';
import '@fontsource-variable/figtree';
import './globals.css';
import './public.css';
import Footer from '@/components/Footer';
import Frame from '@/components/Frame';
import { I18nProvider } from '@/components/I18n';
import Navbar from '@/components/Navbar';
import { one } from '@/lib/db';

const FALLBACK = "Célébrons ceux qui servent avec excellence. Le vote est gratuit.";

function siteUrl() {
  const domain = process.env.DOMAIN;
  if (!domain || domain === 'localhost') return new URL('http://localhost:3000');
  return new URL(domain.startsWith('http') ? domain : `https://${domain}`);
}

/** Title, description and picture shown when the address is pasted in WhatsApp. */
export async function generateMetadata() {
  let title = 'Awards MCE 2026';
  let description = FALLBACK;
  let image = '/preview.jpg';
  try {
    const s = await one('SELECT title, tagline, event_info, banner_v FROM settings');
    if (s?.title) title = s.title;
    const text = [s?.tagline, s?.event_info].map((part) => (part || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' — ');
    if (text) description = text.slice(0, 200);
    if (s?.banner_v) image = `/api/banner?v=${s.banner_v}`;
  } catch { /* the build can run before a database exists */ }
  return {
    metadataBase: siteUrl(),
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      url: '/',
      images: image === '/preview.jpg'
        ? [{ url: image, width: 1200, height: 630, alt: title, type: 'image/jpeg' }]
        : [{ url: image, alt: title }],
    },
  };
}
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="fr" data-bs-theme="dark">
      <body>
        <I18nProvider>
          <Navbar />
          <Frame>{children}</Frame>
          <Footer />
        </I18nProvider>
      </body>
    </html>
  );
}
