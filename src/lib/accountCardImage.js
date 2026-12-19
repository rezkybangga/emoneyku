import { ACCOUNT_TYPE_LABELS } from '@/lib/utils';

const CARD_PALETTES = {
  emerald: { start: '#047857', mid: '#059669', end: '#0f766e', accent: '#6ee7b7' },
  sky: { start: '#0369a1', mid: '#0284c7', end: '#1d4ed8', accent: '#7dd3fc' },
  indigo: { start: '#3730a3', mid: '#4f46e5', end: '#1e1b4b', accent: '#a5b4fc' },
  teal: { start: '#115e59', mid: '#0d9488', end: '#0f766e', accent: '#5eead4' },
  amber: { start: '#b45309', mid: '#d97706', end: '#92400e', accent: '#fcd34d' },
  violet: { start: '#5b21b6', mid: '#7c3aed', end: '#4c1d95', accent: '#c4b5fd' },
  rose: { start: '#be123c', mid: '#e11d48', end: '#881337', accent: '#fda4af' },
  slate: { start: '#1e293b', mid: '#334155', end: '#0f172a', accent: '#cbd5e1' },
};

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitFontSize(ctx, text, maxWidth, startSize, minSize, fontFamily, weight = '700') {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

export function generateAccountCardDataUrl(account) {
  const width = 1080;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const palette = CARD_PALETTES[account?.color] || CARD_PALETTES.emerald;
  const sansFont = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const monoFont = '"JetBrains Mono", "SFMono-Regular", Consolas, "Courier New", monospace';

  // Outer rounded card clip
  drawRoundedRect(ctx, 0, 0, width, height, 42);
  ctx.save();
  ctx.clip();

  // Rich diagonal gradient background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.start);
  grad.addColorStop(0.55, palette.mid);
  grad.addColorStop(1, palette.end);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(width - 110, 90, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.arc(130, height - 40, 260, 0, Math.PI * 2);
  ctx.fill();

  // Subtle top highlight line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 20, 20, width - 40, height - 40, 32);
  ctx.stroke();

  const bankTitle = String(account?.institution || account?.name || 'Rekening').trim();
  const subLabel =
    account?.institution && account?.name && account.institution.trim().toLowerCase() !== account.name.trim().toLowerCase()
      ? String(account.name).trim()
      : 'Info Rekening Pembayaran / Transfer';
  const typeLabel = String(ACCOUNT_TYPE_LABELS[account?.type] || account?.type || 'BANK').toUpperCase();
  const accNumber = String(account?.account_number || 'Belum diisi').trim();
  const accHolder = String(account?.account_holder || '-').trim();

  // Top-left: Bank / Institution name
  const titleSize = fitFontSize(ctx, bankTitle, 680, 48, 28, sansFont, '800');
  ctx.font = `800 ${titleSize}px ${sansFont}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(bankTitle, 68, 114);

  // Subtitle under bank name
  ctx.font = `500 22px ${sansFont}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
  ctx.fillText(subLabel, 68, 152);

  // Top-right: Account type pill badge
  ctx.font = `700 20px ${sansFont}`;
  const badgeTextWidth = ctx.measureText(typeLabel).width;
  const badgeW = badgeTextWidth + 44;
  const badgeH = 46;
  const badgeX = width - 68 - badgeW;
  const badgeY = 74;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 23);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(typeLabel, badgeX + badgeW / 2, badgeY + 30);
  ctx.textAlign = 'left';

  // Middle glass panel for Account Number
  drawRoundedRect(ctx, 64, 212, width - 128, 178, 24);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `600 20px ${sansFont}`;
  ctx.fillStyle = palette.accent;
  ctx.fillText('NOMOR REKENING', 96, 260);

  const numSize = fitFontSize(ctx, accNumber, width - 196, 56, 30, monoFont, '700');
  ctx.font = `700 ${numSize}px ${monoFont}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(accNumber, 96, 344);

  // Bottom-left: Atas Nama (Account Holder)
  ctx.font = `600 20px ${sansFont}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillText('ATAS NAMA', 68, 464);

  const holderDisplay = accHolder.toUpperCase();
  const holderSize = fitFontSize(ctx, holderDisplay, 680, 38, 22, sansFont, '700');
  ctx.font = `700 ${holderSize}px ${sansFont}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(holderDisplay, 68, 514);

  // Bottom-right: Decorative metallic chip + brand footer
  const chipX = width - 156;
  const chipY = 446;
  drawRoundedRect(ctx, chipX, chipY, 88, 62, 12);
  const chipGrad = ctx.createLinearGradient(chipX, chipY, chipX + 88, chipY + 62);
  chipGrad.addColorStop(0, '#fde68a');
  chipGrad.addColorStop(0.5, '#f59e0b');
  chipGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = chipGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Chip inner lines
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(chipX + 28, chipY);
  ctx.lineTo(chipX + 28, chipY + 62);
  ctx.moveTo(chipX + 60, chipY);
  ctx.lineTo(chipX + 60, chipY + 62);
  ctx.moveTo(chipX, chipY + 31);
  ctx.lineTo(chipX + 88, chipY + 31);
  ctx.stroke();

  // Footer divider & subtle watermark
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(68, 560);
  ctx.lineTo(width - 68, 560);
  ctx.stroke();

  ctx.font = `500 18px ${sansFont}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillText('Kartu Informasi Rekening • Pastikan nama & nomor rekening sesuai sebelum transfer', 68, 596);

  ctx.textAlign = 'right';
  ctx.font = `700 20px ${sansFont}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.fillText('emoneyku', width - 68, 596);
  ctx.textAlign = 'left';

  ctx.restore();

  return canvas.toDataURL('image/png');
}

export function buildAccountCardFilename(account) {
  const base = `${account?.institution || 'rekening'}-${account?.name || account?.id || 'info'}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `info-rekening-${base || 'kartu'}.png`;
}

export function downloadAccountCardImage(account) {
  const dataUrl = generateAccountCardDataUrl(account);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildAccountCardFilename(account);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return dataUrl;
}
