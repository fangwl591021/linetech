import {
  BarChart3, Database, Megaphone, MessageCircleReply, MessagesSquare, PackageOpen, Users, UserRoundPlus,
  type LucideIcon,
} from 'lucide-react';
import type { DesktopModule } from '../domain/desktopModules';

type Entry = { id: DesktopModule; label: string };

const navigation: ({ icon: LucideIcon } & (Entry | { label: string; children: Entry[] }))[] = [
  { icon: Megaphone, id: 'broadcast', label: '群發訊息' },
  { icon: BarChart3, id: 'step-message', label: '漸進式訊息' },
  { icon: MessageCircleReply, label: '自動回應', children: [
    { id: 'autoreply', label: '自動回應訊息' },
    { id: 'ai-reply', label: 'AI 聊天機器人（β）' },
  ] },
  { icon: PackageOpen, label: '訊息項目', children: [
    { id: 'richmessage', label: '圖文訊息' },
    { id: 'advanced-video', label: '進階影片訊息' },
    { id: 'multipage', label: '多頁訊息' },
  ] },
  { icon: Users, label: '推廣相關', children: [
    { id: 'coupon', label: '優惠券' },
    { id: 'stampcard', label: '集點卡' },
    { id: 'survey', label: '問卷調查' },
    { id: 'lineTouch', label: 'LINE Touch' },
  ] },
  { icon: MessagesSquare, label: '聊天室相關', children: [
    { id: 'welcome', label: '加入好友的歡迎訊息' },
    { id: 'rich-menu', label: '圖文選單' },
  ] },
  { icon: Database, label: '資料管理', children: [
    { id: 'audience', label: '受眾' },
    { id: 'line-tag', label: '追蹤（LINE Tag）' },
  ] },
  { icon: UserRoundPlus, id: 'addfriend', label: '增加好友人數' },
];

export function Sidebar({ active, onNavigate }: { active: DesktopModule; onNavigate: (page: DesktopModule) => void }) {
  return <aside className="sidebar">
    <nav aria-label="教學功能">
      {navigation.map(entry => {
        const Icon = entry.icon;
        if ('children' in entry) return <details className="desktop-nav-group" key={entry.label} open>
          <summary className="nav-row has-content"><Icon size={19} /><span>{entry.label}</span>
            <span className="arrow" aria-hidden="true">⌄</span>
          </summary>
          {entry.children.map(child => <button key={child.id} type="button" className="subnav desktop-subnav"
            aria-current={active === child.id ? 'page' : undefined} onClick={() => onNavigate(child.id)}>{child.label}</button>)}
        </details>;
        return <button key={entry.id} type="button" className="nav-row desktop-direct-nav"
          aria-current={active === entry.id ? 'page' : undefined} onClick={() => onNavigate(entry.id)}>
          <Icon size={19} /><span>{entry.label}</span><span className="arrow" aria-hidden="true">›</span>
        </button>;
      })}
    </nav>
  </aside>;
}
