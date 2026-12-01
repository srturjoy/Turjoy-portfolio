// Generates favicons, PWA icons and the 1200x630 social card. Run: npm run brand
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
const { chromium } = require('playwright');
const root = new URL('../', import.meta.url).pathname;
const out = root + 'public/';
const svg = readFileSync(root + 'assets-src/favicon.svg');
writeFileSync(out + 'favicon.svg', svg);
for (const [n, s] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['favicon-32.png', 32]]) {
  await sharp(svg, { density: 384 }).resize(s, s).png({ compressionLevel: 9 }).toFile(out + n);
}
// favicon.ico (PNG-in-ICO, 32px) for legacy crawlers
const png32 = await sharp(svg, { density: 384 }).resize(32, 32).png().toBuffer();
const ico = Buffer.alloc(22); ico.writeUInt16LE(0, 0); ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4);
ico[6] = 32; ico[7] = 32; ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12); ico.writeUInt32LE(png32.length, 14); ico.writeUInt32LE(22, 18);
writeFileSync(out + 'favicon.ico', Buffer.concat([ico, png32]));
const photo = 'file://' + out + 'assets/img/turjoy-800.webp';
const html = `<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:radial-gradient(900px 600px at 80% 40%,#85173b,#2b0813 70%);font-family:Georgia,'Times New Roman',serif;color:#fff;position:relative}
.t{position:absolute;left:72px;top:70px;width:640px}
.k{font:700 22px/1 Arial,Helvetica,sans-serif;letter-spacing:.28em;text-transform:uppercase;color:#ffd9a8}
h1{font-size:104px;line-height:1;margin:26px 0 0;letter-spacing:.02em}
h2{font:400 italic 42px/1.2 Georgia,serif;margin-top:14px;color:#ffd9a8}
p{font:500 26px/1.45 Arial,Helvetica,sans-serif;margin-top:28px;color:#f3dfe6}
.s{position:absolute;left:72px;bottom:62px;display:flex;gap:44px;font:700 20px Arial,sans-serif;color:#fff}
.s b{display:block;font:700 40px Georgia,serif;color:#ffd9a8}
img{position:absolute;right:20px;bottom:0;height:600px}
</style><div class=t><div class=k>Digital Marketing Strategist</div><h1>Turjoy</h1><h2>Siddiqur Rahman</h2><p>Founder &amp; CEO, Boosting Agency BD &middot; Dhaka</p></div>
<div class=s><div><b>5000+</b>Campaigns</div><div><b>1000+</b>Clients</div><div><b>$5M+</b>Ad spend</div><div><b>1B+</b>Reach</div></div><img src="${photo}">`;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
writeFileSync('/tmp/og.html', html); await pg.goto('file:///tmp/og.html'); await pg.waitForTimeout(400);
await pg.screenshot({ path: out + 'og-image.jpg', type: 'jpeg', quality: 86 }); await b.close();
console.log('brand ok');
