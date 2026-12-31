import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '@/i18n/LanguageContext';
import { createSeoConfig, getSeoMetadata, renderSeoHead } from '@/lib/seo';

const config = createSeoConfig(import.meta.env);

export default function Seo() {
  const { pathname } = useLocation();
  const { lang } = useLanguage();
  useLayoutEffect(() => {
    const metadata = getSeoMetadata(pathname, config, lang);
    document.head
      .querySelectorAll('[data-asm-seo]')
      .forEach((node) => node.remove());
    const template = document.createElement('template');
    template.innerHTML = renderSeoHead(metadata, config);
    document.head.append(template.content);
    // L’interface peut changer de langue sans changer d’URL : aucun hreflang fictif.
    document.documentElement.lang = metadata.language;
  }, [pathname, lang]);
  return null;
}
