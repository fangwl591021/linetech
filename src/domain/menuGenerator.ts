import { getTemplateImageSize, getTemplatePixelBounds, templates } from './templates';
import type { RichMenuAction, RichMenuTemplate } from './types';

export interface MenuGeneratorResult {
  template: RichMenuTemplate;
  imageDataUrl: string;
  imageName: string;
  labels: string[];
  actions: Record<string, RichMenuAction>;
  chatBarText: string;
  initialDisplay: 'show' | 'hide';
  design: unknown;
}

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const boundsKeys = ['x', 'y', 'width', 'height'] as const;

/** Legacy generated artwork is usable only when its original areas match an official preset. */
export function resolveMenuTemplate(templateId: string | null | undefined, customTemplate?: unknown): RichMenuTemplate | null {
  const official = templates.find(template => template.id === templateId);
  if (official) return official;
  if (!record(customTemplate) || customTemplate.id !== templateId ||
      (customTemplate.size !== 'large' && customTemplate.size !== 'compact') ||
      templateId !== `generated-${customTemplate.size}` || !Array.isArray(customTemplate.areas)) return null;

  const savedAreas: unknown[] = customTemplate.areas;
  const { width, height } = getTemplateImageSize(customTemplate.size);
  return templates.find(template => {
    if (template.size !== customTemplate.size || template.areas.length !== savedAreas.length) return false;
    return getTemplatePixelBounds(template).every((bounds, index) => {
      const saved = savedAreas[index];
      if (!record(saved) || saved.id !== template.areas[index].id) return false;
      return boundsKeys.every(key => {
        const value = saved[key];
        const dimension = key === 'x' || key === 'width' ? width : height;
        return finite(value) && Math.abs(value * dimension - bounds[key]) < 1e-6;
      });
    });
  }) ?? null;
}

type SimulatorAction = Pick<RichMenuAction, 'type' | 'value'> & { label?: string };

/** Refresh supported settings before reopening an existing visual design. */
export function prepareGeneratorDesign(
  design: unknown,
  actions: Record<string, SimulatorAction>,
  chatBarText: string,
  initialDisplay: 'show' | 'hide'
): unknown {
  if (!record(design) || !Array.isArray(design.items)) return undefined;
  try {
    const clean: unknown = JSON.parse(JSON.stringify(design));
    if (!record(clean) || !Array.isArray(clean.items) || !clean.items.every(record)) return undefined;
    clean.items = clean.items.map((item, index) => {
      const action = actions[String.fromCharCode(65 + index)];
      return action && (action.type === 'text' || action.type === 'url')
        ? { ...item, type: action.type === 'text' ? 'message' : 'uri', value: action.value }
        : item;
    });
    clean.chatBarText = chatBarText;
    clean.selected = initialDisplay === 'show';
    return clean;
  } catch {
    return undefined;
  }
}

/** Visual-only changes keep simulator actions that the generator cannot edit. */
export function mergeGeneratedActions(
  result: MenuGeneratorResult,
  previousActions: Record<string, SimulatorAction>,
  previousDesign: unknown
): Record<string, RichMenuAction & { label?: string }> {
  const beforeDesign = record(previousDesign) ? previousDesign : null;
  const afterDesign = record(result.design) ? result.design : null;
  const beforeItems = beforeDesign && Array.isArray(beforeDesign.items) ? beforeDesign.items : [];
  const afterItems = afterDesign && Array.isArray(afterDesign.items) ? afterDesign.items : [];
  const beforeAreas = beforeDesign && Array.isArray(beforeDesign.areas) ? beforeDesign.areas : [];
  const afterAreas = afterDesign && Array.isArray(afterDesign.areas) ? afterDesign.areas : [];
  const sameDesign = beforeDesign && afterDesign &&
    typeof beforeDesign.linetechDesignId === 'string' && Boolean(beforeDesign.linetechDesignId.trim()) &&
    beforeDesign.linetechDesignId === afterDesign.linetechDesignId &&
    typeof beforeDesign.size === 'string' && beforeDesign.size === afterDesign.size &&
    beforeItems.length === afterItems.length;
  const sameLayout = sameDesign && beforeDesign.layout === afterDesign.layout;
  // Reflowed legacy drafts retain the same item's action even though its rectangle moved.
  const migratedLayout = sameDesign && (beforeDesign.schemaVersion === 1 || beforeDesign.schemaVersion === 2) &&
    afterDesign.schemaVersion === 3;
  return Object.fromEntries(result.template.areas.map((area, index) => {
    const previous = previousActions[area.id];
    const before = beforeItems[index], after = afterItems[index];
    const beforeArea = beforeAreas[index], afterArea = afterAreas[index];
    const sameArea = record(beforeArea) && record(afterArea) &&
      boundsKeys.every(key => finite(beforeArea[key]) && beforeArea[key] === afterArea[key]);
    const unchanged = record(before) && record(after) &&
      before.type === after.type && before.value === after.value;
    const sameArtworkLabel = record(before) && record(after) && before.label === after.label;
    const preserve = previous && ['none', 'coupon', 'reward'].includes(previous.type) &&
      (sameLayout && sameArea || migratedLayout && sameArtworkLabel) && unchanged;
    const preserveLabel = previous && ['text', 'url'].includes(previous.type) && typeof previous.label === 'string' &&
      (sameLayout || migratedLayout) && unchanged && sameArtworkLabel;
    const action = preserve ? { ...previous, id: area.id } : {
      ...result.actions[area.id], ...(preserveLabel ? { label: previous.label } : {})
    };
    return [area.id, action];
  }));
}

export function isSafeMenuUri(value: string): boolean {
  if (!value || value.length > 10_000 || value !== value.trim() || /[\u0000-\u0020\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return Boolean(url.hostname) && !url.username && !url.password;
    if (url.protocol === 'tel:') return /^tel:\+?[0-9().-]+(?:;[a-z0-9=.-]+)*$/i.test(value);
    return url.protocol === 'line:' && /^line:\/\/[^\s]+$/i.test(value);
  } catch {
    return false;
  }
}

function requiredText(value: unknown, max: number, field: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error(`${field}格式不正確`);
  }
  return value;
}

export function parseGeneratorPayload(raw: unknown): MenuGeneratorResult {
  if (!record(raw) || raw.width !== 2500 || (raw.height !== 1686 && raw.height !== 843) || !record(raw.richMenu)) {
    throw new Error('選單尺寸或資料格式不正確');
  }
  const template = templates.find(entry => entry.id === raw.templateId);
  if (!template || raw.height !== getTemplateImageSize(template.size).height) {
    throw new Error('請使用 LINE OA 管理後台提供的圖文選單版型。');
  }
  const height = raw.height;
  const menu = raw.richMenu;
  if (!record(menu.size) || menu.size.width !== 2500 || menu.size.height !== height || typeof menu.selected !== 'boolean' ||
      !Array.isArray(menu.areas) || menu.areas.length !== template.areas.length) {
    throw new Error('選單版型或熱區資料不正確');
  }
  if (typeof raw.imageDataUrl !== 'string' || raw.imageDataUrl.length > 1_400_000 ||
      !/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw.imageDataUrl)) {
    throw new Error('選單圖片需為 PNG 或 JPEG，且不超過 1MB');
  }
  const encodedImage = raw.imageDataUrl.slice(raw.imageDataUrl.indexOf(',') + 1);
  const padding = encodedImage.endsWith('==') ? 2 : encodedImage.endsWith('=') ? 1 : 0;
  if (encodedImage.length % 4 !== 0 || encodedImage.length * 3 / 4 - padding > 1_000_000) {
    throw new Error('選單圖片需為 PNG 或 JPEG，且不超過 1MB');
  }
  const name = requiredText(menu.name, 300, '選單名稱');
  const chatBarText = requiredText(menu.chatBarText, 14, '選單列文字');
  if (!record(raw.design) || raw.design.schemaVersion !== 3 || raw.design.layout !== template.id ||
      !Array.isArray(raw.design.items) || raw.design.items.length !== template.areas.length ||
      !Array.isArray(raw.design.areas) || raw.design.areas.length !== template.areas.length) {
    throw new Error('缺少符合版型的可編輯設計資料');
  }
  const designItems = raw.design.items;
  const designAreas = raw.design.areas;
  const expectedBounds = getTemplatePixelBounds(template);
  const actions: Record<string, RichMenuAction> = {};
  const labels: string[] = [];
  for (const [index, item] of menu.areas.entries()) {
    if (!record(item) || !record(item.bounds) || !record(item.action)) throw new Error('熱區資料不正確');
    const bounds = item.bounds;
    const drawing = designAreas[index];
    if (!record(drawing) || !boundsKeys.every(key =>
      bounds[key] === expectedBounds[index][key] && drawing[key] === bounds[key])) {
      throw new Error('圖片的點擊區與 LINE OA 官方版型不符。');
    }
    const { id } = template.areas[index];
    const action = item.action;
    const designItem = designItems[index];
    const label = record(designItem) && typeof designItem.label === 'string' && designItem.label.trim()
      ? requiredText(designItem.label, 24, '按鈕文字') : `功能 ${id}`;
    labels.push(label);
    if (action.type === 'message') {
      actions[id] = { id, type: 'text', value: requiredText(action.text, 300, '傳送文字') };
    } else if (action.type === 'uri') {
      const uri = requiredText(action.uri, 10_000, '網址');
      if (!isSafeMenuUri(uri)) throw new Error('網址僅支援 https、http、tel 或 line');
      actions[id] = { id, type: 'url', value: uri };
    } else {
      throw new Error('選單動作僅支援文字或網址');
    }
  }
  let design: unknown;
  try {
    const serialized = JSON.stringify(raw.design);
    if (serialized.length > 35 * 1024 * 1024) throw new Error('oversize');
    design = JSON.parse(serialized);
  } catch {
    throw new Error('可編輯設計資料過大或格式不正確');
  }
  return {
    template,
    imageDataUrl: raw.imageDataUrl,
    imageName: `Linetech 選單生成器｜${name}`,
    labels, actions, chatBarText,
    initialDisplay: menu.selected ? 'show' : 'hide',
    design
  };
}
