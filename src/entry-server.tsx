import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { buildJsonLdGraph, getCanonicalUrl, ROUTES, type RoutePath } from './config/seo';

export function renderRoute(path: RoutePath, baseUrl: string) {
  const html = renderToString(
    <StrictMode>
      <App initialPath={path} />
    </StrictMode>,
  );

  return {
    html,
    meta: ROUTES[path],
    canonicalUrl: getCanonicalUrl(path, baseUrl),
    jsonLd: buildJsonLdGraph(path, baseUrl),
  };
}
