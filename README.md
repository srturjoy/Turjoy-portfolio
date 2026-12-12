# Turjoy Portfolio

Portfolio website of **Siddiqur Rahman (Turjoy)**, Founder & CEO of [Boosting Agency BD](https://boostingagencyofficial.site/), Dhaka.
A static site (no runtime dependencies) built for **Cloudflare Pages**.

## Project layout

```
src/
  body.html        page markup (10 routes, hidden machine-readable profile)
  styles.css       all styles (per-page themes, responsive breakpoints)
  app.js           interactions + History-API router
  jsonld.json      shared Schema.org graph (Person, Organization, WebSite, FAQ)
content/           llms.txt, llms-full.txt, profile.json  ({{SITE}} is replaced at build)
config/            _headers template (CSP etc.), _redirects, security.txt template
public/            copied as-is into dist/ (images, favicons, OG card)
assets-src/        original photo + favicon source
scripts/
  build.mjs        zero-dependency build -> dist/
  serve.mjs        local Cloudflare-Pages-like preview server (applies _headers)
  verify.mjs       Playwright production checks (dev only)
  images.mjs       regenerate responsive webp/avif from assets-src (needs sharp)
  brand.mjs        regenerate favicons, icons and the 1200x630 social card (needs sharp + playwright)
site.config.json   domain, per-page titles/descriptions, sitemap priorities
wrangler.toml      Pages project config (output dir: dist)
```

## Build and preview

```bash
npm run build      # -> dist/   (Node 20+, no npm install needed)
npm run preview    # build + serve dist at http://localhost:8788
```

The build generates one static HTML file per route (`/`, `/about`, `/services`, ...), each with its own
title, description, canonical URL, Open Graph/Twitter tags and JSON-LD (Person, Organization, WebSite, WebPage,
BreadcrumbList, plus Service list on `/services` and FAQ on `/`). It also writes `sitemap.xml`, `robots.txt`,
`llms.txt`, `llms-full.txt`, `profile.json`, `site.webmanifest`, `_headers`, `_redirects` and `404.html`.
The build fails on missing local files or invalid JSON-LD.

To build for a different domain (for example a preview URL): `SITE_URL=https://turjoy-portfolio.pages.dev npm run build`.
For the permanent domain, edit `siteUrl` in `site.config.json`.

## Deploy to Cloudflare Pages

**Git integration (recommended)**

1. Cloudflare dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git -> pick `srturjoy/Turjoy-portfolio`.
2. Build settings: Framework preset **None**, Build command `npm run build`, Build output directory `dist`.
3. Environment variable (optional): `NODE_VERSION = 22`.
4. Save and deploy. Every push to `main` redeploys; other branches get preview URLs.
5. Custom domains -> add `turjoy.site` and `www.turjoy.site`. If the domain's DNS is on Cloudflare the
   CNAME is created automatically. Set `siteUrl` in `site.config.json` to the final domain.
6. Optional: add a redirect rule from `www` to the apex domain (Rules -> Redirect Rules), and turn on
   Speed -> Optimization -> Brotli (default) and Always Use HTTPS.

**Direct upload (no Git):** `npm run build && npx wrangler pages deploy dist --project-name turjoy-portfolio`.

## Domain: turjoy.site (canonical) and migration from the old subdomain

- Canonical host: `https://turjoy.site` (apex, no `www`, no trailing slash). `siteUrl` in `site.config.json` drives every canonical, sitemap, JSON-LD, OG and llms.txt URL.
- `legacyHosts` in `site.config.json` (old subdomain and `www`) get a client-side fallback redirect to the canonical host. This is only a safety net.
- Real 301s must be set in Cloudflare (Pages `_redirects` cannot match hostnames):
  1. Pages -> Custom domains: add `turjoy.site` and `www.turjoy.site`.
  2. Rules -> Redirect Rules -> Create rule: when Hostname equals `www.turjoy.site` **or** `turjoy.boostingagencyofficial.site`, dynamic redirect to `concat("https://turjoy.site", http.request.uri.path)`, status 301, preserve query string.
  3. SSL/TLS -> Edge Certificates -> Always Use HTTPS on; Minimum TLS 1.2.
- Google Search Console: add the `turjoy.site` Domain property (DNS TXT), submit `https://turjoy.site/sitemap.xml`, and if the old subdomain is a verified property use Settings -> Change of address.

## After the first deploy: Google and AI crawler checklist

- Google Search Console -> add the domain property -> verify (DNS TXT on Cloudflare) -> Sitemaps -> submit `sitemap.xml`.
- URL Inspection -> Request indexing for `/` first, then the other routes.
- Bing Webmaster Tools -> import from Search Console (also feeds ChatGPT search and Copilot).
- Optional: run `node scripts/indexnow.mjs` after deploying to notify Bing/Yandex (key file `/<key>.txt` is already published).
- Test: Rich Results Test (`/`), PageSpeed Insights (mobile), securityheaders.com, and https://yourdomain/llms.txt.
- If you enable Cloudflare Web Analytics with the automatic snippet, add `https://static.cloudflareinsights.com` to
  `script-src` and `https://cloudflareinsights.com` to `connect-src` in `config/_headers.tpl`.
- Do not enable Cloudflare "Email Obfuscation"/"Rocket Loader" for this site (they inject inline scripts that the CSP blocks).

## Editing content

- Text, sections and layout: `src/body.html`, `src/app.js` (data arrays such as `SERVICES`, `CAMP`, `STEPS`).
- Page titles, descriptions, sitemap priorities: `site.config.json`.
- Bot-readable profile: `content/*` (keep facts in sync with the site).
- Always run `npm run build` (and optionally `npm run verify`) before committing.
