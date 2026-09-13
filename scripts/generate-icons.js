const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

// 512x512 SVG Icon with dark squircle and Seatly S gradient
const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="seatly-s-grad" x1="96" y1="64" x2="416" y2="448" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FF7A59"/>
      <stop offset="50%" stop-color="#A855F7"/>
      <stop offset="100%" stop-color="#6366F1"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="16" flood-color="#000" flood-opacity="0.5"/>
    </filter>
  </defs>
  
  <!-- Background Squircle -->
  <rect width="512" height="512" rx="128" fill="#111115"/>
  <rect x="4" y="4" width="504" height="504" rx="124" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="4"/>

  <!-- Centered S Mark (Scaled from 32x32 to 320x320) -->
  <g transform="translate(96, 96) scale(10)" filter="url(#shadow)">
    <path
      d="M22 9C22 6.23858 19.7614 4 17 4H12C8.68629 4 6 6.68629 6 10C6 13.3137 8.68629 16 12 16H20C23.3137 16 26 18.6863 26 22C26 25.3137 23.3137 28 20 28H15C12.2386 28 10 25.7614 10 23"
      stroke="url(#seatly-s-grad)"
      stroke-width="4.8"
      stroke-linecap="round"
      fill="none"
    />
  </g>
</svg>`;

async function run() {
  const iconDir = path.join(__dirname, '..', 'public', 'icons');
  fs.mkdirSync(iconDir, { recursive: true });

  const svgBuffer = Buffer.from(svgIcon);

  // 1. Write SVG icon
  fs.writeFileSync(path.join(iconDir, 'icon.svg'), svgBuffer);

  // 2. Generate real 512x512 PNG
  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(iconDir, 'icon-512.png'));

  // 3. Generate real 192x192 PNG
  await sharp(svgBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.join(iconDir, 'icon-192.png'));

  // 4. Generate apple-touch-icon
  await sharp(svgBuffer)
    .resize(180, 180)
    .png()
    .toFile(path.join(iconDir, 'apple-touch-icon.png'));

  console.log('✅ Successfully generated high-resolution 192x192 and 512x512 PWA PNG icons!');
}

run().catch(console.error);
