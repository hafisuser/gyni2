import type { Plugin } from 'vite';
import {
  buildSeoFiles,
  getSeoMetadata,
  replaceSeoHead,
  type SeoConfig,
} from '../src/lib/seo';

/** Balises dans la réponse HTML initiale, même pour les robots sociaux sans JS.
 * Ceci ne pré-rend PAS le contenu React ; voir docs/seo-visibilite.md.
 */
export function seoPlugin(config: SeoConfig): Plugin {
  return {
    name: 'asm-static-seo',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        return replaceSeoHead(
          html,
          getSeoMetadata(context.originalUrl ?? '/', config),
          config,
        );
      },
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const entry = bundle['index.html'];
        if (
          !entry ||
          entry.type !== 'asset' ||
          typeof entry.source !== 'string'
        )
          throw new Error('index.html introuvable pour la génération SEO.');
        for (const [fileName, source] of Object.entries(
          buildSeoFiles(entry.source, config),
        )) {
          if (fileName === 'index.html') entry.source = source;
          else this.emitFile({ type: 'asset', fileName, source });
        }
      },
    },
  };
}
