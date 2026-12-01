// Gera os ícones do app (PWA) em public/icons a partir de um SVG.
// Uso: node scripts/generate-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

mkdirSync("public/icons", { recursive: true });

function svg({ padding = 0, radius = 112 } = {}) {
  const s = 512;
  const inner = s - padding * 2;
  const scale = inner / s;
  return Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" rx="${radius}" fill="#713B4B"/>
  <g transform="translate(${padding} ${padding}) scale(${scale})" fill="none" stroke="#FFFFFF" stroke-width="26" stroke-linecap="round" stroke-linejoin="round">
    <rect x="86" y="214" width="150" height="120" rx="52"/>
    <rect x="276" y="214" width="150" height="120" rx="52"/>
    <path d="M236 250 Q256 232 276 250"/>
    <path d="M86 244 L56 232"/>
    <path d="M426 244 L456 232"/>
  </g>
</svg>`);
}

const jobs = [
  { file: "icon-192.png", size: 192, opts: {} },
  { file: "icon-512.png", size: 512, opts: {} },
  { file: "maskable-512.png", size: 512, opts: { padding: 70, radius: 0 } },
  { file: "apple-touch-icon.png", size: 180, opts: { radius: 0 } },
];

for (const j of jobs) {
  await sharp(svg(j.opts)).resize(j.size, j.size).png().toFile(`public/icons/${j.file}`);
  console.log("ok", j.file);
}
await sharp(svg({ radius: 0 })).resize(32, 32).png().toFile("public/icons/favicon-32.png");
console.log("ok favicon-32.png");
