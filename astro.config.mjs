import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  site: 'https://stmichaelspenkridge.co.uk',
  // Keeps the addresses the site has always had, such as /visit.html
  build: { format: 'preserve' },
  // Fetches a page as soon as someone points at its link, so it is ready when the sweep ends
  prefetch: { prefetchAll: true },
  // Fetched from Fontshare by each build and served from this site, so visitors never contact Fontshare.
  // The font's licence doesn't allow its files to be shared, so they stay out of this public repository.
  fonts: [
    { provider: fontProviders.fontshare(), name: 'Switzer', cssVariable: '--font-switzer', weights: [300, 400, 500], styles: ['normal'], fallbacks: ['system-ui', 'sans-serif'] },
  ],
  security: {
    // GitHub Pages can't send security headers, so each page carries its own policy.
    // Astro adds the script and style rules. Anything not listed here is blocked.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob: https://stqfkdwxexrdwqvjhizh.supabase.co",
        "connect-src 'self' https://stqfkdwxexrdwqvjhizh.supabase.co",
        "frame-src https://gravefindr.co.uk https://www.google.com https://maps.google.com",
        "form-action 'self' https://gravefindr.co.uk",
        "object-src 'none'",
        "base-uri 'self'",
      ],
    },
  },
});
