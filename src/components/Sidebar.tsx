import type { ReactNode } from 'react';
import {
  BarChart3,
  Bot,
  Database,
  Megaphone,
  MessageCircleReply,
  MessagesSquare,
  PackageOpen,
  Users,
  UserRoundPlus
} from 'lucide-react';

interface SidebarProps {
  active: 'rich-menu' | 'coupon' | 'autoreply' | 'welcome';
  onNavigate: (page: SidebarProps['active']) => void;
}

export function Sidebar({ active, onNavigate }: SidebarProps) {
  return (
    <aside className="sidebar">
      <NavItem icon={<Megaphone size={19}/>} label="群發訊息" />
      <NavItem icon={<BarChart3 size={19}/>} label="漸進式訊息" />
      <NavItem icon={<MessageCircleReply size={19}/>} label="自動回應" badge="AI β" active={active === 'autoreply'} expanded />
      <button type="button" className={`subnav desktop-subnav${active === 'autoreply' ? ' active' : ''}`}
        aria-current={active === 'autoreply' ? 'page' : undefined} onClick={() => onNavigate('autoreply')}>自動回應訊息</button>
      <div className="sidebar-ai-hint">
        <Bot size={14}/><span>AI 聊天機器人（β）</span>
      </div>

      <div className="sidebar-divider" />
      <NavItem icon={<PackageOpen size={19}/>} label="訊息項目" />
      <NavItem icon={<Users size={19}/>} label="推廣相關" active={active === 'coupon'} expanded />
      <button type="button" className={`subnav desktop-subnav${active === 'coupon' ? ' active' : ''}`}
        aria-current={active === 'coupon' ? 'page' : undefined} onClick={() => onNavigate('coupon')}>優惠券</button>

      <div className="sidebar-divider" />
      <div className="nav-group open">
        <NavItem icon={<MessagesSquare size={19}/>} label="聊天室相關" active={active === 'rich-menu' || active === 'welcome'} expanded />
        <button type="button" className={`subnav desktop-subnav${active === 'welcome' ? ' active' : ''}`}
          aria-current={active === 'welcome' ? 'page' : undefined} onClick={() => onNavigate('welcome')}>加入好友的歡迎訊息</button>
        <button type="button" className={`subnav desktop-subnav${active === 'rich-menu' ? ' active' : ''}`}
          aria-current={active === 'rich-menu' ? 'page' : undefined} onClick={() => onNavigate('rich-menu')}>圖文選單</button>
      </div>

      <NavItem icon={<Database size={19}/>} label="資料管理" />
      <div className="sidebar-divider" />
      <NavItem icon={<UserRoundPlus size={19}/>} label="增加好友人數" />

      <div className="sidebar-current-note">
        <strong>2026.11 功能基準</strong>
        <span>已納入 AI 聊天機器人（β）、新版商業簡介規格與新版圖文選單流程。</span>
      </div>
    </aside>
  );
}

function NavItem({ icon, label, badge, active, expanded }: {
  icon: ReactNode;
  label: string;
  badge?: string;
  active?: boolean;
  expanded?: boolean;
}) {
  return <div className={`nav-row${active ? ' green' : ''}`}>
    {icon}<span>{label}</span>{badge && <b className="nav-new-badge">{badge}</b>}
    <span className="arrow" aria-hidden="true">{expanded ? '⌄' : '›'}</span>
  </div>;
}
