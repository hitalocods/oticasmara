// Gera os ícones do app (PWA) em public/icons a partir da logo da ótica.
// Uso: node scripts/generate-icons.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

mkdirSync("public/icons", { recursive: true });

const SOURCE = "scripts/assets/logo-source.jpg";
const BLACK = { r: 0, g: 0, b: 0, alpha: 1 };

// Recorte quadrado centralizado na logo (óculos + nome + slogan).
// fill = fração do ícone ocupada pela logo (o resto é margem preta).
async function makeIcon(file, size, fill) {
  const crop = await sharp(SOURCE)
    .extract({ left: 262, top: 172, width: 490, height: 270 }) // área útil da logo
    .linear(1.12, -14) // deixa o fundo preto puro e o dourado mais vivo
    .png()
    .toBuffer();

  const logoW = Math.round(size * fill);
  const logo = await sharp(crop).resize({ width: logoW }).toBuffer();

  await sharp({ create: { width: size, height: size, channels: 4, background: BLACK } })
    .composite([{ input: logo, gravity: "center" }])
    .flatten({ background: BLACK })
    .png()
    .toFile(`public/icons/${file}`);
  console.log("ok", file);
}

await makeIcon("icon-192.png", 192, 0.9);
await makeIcon("icon-512.png", 512, 0.9);
await makeIcon("maskable-512.png", 512, 0.72); // zona segura do Android
await makeIcon("apple-touch-icon.png", 180, 0.86);

// Favicon: só os óculos (o texto não é legível em 32px)
const glasses = await sharp(SOURCE)
  .extract({ left: 345, top: 180, width: 335, height: 160 })
  .linear(1.12, -14)
  .resize({ width: 30 })
  .toBuffer();
await sharp({ create: { width: 32, height: 32, channels: 4, background: BLACK } })
  .composite([{ input: glasses, gravity: "center" }])
  .png()
  .toFile("public/icons/favicon-32.png");
console.log("ok favicon-32.png");
