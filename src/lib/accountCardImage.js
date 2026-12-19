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

export function generateAllAccountsSheetDataUrl(accounts = [], { ownerName = '' } = {}) {
  const list = Array.isArray(accounts) ? accounts : [];
  const width = 1080;
  const paddingX = 56;
  const headerH = 200;
  const cardH = 228;
  const cardGap = 26;
  const footerH = 104;
  const bodyTop = headerH + 36;
  const cardsHeight = list.length > 0 ? list.length * cardH + (list.length - 1) * cardGap : 180;
  const height = bodyTop + cardsHeight + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const sansFont = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const monoFont = '"JetBrains Mono", "SFMono-Regular", Consolas, "Courier New", monospace';

  // Canvas background (clean slate-50)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // Header gradient banner
  const headerGrad = ctx.createLinearGradient(0, 0, width, headerH);
  headerGrad.addColorStop(0, '#047857');
  headerGrad.addColorStop(0.55, '#059669');
  headerGrad.addColorStop(1, '#0f766e');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, headerH);

  // Subtle decorative circles in header
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, headerH);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(width - 90, 40, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(120, headerH + 20, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Header texts
  ctx.font = `800 40px ${sansFont}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('INFORMASI REKENING TRANSFER', paddingX, 88);

  const subText = ownerName
    ? `Daftar Rekening Resmi • ${ownerName} (${list.length} Rekening)`
    : `Daftar Rekening Pembayaran & Transfer (${list.length} Rekening)`;
  const subSize = fitFontSize(ctx, subText, width - paddingX * 2 - 180, 22, 16, sansFont, '500');
  ctx.font = `500 ${subSize}px ${sansFont}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fillText(subText, paddingX, 130);

  // Header top-right brand pill
  const brandLabel = 'emoneyku';
  ctx.font = `700 20px ${sansFont}`;
  const brandW = ctx.measureText(brandLabel).width + 44;
  drawRoundedRect(ctx, width - paddingX - brandW, 56, brandW, 44, 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(brandLabel, width - paddingX - brandW / 2, 85);
  ctx.textAlign = 'left';

  // Draw each account card
  const cardW = width - paddingX * 2;
  list.forEach((acc, idx) => {
    const y = bodyTop + idx * (cardH + cardGap);
    const palette = CARD_PALETTES[acc?.color] || CARD_PALETTES.emerald;

    // Card shadow + white body
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    drawRoundedRect(ctx, paddingX, y, cardW, cardH, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Card border
    drawRoundedRect(ctx, paddingX, y, cardW, cardH, 24);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left colored accent bar (clipped cleanly inside card)
    ctx.save();
    drawRoundedRect(ctx, paddingX, y, cardW, cardH, 24);
    ctx.clip();
    const accentGrad = ctx.createLinearGradient(paddingX, y, paddingX, y + cardH);
    accentGrad.addColorStop(0, palette.start);
    accentGrad.addColorStop(1, palette.mid);
    ctx.fillStyle = accentGrad;
    ctx.fillRect(paddingX, y, 16, cardH);
    ctx.restore();

    const innerX = paddingX + 44;
    const bankName = String(acc?.institution || acc?.name || 'Rekening').trim();
    const accLabel =
      acc?.institution && acc?.name && acc.institution.trim().toLowerCase() !== acc.name.trim().toLowerCase()
        ? String(acc.name).trim()
        : '';
    const typeLabel = String(ACCOUNT_TYPE_LABELS[acc?.type] || acc?.type || 'BANK').toUpperCase();
    const accNum = String(acc?.account_number || 'Belum diisi').trim();
    const accHolder = String(acc?.account_holder || '-').trim();

    // Number badge (1, 2, 3...)
    drawRoundedRect(ctx, innerX, y + 26, 40, 40, 12);
    ctx.fillStyle = palette.mid;
    ctx.fill();
    ctx.font = `700 20px ${sansFont}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), innerX + 20, y + 53);
    ctx.textAlign = 'left';

    // Bank / Institution Title
    const bankMaxW = cardW - 260;
    const bankSize = fitFontSize(ctx, bankName, bankMaxW, 30, 20, sansFont, '800');
    ctx.font = `800 ${bankSize}px ${sansFont}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(bankName, innerX + 56, y + 50);

    if (accLabel) {
      ctx.font = `500 17px ${sansFont}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText(accLabel, innerX + 56, y + 75);
    }

    // Top-right type pill
    ctx.font = `700 16px ${sansFont}`;
    const pillW = ctx.measureText(typeLabel).width + 32;
    const pillX = paddingX + cardW - 28 - pillW;
    const pillY = y + 26;
    drawRoundedRect(ctx, pillX, pillY, pillW, 34, 17);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    ctx.fillText(typeLabel, pillX + pillW / 2, pillY + 23);
    ctx.textAlign = 'left';

    // Divider line
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerX, y + 96);
    ctx.lineTo(paddingX + cardW - 28, y + 96);
    ctx.stroke();

    // Account Number (big monospace)
    ctx.font = `600 15px ${sansFont}`;
    ctx.fillStyle = '#64748b';
    ctx.fillText('NOMOR REKENING', innerX, y + 124);

    const numSize = fitFontSize(ctx, accNum, cardW - 100, 38, 22, monoFont, '700');
    ctx.font = `700 ${numSize}px ${monoFont}`;
    ctx.fillStyle = palette.start;
    ctx.fillText(accNum, innerX, y + 164);

    // Account Holder (Atas Nama)
    ctx.font = `600 16px ${sansFont}`;
    ctx.fillStyle = '#64748b';
    ctx.fillText('Atas Nama:', innerX, y + 202);

    const holderText = accHolder.toUpperCase();
    const holderSize = fitFontSize(ctx, holderText, cardW - 210, 21, 15, sansFont, '700');
    ctx.font = `700 ${holderSize}px ${sansFont}`;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(holderText, innerX + 98, y + 202);
  });

  // Footer
  const footerY = height - 44;
  ctx.font = `500 17px ${sansFont}`;
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Pastikan nama bank, nomor rekening, dan atas nama sudah sesuai sebelum melakukan transfer.',
    width / 2,
    footerY
  );
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export function downloadAllAccountsSheetImage(accounts = [], opts = {}) {
  const dataUrl = generateAllAccountsSheetDataUrl(accounts, opts);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = 'daftar-semua-rekening.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return dataUrl;
}
