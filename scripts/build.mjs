#!/usr/bin/env node
// Zero-dependency production build for Cloudflare Pages.
//   node scripts/build.mjs        -> dist/
// Env: SITE_URL overrides site.config.json "siteUrl" (e.g. a *.pages.dev preview URL).
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const P = (...a) => join(root, ...a);
const cfg = JSON.parse(readFileSync(P('site.config.json'), 'utf8'));
const SITE = (process.env.SITE_URL || cfg.siteUrl).replace(/\/+$/, '');
const dist = P('dist');
const errors = [];
const warn = [];
const sub = (s) => s.replaceAll('{{SITE}}', SITE);
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
import { execSync } from 'node:child_process';
let today = new Date().toISOString().slice(0, 10);
try { const g = execSync('git log -1 --format=%cs', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); if (/^\d{4}-\d\d-\d\d$/.test(g)) today = g; } catch {} // stable lastmod = last commit date
const routes = JSON.parse(readFileSync(join(root, 'content/routes.json'), 'utf8'));

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(P('public'), dist, { recursive: true });

/* ---------- CSS: strip comments + whitespace (string-safe) ---------- */
function minCss(css) {
  let out = '', i = 0, q = '';
  while (i < css.length) {
    const c = css[i];
    if (q) { out += c; if (c === '\\') { out += css[++i] || ''; } else if (c === q) q = ''; i++; continue; }
    if (c === '"' || c === "'") { q = c; out += c; i++; continue; }
    if (c === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 2; continue; }
    out += c; i++;
  }
  // whitespace outside strings: split on strings to protect them
  return out.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/).map((part, k) => k % 2 ? part :
    part.replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/;}/g, '}').replace(/^ | $/g, '')).join('');
}
const cssSrc = readFileSync(P('src/styles.css'), 'utf8');
const css = minCss(cssSrc);
const cssName = `styles.${hash(css)}.css`;
const jsSrc = readFileSync(P('src/app.js'), 'utf8');
const jsName = `app.${hash(jsSrc)}.js`;
mkdirSync(join(dist, 'assets'), { recursive: true });
writeFileSync(join(dist, 'assets', cssName), css);
writeFileSync(join(dist, 'assets', jsName), jsSrc);

/* ---------- body transforms ---------- */
const ids = Object.keys(cfg.pages);
let body = readFileSync(P('src/body.html'), 'utf8');
body = body.replace(/href="#([a-z-]+)"/g, (m, id) => ids.includes(id) ? `href="${id === 'home' ? '/' : '/' + id}"` : m);
const IMG = '/assets/img/turjoy-';
body = body
  .replace(/<img class="main" src="turjoy\.webp" width="1035" height="1459" alt="([^"]*)">/,
    (m, alt) => `<picture><source type="image/avif" srcset="${IMG}480.avif 480w, ${IMG}800.avif 800w, ${IMG}1035.avif 1035w" sizes="(max-width:560px) 62vw, 470px"><img class="main" src="${IMG}800.webp" srcset="${IMG}480.webp 480w, ${IMG}800.webp 800w, ${IMG}1035.webp 1035w" sizes="(max-width:560px) 62vw, 470px" width="1035" height="1459" alt="${alt}" fetchpriority="high" decoding="async"></picture>`)
  .replace(/<img src="turjoy\.webp" alt="">/,
    `<img src="${IMG}480.webp" srcset="${IMG}480.webp 480w, ${IMG}800.webp 800w" sizes="(max-width:560px) 62vw, 470px" width="1035" height="1459" alt="" loading="lazy" decoding="async">`)
  .replace(/<img src="turjoy\.webp" width="1035" height="1459" alt="([^"]*)">/,
    (m, alt) => `<picture><source type="image/avif" srcset="${IMG}480.avif 480w, ${IMG}800.avif 800w" sizes="(max-width:560px) 92vw, 400px"><img src="${IMG}800.webp" srcset="${IMG}480.webp 480w, ${IMG}800.webp 800w" sizes="(max-width:560px) 92vw, 400px" width="1035" height="1459" alt="${alt}" loading="lazy" decoding="async"></picture>`);
if (body.includes('turjoy.webp')) errors.push('body still references turjoy.webp');
if (/href="#[a-z]+"/.test(body.replace(/href="#"/g, ''))) warn.push('body still has hash links: ' + (body.match(/href="#[a-z]+"/g) || []).join(','));
body = body.replace(/href="(llms\.txt|llms-full\.txt|sitemap\.xml|profile\.json)"/g, 'href="/$1"');
body = sub(body);

/* ---------- JSON-LD ---------- */
const base = JSON.parse(sub(readFileSync(P('src/jsonld.json'), 'utf8')));
const person = base['@graph'].find((n) => n['@type'] === 'Person');
person.image = `${SITE}/assets/img/turjoy-800.webp`;
const org = base['@graph'].find((n) => n['@type'] === 'Organization');
org.logo = `${SITE}/icon-512.png`;
const web = base['@graph'].find((n) => n['@type'] === 'WebSite');
web.name = cfg.siteName; web.publisher = { '@id': person['@id'] }; web.inLanguage = 'en';
person.knowsLanguage = ['en', 'bn'];
person.knowsAbout = [...new Set([...(person.knowsAbout || []), 'Meta Ads', 'Google Ads', 'Conversion API', 'Google Tag Manager', 'SEO', 'Web development', 'AI automation', 'Performance marketing', 'E-commerce marketing'])];
org.knowsAbout = person.knowsAbout; org.areaServed = [{ '@type': 'Country', name: 'Bangladesh' }, 'Worldwide']; org.knowsLanguage = ['en', 'bn'];
org.hasOfferCatalog = { '@type': 'OfferCatalog', name: 'Digital marketing, web and AI services', itemListElement: cfg.agencyServices.map((x) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: x.name, description: x.description, provider: { '@id': org['@id'] }, areaServed: 'BD' } })) };
const photo = { '@type': 'ImageObject', '@id': SITE + '/#photo', url: SITE + '/assets/img/turjoy-1035.webp', contentUrl: SITE + '/assets/img/turjoy-1035.webp', width: 1035, height: 1459, caption: 'Siddiqur Rahman (Turjoy), Founder & CEO of Boosting Agency BD', creditText: 'Siddiqur Rahman' };
const faq = base['@graph'].find((n) => n['@type'] === 'FAQPage');
const mahaa = { '@type': 'Organization', '@id': 'https://mahaadigitalit.site/#org', name: 'Mahaa Digital IT', url: 'https://mahaadigitalit.site/', foundingDate: '2026-12-31', founder: { '@id': person['@id'] }, description: 'Mahaa Digital IT is an all-in-one IT services company founded on 31 December 2026 by Siddiqur Rahman (Turjoy), its Founder and CEO, who also founded Boosting Agency BD.', knowsAbout: ['IT services', 'Website development', 'Software development', 'Web app development', 'Mobile app development', 'Cloud and hosting', 'IT support', 'Cybersecurity', 'Business automation', 'AI tools'], sameAs: ['https://mahaadigitalit.site/'], image: `${SITE}/icon-512.png` };
person.worksFor = [{ '@id': org['@id'] }, { '@id': mahaa['@id'] }];
person.knowsAbout = [...new Set([...(person.knowsAbout || []), 'IT services'])];
const SUBIDS = ['years-experience', 'happy-clients', 'campaigns-run', 'ad-spend', 'total-reach', 'mahaa-digital-it', 'boosting-agency-bd'];
const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
function faqOf(id) {
  const m = body.match(new RegExp('<section class="page" data-p="' + id + '"[\\s\\S]*?(?=<section class="page" data-p=|<!-- |</main>)'));
  if (!m) return null;
  const items = [...m[0].matchAll(/<summary>([\s\S]*?)<\/summary><div class="sp-a">([\s\S]*?)<\/div>/g)].map((x) => ({ '@type': 'Question', name: stripTags(x[1]), acceptedAnswer: { '@type': 'Answer', text: stripTags(x[2]) } }));
  return items.length ? { '@type': 'FAQPage', '@id': url(id) + '#faq', mainEntity: items } : null;
}
const names = { home: 'Home', about: 'About', services: 'Services', results: 'Results', process: 'Process', skills: 'Skills', experience: 'Experience', agency: 'Agency', clients: 'Clients', contact: 'Contact', 'years-experience': 'Years of experience', 'happy-clients': 'Happy clients', 'campaigns-run': 'Campaigns run', 'ad-spend': 'Ad spend managed', 'total-reach': 'Total reach delivered', 'mahaa-digital-it': 'Mahaa Digital IT', 'boosting-agency-bd': 'Boosting Agency BD' };
const url = (id) => (id === 'home' ? `${SITE}/` : `${SITE}/${id}`);

function graph(id) {
  const pg = cfg.pages[id];
  const g = [person, org, mahaa, web, photo];
  g.push({ '@type': id === 'about' || id === 'home' ? 'ProfilePage' : id === 'contact' ? 'ContactPage' : 'WebPage', '@id': url(id) + '#webpage', url: url(id), name: pg.title, description: pg.description, inLanguage: 'en', isPartOf: { '@id': web['@id'] }, about: { '@id': (id === 'mahaa-digital-it' ? mahaa : id === 'boosting-agency-bd' ? org : person)['@id'] }, primaryImageOfPage: { '@type': 'ImageObject', url: SITE + cfg.ogImage, width: 1200, height: 630 }, ...(id !== 'home' ? { breadcrumb: { '@id': url(id) + '#breadcrumb' } } : {}), dateModified: today, lastReviewed: today, ...(id === 'home' ? { speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.bio'] } } : {}), ...(SUBIDS.includes(id) ? { speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.page.on h2', '.page.on .lead'] } } : {}), ...(id === 'mahaa-digital-it' ? { mainEntity: { '@id': mahaa['@id'] } } : {}), ...(id === 'boosting-agency-bd' ? { mainEntity: { '@id': org['@id'] } } : {}), ...(id === 'about' || id === 'home' ? { mainEntity: { '@id': person['@id'] } } : {}) });
  if (id !== 'home') g.push({ '@type': 'BreadcrumbList', '@id': url(id) + '#breadcrumb', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: url('home') }, { '@type': 'ListItem', position: 2, name: names[id], item: url(id) }] });
  if (id === 'home') g.push(faq);
  if (id === 'home') g.push({ '@type': 'ItemList', '@id': `${SITE}/#nav`, name: 'Site navigation', itemListElement: ['about', 'services', 'results', 'process', 'skills', 'experience', 'agency', 'boosting-agency-bd', 'clients', 'mahaa-digital-it', 'contact'].map((x, i) => ({ '@type': 'SiteNavigationElement', position: i + 1, name: names[x], url: url(x) })) });
  if (SUBIDS.includes(id)) { const f = faqOf(id); if (f) g.push(f); }
  if (id === 'services') g.push({ '@type': 'ItemList', '@id': url(id) + '#services', name: 'Digital marketing and AI services', itemListElement: [...cfg.agencyServices, ...cfg.services.filter((n) => /Web App|Process Automation|AI Agent|Lead Generation|E-commerce Ads|Analytics/.test(n)).map((n) => ({ name: n }))].map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Service', name: x.name, ...(x.description ? { description: x.description } : {}), serviceType: x.name, provider: { '@id': org['@id'] }, areaServed: ['BD', 'Worldwide'] } })) });
  if (id === 'agency') g.push({ '@type': 'ProfessionalService', '@id': `${SITE}/agency#business`, name: 'Boosting Agency BD', url: 'https://boostingagencyofficial.site/', telephone: '+8801518961899', address: org.address, foundingDate: '2020', founder: { '@id': person['@id'] }, areaServed: 'BD' });
  return { '@context': 'https://schema.org', '@graph': g };
}

/* ---------- head / page assembly ---------- */
const FONTS = 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,500;0,6..96,700;1,6..96,500&family=Manrope:wght@400;500;600;700&display=swap';
const LEGACY = JSON.stringify(cfg.legacyHosts || []);
const bootJs = "(function(){if(" + LEGACY + ".indexOf(location.hostname)>-1){location.replace(" + JSON.stringify(SITE) + "+location.pathname+location.search+location.hash);return}var h=location.hash.replace(/^#\\/?/,'');if(h&&/^[a-z-]+$/.test(h)&&location.pathname.replace(/\\/+$/,'')===''){location.replace(h==='home'?'/':'/'+h)}})();";
const bootHash = 'sha256-' + createHash('sha256').update(bootJs).digest('base64');
const seoData = Object.fromEntries(ids.map((id) => [id, { t: cfg.pages[id].title, d: cfg.pages[id].description, u: url(id) }]));

function page(id) {
  const pg = cfg.pages[id];
  const u = url(id);
  const html = body
    .replace(`<section class="page" data-p="${id}"`, `<section class="page on" data-p="${id}"`);
  const sr = `<div class="sr-only" id="route-summary" data-route="${id}">${routes[id] || ''}</div>`;
  const bodyOut = html.replace('<footer class="foot">', sr + '\n<footer class="foot">');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(pg.title)}</title>
<meta name="description" content="${esc(pg.description)}">
<meta name="author" content="${esc(cfg.author)}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="theme-color" content="${cfg.themeColor}">
<meta name="color-scheme" content="dark">
<link rel="canonical" href="${u}">
<link rel="alternate" hreflang="en" href="${u}">
<link rel="alternate" hreflang="x-default" href="${u}">
<meta name="keywords" content="${esc(['Turjoy', 'Siddiqur Rahman', 'Boosting Agency BD', ...cfg.topics].join(', '))}">
<meta name="application-name" content="Turjoy">
<meta name="apple-mobile-web-app-title" content="Turjoy">
<meta name="format-detection" content="telephone=no">
<meta name="geo.region" content="BD-13">
<meta name="geo.placename" content="Dhaka">
<meta name="rating" content="general">
<link rel="me" href="https://boostingagencyofficial.site/team/siddiqur-rahman-turjoy">
<link rel="author" href="${SITE}/about">
<meta property="og:type" content="${id === 'about' ? 'profile' : 'website'}">
<meta property="og:site_name" content="${esc(cfg.siteName)}">
<meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(pg.title)}">
<meta property="og:description" content="${esc(pg.description)}">
<meta property="og:url" content="${u}">
<meta property="og:image" content="${SITE}${cfg.ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Turjoy (Siddiqur Rahman), Founder &amp; CEO of Boosting Agency BD">
${id === 'about' ? '<meta property="profile:first_name" content="Siddiqur"><meta property="profile:last_name" content="Rahman">\n' : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(pg.title)}">
<meta name="twitter:description" content="${esc(pg.description)}">
<meta name="twitter:image" content="${SITE}${cfg.ogImage}">
${cfg.twitterHandle ? `<meta name="twitter:site" content="${cfg.twitterHandle}">\n` : ''}<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
${cfg.googleSiteVerification ? `<meta name="google-site-verification" content="${cfg.googleSiteVerification}">\n` : ''}<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<link rel="alternate" type="text/plain" href="/llms-full.txt" title="Full profile (plain text)">
<link rel="alternate" type="application/json" href="/profile.json" title="Structured profile">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${id === 'home' ? `<link rel="preload" as="image" type="image/avif" href="${IMG}800.avif" imagesrcset="${IMG}480.avif 480w, ${IMG}800.avif 800w, ${IMG}1035.avif 1035w" imagesizes="(max-width:560px) 62vw, 470px" fetchpriority="high">\n` : ''}<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/assets/${cssName}">
<script>${bootJs}</script>
<script type="application/ld+json">${JSON.stringify(graph(id))}</script>
<script type="application/json" id="seo-data">${JSON.stringify(seoData)}</script>
<script src="/assets/${jsName}" defer></script>
</head>
<body class="${id === 'home' ? 'is-home' : ''}">
${bodyOut}
<noscript><style>#intro{display:none!important}.rv{opacity:1!important;transform:none!important}</style></noscript>
</body>
</html>
`;
}

for (const id of ids) {
  const out = page(id);
  writeFileSync(join(dist, id === 'home' ? 'index.html' : `${id}.html`), out);
  // sanity checks
  if (cfg.pages[id].title.length > 70) warn.push(`${id}: title ${cfg.pages[id].title.length} chars (>70)`);
  const dl = cfg.pages[id].description.length;
  if (dl > 165 || dl < 70) warn.push(`${id}: description ${dl} chars`);
}

/* ---------- 404 ---------- */
writeFileSync(join(dist, '404.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | Turjoy</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><style>html,body{margin:0;height:100%;background:#0d0810;color:#f4e9ef;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}main{min-height:100%;display:grid;place-content:center;gap:14px;text-align:center;padding:24px}h1{margin:0;font:700 clamp(64px,18vw,140px)/1 Georgia,serif;background:linear-gradient(120deg,#ffd9a8,#ff8fb1);-webkit-background-clip:text;background-clip:text;color:transparent}p{margin:0;color:#cdb9c3}a{display:inline-block;margin-top:10px;padding:12px 26px;border-radius:999px;background:linear-gradient(120deg,#85173b,#c2255c);color:#fff;text-decoration:none;font-weight:600}</style></head><body><main><h1>404</h1><p>This page does not exist or has moved.</p><div><a href="/">Back to Turjoy's portfolio</a></div></main></body></html>`);

/* ---------- sitemap / robots / manifest / bot files ---------- */
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${ids.map((id) => `  <url><loc>${url(id)}</loc><lastmod>${today}</lastmod><changefreq>${cfg.pages[id].changefreq}</changefreq><priority>${cfg.pages[id].priority}</priority><xhtml:link rel="alternate" hreflang="en" href="${url(id)}"/><image:image><image:loc>${id === 'home' || id === 'about' ? SITE + '/assets/img/turjoy-1035.webp' : SITE + cfg.ogImage}</image:loc><image:title>${id === 'home' || id === 'about' ? 'Siddiqur Rahman (Turjoy)' : names[id] + ' | Turjoy'}</image:title></image:image></url>`).join('\n')}
</urlset>
`);
const bots = ['Googlebot', 'Bingbot', 'DuckDuckBot', 'Applebot', 'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Meta-ExternalAgent', 'Amazonbot', 'CCBot', 'cohere-ai', 'Bytespider', 'YouBot'];
writeFileSync(join(dist, 'robots.txt'), `# ${SITE}
# Search engines and AI crawlers are welcome. Machine-readable profile: /llms.txt, /llms-full.txt, /profile.json
User-agent: *
Allow: /

${bots.map((b) => `User-agent: ${b}\nAllow: /\n`).join('\n')}
Sitemap: ${SITE}/sitemap.xml
`);
writeFileSync(join(dist, 'site.webmanifest'), JSON.stringify({ name: cfg.siteName, short_name: 'Turjoy', description: cfg.pages.home.description, start_url: '/', scope: '/', display: 'standalone', background_color: '#0d0810', theme_color: cfg.themeColor, icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }, null, 2));
for (const f of ['llms.txt', 'llms-full.txt', 'profile.json']) writeFileSync(join(dist, f), sub(readFileSync(P('content', f), 'utf8')));
JSON.parse(readFileSync(join(dist, 'profile.json'), 'utf8')); // throws if invalid

/* ---------- _headers / _redirects ---------- */
const headers = readFileSync(P('config/_headers.tpl'), 'utf8').replaceAll('{{BOOT_HASH}}', bootHash);
writeFileSync(join(dist, '_headers'), headers);
cpSync(P('config/_redirects'), join(dist, '_redirects'));
const sec = readFileSync(P('config/security.txt.tpl'), 'utf8');
mkdirSync(join(dist, '.well-known'), { recursive: true });
writeFileSync(join(dist, '.well-known', 'security.txt'), sub(sec));

/* ---------- validation ---------- */
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const exists = (u) => { const p = u.split('#')[0].split('?')[0]; if (p === '/' || p === '') return true; if (ids.includes(p.slice(1))) return true; return existsSync(join(dist, p)); };
for (const f of walk(dist).filter((x) => x.endsWith('.html'))) {
  const h = readFileSync(f, 'utf8');
  for (const m of h.matchAll(/(?:href|src)="(\/[^"]*)"/g)) if (!exists(m[1])) errors.push(`${f.replace(dist, '')}: missing ${m[1]}`);
  for (const m of h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) { try { JSON.parse(m[1]); } catch (e) { errors.push(`${f}: invalid JSON-LD`); } }
}
const total = walk(dist).reduce((n, f) => n + statSync(f).size, 0);
console.log(`build ok -> dist/ (${walk(dist).length} files, ${(total / 1024).toFixed(0)} KB) site=${SITE}`);
console.log(`css ${(css.length / 1024).toFixed(1)}KB  js ${(jsSrc.length / 1024).toFixed(1)}KB  csp-boot ${bootHash}`);
warn.forEach((w) => console.warn('warn:', w));
if (errors.length) { errors.forEach((e) => console.error('ERROR:', e)); process.exit(1); }
