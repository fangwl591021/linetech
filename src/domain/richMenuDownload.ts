import { richMenuImageSizes } from './templates';
import type { RichMenuTemplate } from './types';

const maximumBytes = 1_000_000;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const jpegSignature = [255, 216, 255];
const jpegQualities = [0.94, 0.86, 0.78, 0.68, 0.56, 0.44, 0.32, 0.22, 0.12, 0];

interface DownloadOptions {
  imageDataUrl: string;
  filename: string;
  size: RichMenuTemplate['size'];
}

function encode(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.size && blob.type === type) resolve(blob);
      else reject(new Error('無法產生選單圖片，請重新上傳圖片後再試。'));
    }, type, quality);
  });
}

async function prepareImage(imageDataUrl: string, size: RichMenuTemplate['size']): Promise<Blob> {
  if (!/^data:image\/(?:png|jpeg|svg\+xml)[;,]/i.test(imageDataUrl)) {
    throw new Error('請先為圖文選單設定圖片。');
  }

  const image = new Image();
  image.src = imageDataUrl;
  let original: Blob;
  try {
    const [response] = await Promise.all([fetch(imageDataUrl), image.decode()]);
    original = await response.blob();
  } catch {
    throw new Error('無法讀取圖文選單圖片，請重新上傳後再試。');
  }
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!richMenuImageSizes[size].some(([w, h]) => width === w && height === h)) {
    throw new Error('圖片尺寸不符合目前的圖文選單版型，請更換圖片後再下載。');
  }

  const header = new Uint8Array(await original.slice(0, 8).arrayBuffer());
  const isPng = original.type === 'image/png' && pngSignature.every((value, index) => value === header[index]);
  const isJpeg = original.type === 'image/jpeg' && jpegSignature.every((value, index) => value === header[index]);
  if ((isPng || isJpeg) && original.size < maximumBytes) return original;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('瀏覽器無法產生選單圖片。');
  context.drawImage(image, 0, 0);

  if (!isJpeg) {
    const png = await encode(canvas, 'image/png');
    if (png.size < maximumBytes) return png;
  }

  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  for (const quality of jpegQualities) {
    const jpeg = await encode(canvas, 'image/jpeg', quality);
    if (jpeg.size < maximumBytes) return jpeg;
  }
  throw new Error('選單圖片壓縮後仍未小於 1 MB，請調整圖片後再下載。');
}

export async function downloadRichMenuImage({ imageDataUrl, filename, size }: DownloadOptions) {
  const image = await prepareImage(imageDataUrl, size);
  const stem = filename.trim().replace(/\.(?:png|jpe?g|svg)$/i, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').slice(0, 120);
  const extension = image.type === 'image/png' ? 'png' : 'jpg';
  const name = (stem || 'LINE-圖文選單') + '.' + extension;

  const url = URL.createObjectURL(image);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  return { filename: name, bytes: image.size };
}
