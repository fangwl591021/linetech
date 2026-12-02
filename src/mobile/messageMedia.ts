import { readImage } from './trainingAssets';

export const broadcastMedia = {
  照片: { accept: 'image/jpeg,image/png', prefix: 'image/' },
  影片: { accept: 'video/mp4,video/webm,video/quicktime', prefix: 'video/' },
  語音訊息: { accept: 'audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm', prefix: 'audio/' },
};

export type BroadcastMediaType = keyof typeof broadcastMedia;
export const localMediaLimit = 2 * 1024 * 1024;

export function isBroadcastMedia(type: string): type is BroadcastMediaType {
  return Object.hasOwn(broadcastMedia, type);
}

export async function readBroadcastMedia(file: File, type: BroadcastMediaType): Promise<string> {
  if (type === '照片') return readImage(file, localMediaLimit);
  if (!file.type.startsWith(broadcastMedia[type].prefix) || file.size === 0 || file.size > localMediaLimit) {
    throw new Error('請選擇 2 MB 以內且格式相符的教學檔案。');
  }
  const media = document.createElement(type === '影片' ? 'video' : 'audio');
  if (!media.canPlayType(file.type)) throw new Error('此瀏覽器無法播放這個檔案格式。');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('檔案讀取失敗，請重新選擇。'));
    reader.readAsDataURL(file);
  });
}
