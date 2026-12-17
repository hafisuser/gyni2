import type { Plugin } from 'vite';
import { createBuildInfo } from './build-info.mjs';

/** En développement, relit Git à chaque requête pour voir un pull sans cache.
 * En production, l’artefact décrit le commit au moment de la compilation.
 */
export function versionPlugin(): Plugin {
  return {
    name: 'asm-version',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/version.json') return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.statusCode = 405;
          res.setHeader('Allow', 'GET, HEAD');
          return res.end();
        }
        res.end(
          req.method === 'HEAD' ? undefined : JSON.stringify(createBuildInfo()),
        );
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(createBuildInfo(), null, 2) + '\n',
      });
    },
  };
}
