import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = process.cwd();
const distDir = path.resolve(root, 'dist');
const ssrDir = path.resolve(root, 'dist-ssr');
const siteUrl = (process.env.VITE_SITE_URL || 'https://weracourier.com').replace(/\/+$/, '');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Build SSR bundle
await build({
  configFile: path.resolve(root, 'vite.config.ts'),
  logLevel: 'silent',
  build: {
    ssr: path.resolve(root, 'src/entry-server.tsx'),
    outDir: ssrDir,
    emptyOutDir: true,
  },
});

const serverEntry = path.resolve(ssrDir, 'entry-server.js');
const { renderRoute } = await import(pathToFileURL(serverEntry).href);
const template = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf8');

const routes = ['/', '/track', '/services', '/how-it-works', '/network', '/quote', '/about', '/faq', '/contact'];
const sitemapEntries = [];
const today = new Date().toISOString().slice(0, 10);

for (const route of routes) {
  const { html, meta, canonicalUrl, jsonLd } = renderRoute(route, siteUrl);

  let doc = template;
  doc = doc.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(meta.title)}</title>`);
  doc = doc.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
  );
  doc = doc.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  );
  doc = doc.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  );
  doc = doc.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
  );
  doc = doc.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
  );
  doc = doc.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(`${siteUrl}/media/og-image.jpg`)}" />`,
  );
  doc = doc.replace(
    /<script id="wera-jsonld" type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script id="wera-jsonld" type="application/ld+json">\n${JSON.stringify(jsonLd)}\n    </script>`,
  );
  doc = doc.replace('<div id="root"></div>', `<div id="root">${html}</div>`);

  const outFile =
    route === '/' ? path.resolve(distDir, 'index.html') : path.resolve(distDir, route.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, doc, 'utf8');

  sitemapEntries.push(
    `  <url>\n    <loc>${escapeHtml(canonicalUrl)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${meta.changefreq}</changefreq>\n    <priority>${meta.priority}</priority>\n  </url>`,
  );
}

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
fs.writeFileSync(path.resolve(root, 'public/sitemap.xml'), sitemapXml, 'utf8');

// Keep robots.txt Sitemap URL aligned with VITE_SITE_URL
const distRobots = path.resolve(distDir, 'robots.txt');
if (fs.existsSync(distRobots)) {
  const robotsTxt = fs.readFileSync(distRobots, 'utf8').replace(/^Sitemap:.*$/m, `Sitemap: ${siteUrl}/sitemap.xml`);
  fs.writeFileSync(distRobots, robotsTxt, 'utf8');
}

fs.rmSync(ssrDir, { recursive: true, force: true });
console.log(`[prerender] Generated ${routes.length} pre-rendered routes + sitemap.xml for ${siteUrl}`);
