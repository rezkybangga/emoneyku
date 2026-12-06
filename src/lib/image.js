function resizeAndCompressImage(img) {
  const maxDim = 1200;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/jpeg', 0.78);
  if (compressed.length > 2_400_000) {
    compressed = canvas.toDataURL('image/jpeg', 0.6);
  }

  const approxBytes = Math.round((compressed.length * 3) / 4);
  return {
    dataUrl: compressed,
    sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
  };
}

export async function compressReceiptImage(file) {
  if (!file) return null;

  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (file.type && !allowed.includes(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file asli maksimal 10 MB.');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('File gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  return resizeAndCompressImage(img);
}

export function captureVideoFrameAsReceipt(videoEl) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
    throw new Error('Kamera belum siap. Tunggu sebentar lalu coba lagi.');
  }

  const maxDim = 1200;
  let width = videoEl.videoWidth;
  let height = videoEl.videoHeight;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, width, height);

  const compressed = canvas.toDataURL('image/jpeg', 0.8);
  const approxBytes = Math.round((compressed.length * 3) / 4);
  return {
    dataUrl: compressed,
    sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
  };
}
