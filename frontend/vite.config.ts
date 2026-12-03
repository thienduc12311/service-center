import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The three libraries jsPDF dynamically imports from `doc.html()`, and only
 * from there. The chord chart PDF is drawn from measured geometry rather than
 * screenshotted, so that path is never taken — see `src/lib/jspdf-html-stub.ts`.
 */
const JSPDF_HTML_DEPENDENCIES = ['html2canvas', 'canvg', 'dompurify'];

const stub = fileURLToPath(new URL('./src/lib/jspdf-html-stub.ts', import.meta.url));

/** Injects `<link rel="preconnect">` hints for the configured API and Supabase origins. */
const preconnectOriginsPlugin = (urls: readonly (string | undefined)[]): Plugin => {
  const origins = [...new Set(
    urls.flatMap((raw) => {
      if (!raw) return [];
      try {
        const { origin, protocol } = new URL(raw);
        return protocol === 'http:' || protocol === 'https:' ? [origin] : [];
      } catch {
        return [];
      }
    }),
  )];
  return {
    name: 'preconnect-origins',
    transformIndexHtml() {
      return origins.map((origin) => ({
        tag: 'link',
        attrs: { rel: 'preconnect', href: origin, crossorigin: '' },
        injectTo: 'head' as const,
      }));
    },
  };
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [
      react(),
      tailwindcss(),
      preconnectOriginsPlugin([env.VITE_API_URL, env.VITE_SUPABASE_URL]),
    ],
    resolve: {
      alias: Object.fromEntries(JSPDF_HTML_DEPENDENCIES.map((name) => [name, stub])),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/') || id.includes('/node_modules/react-router')) {
              return 'vendor-react';
            }
            if (id.includes('/node_modules/@supabase/')) return 'vendor-supabase';
            if (id.includes('/node_modules/@tanstack/')) return 'vendor-query';
            if (id.includes('/node_modules/i18next') || id.includes('/node_modules/react-i18next')) return 'vendor-i18n';
            if (id.includes('/node_modules/@dnd-kit/')) return 'vendor-dnd';
            if (id.includes('/i18n/locales/en/')) return 'i18n-en';
            if (id.includes('/i18n/locales/vi/')) return 'i18n-vi';
            return undefined;
          },
        },
      },
    },
    server: {
      port: 5173,
      strictPort: true,
    },
  };
});
