#!/usr/bin/env node
// Optional: notify Bing / Yandex / other IndexNow engines that pages changed. Run manually AFTER deploying:  node scripts/indexnow.mjs
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
const site = (process.env.SITE_URL || cfg.siteUrl).replace(/\/+$/, '');
const urlList = Object.keys(cfg.pages).map((id) => (id === 'home' ? `${site}/` : `${site}/${id}`));
const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(site).host, key: cfg.indexNowKey, keyLocation: `${site}/${cfg.indexNowKey}.txt`, urlList }) });
console.log('IndexNow response:', res.status, res.statusText);
