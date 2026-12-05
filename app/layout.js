import 'bootstrap/dist/css/bootstrap.min.css';
import './globals.css';
import Footer from '@/components/Footer';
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
          <main className="container py-4">{children}</main>
          <Footer />
        </I18nProvider>
      </body>
    </html>
  );
}
