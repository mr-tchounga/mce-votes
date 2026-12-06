import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/young-serif';
import '@fontsource-variable/figtree';
import './globals.css';
import './public.css';
import Footer from '@/components/Footer';
import Frame from '@/components/Frame';
import { I18nProvider } from '@/components/I18n';
import Navbar from '@/components/Navbar';

export const metadata = { title: 'Awards MCE 2026' };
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
