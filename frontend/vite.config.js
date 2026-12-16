import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Must match FRONTEND_URL in backend/.env, the only origin the API accepts.
  server: { port: 5173, strictPort: true },
});
