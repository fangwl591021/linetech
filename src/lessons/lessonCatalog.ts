import type { DesktopModule } from '../domain/desktopModules';
import { adminLessons } from './adminLessons';
import { campaignLessons } from './campaignLessons';
import { messageLessons } from './messageLessons';
import type { Lesson } from './lessonTypes';

export const lessons: Record<DesktopModule, Lesson> = {
  ...messageLessons,
  ...campaignLessons,
  ...adminLessons,
};

export const lessonGroups: { title: string; modules: DesktopModule[] }[] = [
  { title: '開始與管理', modules: ['dashboard', 'businessProfile', 'settings', 'notifications', 'billing', 'latest', 'help', 'extensions'] },
  { title: '訊息與聊天室', modules: ['broadcast', 'step-message', 'autoreply', 'ai-reply', 'welcome', 'chat', 'richmessage', 'multipage', 'advanced-video', 'rich-menu'] },
  { title: '行銷與成效', modules: ['coupon', 'stampcard', 'survey', 'lineTouch', 'addfriend', 'audience', 'line-tag', 'analytics'] },
  { title: '商店與其他服務', modules: ['oa-plus', 'shop', 'voom'] },
];

const squareImage = { file: 'coffee-square.png', label: '下載 1040 × 1040 範例圖' };
const menuImage = { file: 'coffee-menu.png', label: '下載咖啡商品範例圖' };

export const lessonMaterials: Partial<Record<DesktopModule, { file: string; label: string }[]>> = {
  richmessage: [squareImage],
  multipage: [squareImage, menuImage],
  'advanced-video': [{ file: 'coffee-class.mp4', label: '下載 MP4 練習影片' }],
  coupon: [squareImage],
  businessProfile: [menuImage],
};
