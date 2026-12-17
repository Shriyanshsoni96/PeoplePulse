import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The built page may load only its own files and talk only to the configured API.
const contentSecurityPolicy = (apiUrl) => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          `connect-src ${new URL(apiUrl).origin}`,
          "img-src 'self' data:",
          "font-src 'self' data:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
        ].join('; '),
      },
    },
  ],
});

export default defineConfig(({ mode }) => {
  const apiUrl = loadEnv(mode, import.meta.dirname, 'VITE_').VITE_API_BASE_URL;
  // A hosted build without the API address would only fail later, in the visitor's browser.
  if (process.env.VERCEL && !/^https:\/\/[^/]+\/api\/?$/.test(apiUrl ?? '')) {
    throw new Error('VITE_API_BASE_URL must be the https address of the API, ending in /api');
  }
  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicy(apiUrl ?? 'http://localhost:5000')],
    // Must match FRONTEND_URL in backend/.env, the only origin the API accepts.
    server: { port: 5173, strictPort: true },
  };
});
