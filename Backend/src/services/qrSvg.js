const QRCode = require('qrcode');

const DOT_STYLES = ['square', 'rounded', 'dots', 'classy'];
const EYE_STYLES = ['square', 'rounded', 'circle'];

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const LOGO_RE = /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const MAX_LOGO_B64 = 400000; // ~300 KB image

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeHex(hex, fallback) {
  if (typeof hex === 'string' && HEX_RE.test(hex.trim())) return hex.trim();
  return fallback;
}

/** Relative luminance of a hex color (0..1) */
function luminance(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function sanitizeStyle(style = {}) {
  const logo = typeof style.logoData === 'string' && style.logoData.length <= MAX_LOGO_B64 && LOGO_RE.test(style.logoData)
    ? style.logoData
    : '';

  return {
    fg: normalizeHex(style.fg, '#111827'),
    bg: normalizeHex(style.bg, '#ffffff'),
    eyeColor: normalizeHex(style.eyeColor, ''),
    dotStyle: DOT_STYLES.includes(style.dotStyle) ? style.dotStyle : 'rounded',
    eyeStyle: EYE_STYLES.includes(style.eyeStyle) ? style.eyeStyle : 'rounded',
    logoData: logo,
    centerText: typeof style.centerText === 'string' ? style.centerText.slice(0, 8) : '',
    caption: typeof style.caption === 'string' ? style.caption.slice(0, 80) : '',
  };
}

/** Draws one data module (not part of the finder eyes) */
function dotShape(dotStyle, x, y, s, fg, parts) {
  switch (dotStyle) {
    case 'square':
      parts.push(`<rect x="${x}" y="${y}" width="${s * 1.02}" height="${s * 1.02}" fill="${fg}"/>`);
      break;
    case 'dots':
      parts.push(`<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s * 0.44}" fill="${fg}"/>`);
      break;
    case 'classy': {
      const inner = s * 0.68;
      const off = (s - inner) / 2;
      parts.push(`<rect x="${x + off}" y="${y + off}" width="${inner}" height="${inner}" rx="${inner * 0.28}" fill="${fg}"/>`);
      break;
    }
    case 'rounded':
    default:
      parts.push(`<rect x="${x}" y="${y}" width="${s * 1.02}" height="${s * 1.02}" rx="${s * 0.3}" fill="${fg}"/>`);
      break;
  }
}

/** Draws one 7x7 finder eye at the given module offset (col0, row0 are 0 / mc-7) */
function eyeShape(eyeStyle, col0, row0, mc, m, s, eyeColor, parts) {
  const x0 = (m + col0) * s;
  const y0 = (m + row0) * s;
  const cx = x0 + 3.5 * s;
  const cy = y0 + 3.5 * s;

  if (eyeStyle === 'circle') {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${3 * s}" fill="none" stroke="${eyeColor}" stroke-width="${s}"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${1.5 * s}" fill="${eyeColor}"/>`);
    return;
  }

  const rxOuter = eyeStyle === 'rounded' ? s * 2.2 : 0;
  const rxInner = eyeStyle === 'rounded' ? s * 0.75 : 0;
  // Ring: stroke centred on the module grid so it covers exactly the 7x7 border
  parts.push(
    `<rect x="${x0 + s / 2}" y="${y0 + s / 2}" width="${6 * s}" height="${6 * s}" rx="${rxOuter}" fill="none" stroke="${eyeColor}" stroke-width="${s}"/>`
  );
  parts.push(`<rect x="${x0 + 2 * s}" y="${y0 + 2 * s}" width="${3 * s}" height="${3 * s}" rx="${rxInner}" fill="${eyeColor}"/>`);
}

/**
 * Builds a fully-styled QR code as an SVG string.
 * @param {string} data  the text/URL encoded in the QR
 * @param {object} rawStyle { fg, bg, eyeColor, dotStyle, eyeStyle, logoData, centerText, caption }
 * @returns {string} SVG
 */
function buildQrSvg(data, rawStyle = {}) {
  const style = sanitizeStyle(rawStyle);
  const fg = style.fg;
  const bg = style.bg;
  const eyeColor = style.eyeColor || fg;
  const hasLogo = !!style.logoData;
  const centerText = hasLogo ? '' : style.centerText.trim();
  const caption = style.caption.trim();

  const qr = QRCode.create(String(data), { errorCorrectionLevel: 'H' });
  const mc = qr.modules.size;
  const md = qr.modules.data;

  const S = 20; // px per module
  const M = 4; // quiet-zone margin in modules
  const qrW = (mc + M * 2) * S;
  const captionH = caption ? 110 : 0;
  const W = qrW;
  const H = qrW + captionH;

  const isDark = (r, c) => {
    if (r < 0 || c < 0 || r >= mc || c >= mc) return false;
    return (md[r * mc + c] & 1) === 1;
  };
  const inEye = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= mc - 7) || (r >= mc - 7 && c < 7);

  const parts = [];
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${bg}"/>`);

  // Data modules
  for (let r = 0; r < mc; r++) {
    for (let c = 0; c < mc; c++) {
      if (!isDark(r, c) || inEye(r, c)) continue;
      dotShape(style.dotStyle, (M + c) * S, (M + r) * S, S, fg, parts);
    }
  }

  // Finder eyes
  eyeShape(style.eyeStyle, 0, 0, mc, M, S, eyeColor, parts);
  eyeShape(style.eyeStyle, mc - 7, 0, mc, M, S, eyeColor, parts);
  eyeShape(style.eyeStyle, 0, mc - 7, mc, M, S, eyeColor, parts);

  // Center: logo takes priority over center text
  if (hasLogo || centerText) {
    const boxM = Math.max(7, Math.floor(mc * 0.24)); // box size in modules
    const bw = boxM * S;
    const bx = W / 2 - bw / 2;
    const by = qrW / 2 - bw / 2;

    if (hasLogo) {
      const pad = S * 0.9;
      parts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bw}" rx="${S * 1.2}" fill="#ffffff"/>`
      );
      parts.push(
        `<image href="${style.logoData}" x="${bx + pad}" y="${by + pad}" width="${bw - pad * 2}" height="${bw - pad * 2}" preserveAspectRatio="xMidYMid meet"/>`
      );
    } else {
      const len = Math.max(1, centerText.length);
      const byWidth = (bw * 0.78) / (len * 0.62);
      const fontSize = Math.min(S * 2.6, byWidth);
      const textColor = luminance(fg) > 0.65 ? '#111827' : fg;
      parts.push(
        `<rect x="${bx}" y="${by}" width="${bw}" height="${bw}" rx="${S * 1.2}" fill="#ffffff"/>`
      );
      parts.push(
        `<text x="${W / 2}" y="${qrW / 2 + fontSize * 0.35}" text-anchor="middle" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${textColor}">${esc(centerText)}</text>`
      );
    }
  }

  // Caption under the QR
  if (caption) {
    const capColor = luminance(fg) > 0.65 ? '#111827' : fg;
    parts.push(
      `<text x="${W / 2}" y="${qrW + 62}" text-anchor="middle" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="40" font-weight="700" fill="${capColor}">${esc(caption)}</text>`
    );
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    parts.join('') +
    `</svg>`
  );
}

/** Converts an SVG string to a PNG buffer using sharp. Returns null on failure. */
async function svgToPng(svg) {
  try {
    const sharp = require('sharp');
    return await sharp(Buffer.from(svg)).png().toBuffer();
  } catch {
    return null;
  }
}

module.exports = { buildQrSvg, svgToPng, sanitizeStyle, DOT_STYLES, EYE_STYLES };
