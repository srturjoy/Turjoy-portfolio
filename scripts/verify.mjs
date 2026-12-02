#!/usr/bin/env node
// Production verification: builds nothing, serves dist/ like Cloudflare Pages and checks every route with Playwright.
// Needs a local `playwright` install (dev tool only; not used by the Cloudflare build).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const cfg = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
const SITE = process.env.SITE_URL || cfg.siteUrl;
const ids = Object.keys(cfg.pages);
const port = 8799, base = `http://localhost:${port}`;
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const fails = [], notes = [];
const fail = (m) => fails.push(m);
const ext = (u) => /fonts\.(googleapis|gstatic)\.com/.test(u); // offline sandbox: Google Fonts unreachable
const sizes = process.env.SIZES ? process.env.SIZES.split(',').map((x) => x.split('x').map(Number)) : process.env.QUICK ? [[360, 640], [768, 1024], [1280, 720]] : [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [480, 854], [540, 720], [600, 960], [667, 375], [844, 390], [768, 1024], [820, 1180], [834, 1194], [912, 1368], [1024, 768], [1180, 820], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]];
const b = await chromium.launch();

/* ---- 1. per-route functional + SEO + CSP checks ---- */
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  for (const id of ids) {
    const p = await ctx.newPage();
    const problems = [];
    p.on('console', (m) => { if (m.type() === 'error' && !ext(m.text()) && !/ERR_(INTERNET|NAME_NOT_RESOLVED|CONNECTION|TUNNEL|FAILED)/.test(m.text())) problems.push('console: ' + m.text()); });
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
    p.on('requestfailed', (r) => { if (!ext(r.url())) problems.push('requestfailed: ' + r.url()); });
    p.on('response', (r) => { if (!ext(r.url()) && r.status() >= 400) problems.push(`HTTP ${r.status()} ${r.url()}`); });
    const url = id === 'home' ? base + '/' : `${base}/${id}`;
    const res = await p.goto(url, { waitUntil: 'load' });
    await p.waitForTimeout(900);
    if (res.status() !== 200) problems.push('status ' + res.status());
    const h = res.headers();
    if (!/default-src 'self'/.test(h['content-security-policy'] || '')) problems.push('CSP header missing');
    if (h['x-content-type-options'] !== 'nosniff') problems.push('nosniff missing');
    const d = await p.evaluate(() => ({ t: document.title, desc: document.querySelector('meta[name=description]')?.content, can: document.querySelector('link[rel=canonical]')?.href, on: document.querySelector('.page.on')?.dataset.p, h1: document.querySelectorAll('h1').length, ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent)['@graph'].length; } catch { return -1; } }), og: document.querySelector('meta[property="og:image"]')?.content, tiles: document.querySelectorAll('#tiles a').length, svc: document.querySelectorAll('#svlist > *, .sv, .svc').length }));
    const exp = id === 'home' ? SITE + '/' : `${SITE}/${id}`;
    if (d.t !== cfg.pages[id].title) problems.push('title mismatch: ' + d.t);
    if (d.can !== exp) problems.push('canonical ' + d.can);
    if (d.on !== id) problems.push('active page ' + d.on);
    if (d.h1 < 1) problems.push('no h1');
    if (d.ld.some((n) => n < 3)) problems.push('JSON-LD bad ' + d.ld);
    if (!d.og?.endsWith('/og-image.jpg')) problems.push('og:image ' + d.og);
    const x = await p.evaluate(() => ({ sr: document.getElementById('route-summary')?.textContent.length || 0, hl: document.querySelectorAll('link[rel=alternate][hreflang]').length, types: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => JSON.parse(s.textContent)['@graph'].map((n) => n['@type'])) }));
    if (x.sr < 150) problems.push('route summary too short (' + x.sr + ')');
    if (x.hl < 2) problems.push('hreflang missing');
    if (!x.types.includes('Person') || !x.types.includes('Organization') || !x.types.includes('WebSite')) problems.push('JSON-LD missing core types');
    if (id === 'home' && d.tiles < 9) problems.push('tiles not rendered (' + d.tiles + ')');
    if (problems.length) fail(`[route ${id}] ` + problems.join(' | '));
    await p.close();
  }
  // client-side navigation, history, legacy hash, 404
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(800);
  await p.click('#links a[href="/services"]'); await p.waitForTimeout(1200);
  let s = await p.evaluate(() => [location.pathname, document.querySelector('.page.on').dataset.p, document.title]);
  if (s[0] !== '/services' || s[1] !== 'services' || s[2] !== cfg.pages.services.title) fail('client nav services: ' + s);
  await p.goBack(); await p.waitForTimeout(600);
  s = await p.evaluate(() => [location.pathname, document.querySelector('.page.on').dataset.p]);
  if (s[0] !== '/' || s[1] !== 'home') fail('back button: ' + s);
  await p.goto(base + '/#contact', { waitUntil: 'load' }); await p.waitForTimeout(900);
  s = await p.evaluate(() => [location.pathname, document.querySelector('.page.on').dataset.p]);
  if (s[0] !== '/contact' || s[1] !== 'contact') fail('legacy #contact redirect: ' + s);
  const r404 = await p.goto(base + '/does-not-exist'); if (r404.status() !== 404) fail('404 status ' + r404.status());
  if (errs.length) fail('nav pageerrors: ' + errs.join('; '));
  await ctx.close();
}

/* ---- 2. static file checks ---- */
for (const f of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt', '/profile.json', '/site.webmanifest', '/favicon.ico', '/og-image.jpg', '/.well-known/security.txt']) {
  const r = await fetch(base + f); if (r.status !== 200) fail(`${f} -> ${r.status}`);
}
const sm = await (await fetch(base + '/sitemap.xml')).text();
for (const id of ids) if (!sm.includes(`<loc>${id === 'home' ? SITE + '/' : `${SITE}/${id}`}</loc>`)) fail('sitemap missing ' + id);
if (!(await (await fetch(base + '/robots.txt')).text()).includes(`Sitemap: ${SITE}/sitemap.xml`)) fail('robots sitemap line');

/* ---- 3. responsive overflow / overlap on every route and size ---- */
for (const [w, h] of sizes) {
  const mobile = w < 1000;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  for (const id of ids) {
    await p.goto(id === 'home' ? base + '/' : `${base}/${id}`, { waitUntil: 'load' });
    await p.waitForTimeout(500);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 600) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(30); }
    await p.waitForTimeout(700);
    const r = await p.evaluate((vw) => {
      const out = []; const de = document.documentElement;
      if (de.scrollWidth > vw + 1) out.push('DOC scrollWidth ' + de.scrollWidth);
      const page = document.querySelector('.page.on'); if (!page) return ['no page'];
      const sel = 'h1,h2,h3,p,.btn,.tab,.tp,.cbox,.chips span,.ab-tags span,.tkc,.kpi,.stat,.rhl>div,.nodeb';
      const els = [...page.querySelectorAll(sel)].filter((el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; if (el.closest('.fi .b,.floor,.blob,#fx,.marq,.skmq,.mqt,[hidden]')) return false; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; });
      els.forEach((el) => { const r = el.getBoundingClientRect(); if (r.right > vw + 1 || r.left < -1) { let q = el.parentElement, ok = false; while (q && q !== document.body) { const o = getComputedStyle(q).overflowX; if (o === 'auto' || o === 'scroll' || (o === 'hidden' && q.matches('.skmq,.tl,.rail'))) { ok = true; break; } q = q.parentElement; } if (!ok) out.push('OFF ' + el.tagName + '.' + String(el.className).split(' ')[0] + ' L' + Math.round(r.left) + ' R' + Math.round(r.right)); } });
      const rects = els.map((el) => ({ el, r: el.getBoundingClientRect() })); let n = 0;
      for (let i = 0; i < rects.length && n < 4; i++) for (let j = i + 1; j < rects.length && n < 4; j++) { const a = rects[i], b = rects[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue; const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (ix > 6 && iy > 6) { out.push('OVERLAP ' + a.el.tagName + '.' + String(a.el.className).split(' ')[0] + ' x ' + b.el.tagName + '.' + String(b.el.className).split(' ')[0] + ' ' + Math.round(ix) + 'x' + Math.round(iy)); n++; } }
      return out.slice(0, 8);
    }, w);
    if (r.length) fail(`[responsive ${w}x${h} /${id}] ${r.join(' | ')}`);
  }
  await ctx.close();
}

/* ---- 4. Core Web Vitals sanity (home, mobile emulation, throttled CPU) ---- */
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__cls = 0; window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
  await p.goto(base + '/', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  const v = await p.evaluate(() => ({ cls: +window.__cls.toFixed(4), lcp: Math.round(window.__lcp), bytes: performance.getEntriesByType('resource').filter((e) => !/fonts\./.test(e.name)).reduce((n, e) => n + (e.transferSize || e.encodedBodySize || 0), 0) }));
  notes.push(`CWV (mobile, local, no network latency): LCP ${v.lcp}ms, CLS ${v.cls}, first-party transfer ${(v.bytes / 1024).toFixed(0)}KB`);
  if (v.cls > 0.1) fail('CLS ' + v.cls);
  if (v.lcp > 2500) fail('LCP ' + v.lcp);
  await ctx.close();
}
await b.close(); srv.kill();
notes.forEach((n) => console.log(n));
if (fails.length) { console.log(`\n${fails.length} FAILURE(S):\n` + fails.join('\n')); process.exit(1); }
console.log(`\nVERIFY OK: ${ids.length} routes x ${sizes.length} viewports, SEO, headers, CSP, history routing, static files.`);
