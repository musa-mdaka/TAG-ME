import { useEffect } from 'react';

interface DocumentMetaOptions {
  title: string;
  description?: string;
  canonicalPath?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_DESC =
  'Discover trusted independent professionals, freelancers, and businesses across South Africa and beyond. Compare profiles, request quotes, and book directly on TAG ME.';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function useDocumentMeta({
  title,
  description = DEFAULT_DESC,
  canonicalPath,
  noindex = false,
  jsonLd = null,
}: DocumentMetaOptions): void {
  const serializedLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow');

    let canonicalEl = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (canonicalPath) {
      if (!canonicalEl) {
        canonicalEl = document.createElement('link');
        canonicalEl.rel = 'canonical';
        document.head.appendChild(canonicalEl);
      }
      canonicalEl.href = `${window.location.origin}${canonicalPath}`;
    } else if (canonicalEl) {
      canonicalEl.remove();
    }

    const existingScript = document.getElementById('tag-jsonld');
    if (serializedLd) {
      const script = existingScript || document.createElement('script');
      script.id = 'tag-jsonld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = serializedLd;
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }

    return () => {
      const scriptToRemove = document.getElementById('tag-jsonld');
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, [title, description, canonicalPath, noindex, serializedLd]);
}
