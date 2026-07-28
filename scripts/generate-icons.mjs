/**
 * Generates every app icon Findle needs, from one vector definition.
 *
 * Run it with:  node scripts/generate-icons.mjs
 *
 * You only need this if you change the logo or its colour. The PNGs it makes
 * are committed to the repository, so a normal deploy never runs this.
 */

import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const BRAND = "#2f6df6";

/** The magnifying glass, drawn as vectors so it stays sharp at any size. */
const glass = (scale = 1) => `
  <g transform="translate(256,256) scale(${scale}) translate(-256,-256)"
     fill="none" stroke="#ffffff" stroke-width="38" stroke-linecap="round">
    <circle cx="228" cy="228" r="104"/>
    <path d="M302 302 L388 388"/>
  </g>`;

/** Rounded corners — for Android and the browser tab. */
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="114" fill="${BRAND}"/>
  ${glass(1)}
</svg>`;

/** Square, no transparency — iOS applies its own rounded mask on top. */
const square = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BRAND}"/>
  ${glass(1)}
</svg>`;

/**
 * "Maskable": Android may crop this to a circle, a squircle, or a teardrop
 * depending on the phone, so the logo is shrunk to sit inside the safe zone.
 */
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BRAND}"/>
  ${glass(0.68)}
</svg>`;

const outputs = [
  { svg: rounded, size: 192, path: "public/icons/icon-192.png" },
  { svg: rounded, size: 512, path: "public/icons/icon-512.png" },
  { svg: maskable, size: 512, path: "public/icons/icon-maskable-512.png" },
  // Next.js picks these two up automatically by filename.
  { svg: rounded, size: 256, path: "app/icon.png" },
  { svg: square, size: 180, path: "app/apple-icon.png" },
];

for (const { svg, size, path } of outputs) {
  const target = resolve(root, path);
  await mkdir(dirname(target), { recursive: true });
  const png = await sharp(Buffer.from(svg))
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(target, png);
  console.log(`${path.padEnd(34)} ${size}x${size}  ${png.length} bytes`);
}

console.log("\nDone.");
