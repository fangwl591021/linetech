import type { RichMenuTemplate } from './types';

const area = (id: string, x: number, y: number, width: number, height: number) => ({ id, x, y, width, height });

export const templates: RichMenuTemplate[] = [
  {
    id: 'large-6', label: '大・6格', size: 'large', aspectRatio: 2500 / 1686,
    areas: [
      area('A', 0, 0, 1/3, 1/2), area('B', 1/3, 0, 1/3, 1/2), area('C', 2/3, 0, 1/3, 1/2),
      area('D', 0, 1/2, 1/3, 1/2), area('E', 1/3, 1/2, 1/3, 1/2), area('F', 2/3, 1/2, 1/3, 1/2)
    ]
  },
  {
    id: 'large-4', label: '大・4格', size: 'large', aspectRatio: 2500 / 1686,
    areas: [area('A',0,0,.5,.5),area('B',.5,0,.5,.5),area('C',0,.5,.5,.5),area('D',.5,.5,.5,.5)]
  },
  {
    id: 'large-4-top', label: '大・上1下3', size: 'large', aspectRatio: 2500 / 1686,
    areas: [area('A',0,0,1,.5),area('B',0,.5,1/3,.5),area('C',1/3,.5,1/3,.5),area('D',2/3,.5,1/3,.5)]
  },
  {
    id: 'large-3-side', label: '大・左大右2', size: 'large', aspectRatio: 2500 / 1686,
    areas: [area('A',0,0,2/3,1),area('B',2/3,0,1/3,.5),area('C',2/3,.5,1/3,.5)]
  },
  {
    id: 'large-2-horizontal', label: '大・上下2格', size: 'large', aspectRatio: 2500 / 1686,
    areas: [area('A',0,0,1,.5),area('B',0,.5,1,.5)]
  },
  {
    id: 'large-2-vertical', label: '大・左右2格', size: 'large', aspectRatio: 2500 / 1686,
    areas: [area('A',0,0,.5,1),area('B',.5,0,.5,1)]
  },
  {
    id: 'large-1', label: '大・1格', size: 'large', aspectRatio: 2500 / 1686,
    areas: [area('A',0,0,1,1)]
  },
  {
    id: 'compact-3', label: '小・3格', size: 'compact', aspectRatio: 2500 / 843,
    areas: [area('A',0,0,1/3,1),area('B',1/3,0,1/3,1),area('C',2/3,0,1/3,1)]
  },
  {
    id: 'compact-left', label: '小・左大右小', size: 'compact', aspectRatio: 2500 / 843,
    areas: [area('A',0,0,2/3,1),area('B',2/3,0,1/3,1)]
  },
  {
    id: 'compact-right', label: '小・左小右大', size: 'compact', aspectRatio: 2500 / 843,
    areas: [area('A',0,0,1/3,1),area('B',1/3,0,2/3,1)]
  },
  {
    id: 'compact-2', label: '小・2格', size: 'compact', aspectRatio: 2500 / 843,
    areas: [area('A',0,0,.5,1),area('B',.5,0,.5,1)]
  },
  {
    id: 'compact-1', label: '小・1格', size: 'compact', aspectRatio: 2500 / 843,
    areas: [area('A',0,0,1,1)]
  }
];

export const defaultTemplate = templates[0];

export const richMenuImageSizes = {
  large: [[2500, 1686], [1200, 810], [800, 540]],
  compact: [[2500, 843], [1200, 405], [800, 270]],
} as const;

export function getTemplateImageSize(size: RichMenuTemplate['size']) {
  const [width, height] = richMenuImageSizes[size][0];
  return { width, height };
}

export function getTemplatePixelBounds(template: RichMenuTemplate) {
  const { width, height } = getTemplateImageSize(template.size);
  return template.areas.map(area => {
    const x = Math.round(area.x * width);
    const y = Math.round(area.y * height);
    return {
      x, y,
      width: Math.round((area.x + area.width) * width) - x,
      height: Math.round((area.y + area.height) * height) - y
    };
  });
}

export async function readRichMenuImage(file: File, size: RichMenuTemplate['size']): Promise<string> {
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 1_000_000) {
    throw new Error('請上傳 1 MB 以內的 JPG、JPEG 或 PNG。');
  }
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const signature = file.type === 'image/png' ? [137, 80, 78, 71, 13, 10, 26, 10] : [255, 216, 255];
  if (!signature.every((byte, index) => header[index] === byte)) {
    throw new Error('檔案內容需為 JPG、JPEG 或 PNG。');
  }
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('檔案讀取失敗。'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error('圖片無法讀取。');
  }
  const allowed = richMenuImageSizes[size];
  if (!allowed.some(([width, height]) => image.naturalWidth === width && image.naturalHeight === height)) {
    throw new Error(`圖片尺寸不符（${image.naturalWidth} × ${image.naturalHeight} px），請使用 ${allowed.map(dimensions => dimensions.join(' × ')).join('、')} px。`);
  }
  return url;
}
