const fs = require('fs');
const path = require('path');

// 192x192 and 512x512 SVG icons
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f97316"/>
      <stop offset="100%" stop-color="#ea580c"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="128" fill="url(#bg)"/>
  <!-- Plate / Table circle -->
  <circle cx="256" cy="256" r="140" fill="#ffffff" opacity="0.95"/>
  <circle cx="256" cy="256" r="110" fill="none" stroke="#f97316" stroke-width="8" stroke-dasharray="16 8"/>
  <!-- Fork & Knife -->
  <path d="M210 190 v80 M195 190 v40 c0 15 30 15 30 0 v-40" stroke="#f97316" stroke-width="12" stroke-linecap="round" fill="none"/>
  <path d="M290 190 v120 M290 190 c20 0 25 35 0 50" stroke="#f97316" stroke-width="12" stroke-linecap="round" fill="none"/>
</svg>`;

const iconDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(iconDir, { recursive: true });
fs.writeFileSync(path.join(iconDir, 'icon.svg'), svgContent);

// Also write a minimal valid 1x1 transparent PNG fallback if PNG requested
// Minimal valid 1x1 RGBA PNG
const minimalPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64'
);
fs.writeFileSync(path.join(iconDir, 'icon-192.png'), minimalPng);
fs.writeFileSync(path.join(iconDir, 'icon-512.png'), minimalPng);
console.log('✅ Generated PWA icons in public/icons');
