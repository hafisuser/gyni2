import { defineConfig, loadEnv } from 'vite';
import { checkSupabaseConfig } from './scripts/check-supabase-config.mjs';
import react from '@vitejs/plugin-react';
import { createSeoConfig } from './src/lib/seo';
import { seoPlugin } from './scripts/seo-plugin';
import { versionPlugin } from './scripts/version-plugin';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig(({ mode, command }) => {
  // Refuse une configuration distante incomplète ou une clé serveur exposée
  // AVANT de générer le bundle. Charge les mêmes fichiers .env que Vite.
  const env = loadEnv(mode, process.cwd(), '');
  const config = checkSupabaseConfig(env);
  // Une preview Vercel ne doit jamais hériter de l’indexation production.
  if (
    command === 'serve' ||
    (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')
  )
    env.VITE_SEO_INDEXABLE = 'false';
  const seo = createSeoConfig(env);
  if (config.errors.length) throw new Error(config.errors.join('\n'));
  return {
    plugins: [react(), seoPlugin(seo), versionPlugin()],
    // Même garde-fou pour la navigation React après hydratation.
    define: {
      'import.meta.env.VITE_SEO_INDEXABLE': JSON.stringify(
        String(seo.indexable),
      ),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    optimizeDeps: {
      exclude: ['lucide-react'],
    },
    server: {
      // Autorise les hosts de preview de l'environnement de développement.
      allowedHosts: true,
      // API séparée en développement ; le navigateur utilise toujours une URL relative.
      proxy: {
        '/api/support-request': { target: 'http://127.0.0.1:3001' },
        '/api/support-inbox': { target: 'http://127.0.0.1:3001' },
      },
    },
  };
});
