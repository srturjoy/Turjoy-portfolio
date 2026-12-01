// Generates optimized responsive images from assets-src/ into public/assets/img/. Run: npm run images
import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp');
import { mkdirSync } from 'node:fs';
const src = new URL('../assets-src/turjoy-original.webp', import.meta.url).pathname;
const out = new URL('../public/assets/img/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
for (const w of [480, 800, 1035]) {
  await sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: 80, effort: 6, alphaQuality: 90 }).toFile(`${out}turjoy-${w}.webp`);
  await sharp(src).resize({ width: w, withoutEnlargement: true }).avif({ quality: 55, effort: 6 }).toFile(`${out}turjoy-${w}.avif`);
}
console.log('images ok');
