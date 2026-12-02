import { templates } from './templates';
import type { Area, RichMenuAction, RichMenuTemplate } from './types';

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
const overlap = (a: Area, b: Area) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1e-9 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1e-9;

export function isValidCustomTemplate(value: unknown): value is RichMenuTemplate {
  if (!record(value) || !['large', 'compact'].includes(String(value.size))) return false;
  const height = value.size === 'large' ? 1686 : 843;
  if (value.id !== `generated-${value.size}` || typeof value.label !== 'string' || value.label.length > 100 ||
      !finite(value.aspectRatio) || Math.abs(value.aspectRatio - 2500 / height) > 1e-9 ||
      !Array.isArray(value.areas) || value.areas.length < 1 || value.areas.length > 20) return false;
  const areas: Area[] = [];
  for (const [index, raw] of value.areas.entries()) {
    if (!record(raw) || raw.id !== String.fromCharCode(65 + index) ||
        ![raw.x, raw.y, raw.width, raw.height].every(finite)) return false;
    const area = raw as unknown as Area;
    if (area.x < 0 || area.y < 0 || area.width <= 0 || area.height <= 0 ||
        area.x + area.width > 1 + 1e-9 || area.y + area.height > 1 + 1e-9 ||
        areas.some(other => overlap(area, other))) return false;
    areas.push(area);
  }
  return true;
}

/** A null result preserves the mobile editor's initial, unselected layout. */
export function resolveMenuTemplate(templateId: string | null | undefined, customTemplate?: unknown): RichMenuTemplate | null {
  const official = templates.find(template => template.id === templateId);
  if (official) return official;
  return isValidCustomTemplate(customTemplate) && customTemplate.id === templateId ? customTemplate : null;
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
    typeof beforeDesign.layout === 'string' && beforeDesign.layout === afterDesign.layout &&
    beforeItems.length === afterItems.length;
  return Object.fromEntries(result.template.areas.map((area, index) => {
    const previous = previousActions[area.id];
    const before = beforeItems[index], after = afterItems[index];
    const beforeArea = beforeAreas[index], afterArea = afterAreas[index];
    const sameArea = record(beforeArea) && record(afterArea) &&
      ['x', 'y', 'width', 'height'].every(key => finite(beforeArea[key]) && beforeArea[key] === afterArea[key]);
    const unchanged = record(before) && record(after) &&
      before.type === after.type && before.value === after.value;
    const preserve = previous && ['none', 'coupon', 'reward'].includes(previous.type) && sameDesign && sameArea && unchanged;
    const preserveLabel = previous && ['text', 'url'].includes(previous.type) && typeof previous.label === 'string' &&
      sameDesign && unchanged && record(before) && record(after) && before.label === after.label;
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
  const height = raw.height as number;
  const menu = raw.richMenu;
  if (!record(menu.size) || menu.size.width !== 2500 || menu.size.height !== height || typeof menu.selected !== 'boolean' ||
      !Array.isArray(menu.areas) || menu.areas.length < 1 || menu.areas.length > 20) {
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
  if (!record(raw.design)) throw new Error('缺少可編輯設計資料');
  const designItems = Array.isArray(raw.design.items) ? raw.design.items : [];
  const areas: Area[] = [];
  const actions: Record<string, RichMenuAction> = {};
  const labels: string[] = [];
  for (const [index, item] of menu.areas.entries()) {
    if (!record(item) || !record(item.bounds) || !record(item.action)) throw new Error('熱區資料不正確');
    const bounds = item.bounds;
    if (![bounds.x, bounds.y, bounds.width, bounds.height].every(value => finite(value) && Number.isInteger(value))) {
      throw new Error('熱區座標需使用整數像素');
    }
    const x = bounds.x as number, y = bounds.y as number, width = bounds.width as number, areaHeight = bounds.height as number;
    if (x < 0 || y < 0 || width <= 0 || areaHeight <= 0 || x + width > 2500 || y + areaHeight > height) {
      throw new Error('熱區超出選單範圍');
    }
    const id = String.fromCharCode(65 + index);
    const area = { id, x: x / 2500, y: y / height, width: width / 2500, height: areaHeight / height };
    if (areas.some(other => overlap(area, other))) throw new Error('選單熱區不可重疊');
    areas.push(area);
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
  const size = height === 1686 ? 'large' : 'compact';
  return {
    template: { id: `generated-${size}`, label: `生成器・${areas.length}格`, size, aspectRatio: 2500 / height, areas },
    imageDataUrl: raw.imageDataUrl,
    imageName: `Linetech 選單生成器｜${name}`,
    labels, actions, chatBarText,
    initialDisplay: menu.selected ? 'show' : 'hide',
    design
  };
}
