export const desktopTopPages = [
  ['home', '主頁'],
  ['analytics', '分析'],
  ['chat', '聊天'],
  ['businessProfile', '商業簡介'],
  ['voom', 'LINE VOOM'],
  ['extensions', '擴充功能'],
  ['shop', '開店幫手'],
  ['oa-plus', 'OA Plus'],
] as const;

export type DesktopTopPage = typeof desktopTopPages[number][0] | 'settings' | 'notifications' | 'help';

export type DesktopModule = Exclude<DesktopTopPage, 'home'> |
  'rich-menu' | 'coupon' | 'autoreply' | 'ai-reply' | 'welcome' | 'broadcast' | 'step-message' |
  'richmessage' | 'multipage' | 'advanced-video' | 'stampcard' | 'survey' | 'lineTouch' |
  'audience' | 'line-tag' | 'addfriend' | 'billing' | 'dashboard' | 'latest';

export type DesktopWorkspaceModule = Exclude<DesktopModule, 'rich-menu' | 'coupon' | 'autoreply' | 'welcome' | 'dashboard'>;
export type DesktopEntry = 'create';

export const isTopPage = (module: DesktopModule): module is Exclude<DesktopTopPage, 'home'> =>
  desktopTopPages.some(([page]) => page === module) || ['settings', 'notifications', 'help'].includes(module);
