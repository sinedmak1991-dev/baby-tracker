/**
 * Client-side image compression for lab test report photos.
 * Resizes images to a max width of 1000px and encodes as JPEG (quality 0.7)
 * so they fit comfortably within Firestore's 1 MiB document size limit.
 */

const MAX_WIDTH_PX = 1000;
const MAX_HEIGHT_PX = 1800;
const DEFAULT_JPEG_QUALITY = 0.7;
const MAX_DATA_URL_BYTES = 750_000; // Leave generous headroom below Firestore's 1 MiB doc limit

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Не вдалося відкрити вибране зображення'));
    };
    img.src = objectUrl;
  });
}

export async function compressLabPhotoToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Оберіть файл зображення (JPG, PNG, HEIC тощо)');
  }

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new Error('Пошкоджене зображення');
  }

  let scale = 1;
  if (srcWidth > MAX_WIDTH_PX) {
    scale = Math.min(scale, MAX_WIDTH_PX / srcWidth);
  }
  if (srcHeight * scale > MAX_HEIGHT_PX) {
    scale = Math.min(scale, MAX_HEIGHT_PX / srcHeight);
  }

  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Браузер не підтримує обробку зображень');
  }

  // Fill white backdrop so transparent PNGs compress cleanly to JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let dataUrl = canvas.toDataURL('image/jpeg', DEFAULT_JPEG_QUALITY);

  // Safety fallback if a very dense tall image still exceeds Firestore comfort margin
  if (dataUrl.length > MAX_DATA_URL_BYTES) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.55);
  }
  if (dataUrl.length > MAX_DATA_URL_BYTES) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(1, Math.round(targetWidth * 0.75));
    smallerCanvas.height = Math.max(1, Math.round(targetHeight * 0.75));
    const smallCtx = smallerCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.fillStyle = '#ffffff';
      smallCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
      smallCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.55);
    }
  }

  if (dataUrl.length > 920_000) {
    throw new Error('Фото занадто велике для збереження. Спробуйте інший знімок.');
  }

  return dataUrl;
}
