const nextConfig = {
  poweredByHeader: false,
  // Minimal runtime image for Docker (Dokploy / shifter/mce-votes).
  output: 'standalone',
  // Keep libsql's native bits out of the webpack bundle; tracing still packs them.
  serverExternalPackages: ['@libsql/client'],
  // Phone and other devices on the LAN are a different host than localhost.
  // Without this, Next.js blocks /_next dev assets and the page reloads on "Chargement…".
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'Permissions-Policy', value: 'geolocation=(self)' },
    ] }];
  },
};
export default nextConfig;
