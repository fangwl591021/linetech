import { Bell, HelpCircle, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { desktopTopPages, type DesktopTopPage } from '../domain/desktopModules';

export function TopBar({ page, onNavigate, lesson }: { page: DesktopTopPage; onNavigate: (page: DesktopTopPage) => void; lesson?: ReactNode }) {
  return (
    <>
      <header className="topbar">
        <div className="brand-lockup">
          <div className="line-wordmark">LINE</div>
          <div className="oa-wordmark">Official Account<br/>Manager</div>
        </div>
        <div className="account-strip">
          <span className="account-badge">K</span>
          <strong>LINEOA建置模擬器</strong>
          <span className="chev">⌄</span>
          <span className="muted">@k-linkintelligent</span>
          <span className="plan-pill">輕用量</span>
          <span>👥 782</span>
          <span>💬 回應模式：聊天</span>
        </div>
        <div className="topbar-actions">
          {lesson}
          <button type="button" className="topbar-tool" aria-label="通知" onClick={() => onNavigate('notifications')}><Bell size={19} /></button>
          <span className="avatar">T</span>
          <span>Tony-LINE@</span>
          <button type="button" className="topbar-tool" onClick={() => onNavigate('help')}><HelpCircle size={18} /> Help</button>
        </div>
      </header>
      <nav className="mainnav" aria-label="主要導覽">
        {desktopTopPages.map(([key, label]) => (
          <button type="button" key={key} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined}
            onClick={() => onNavigate(key)}>{label}</button>
        ))}
        <button type="button" className={page === 'settings' ? 'settings-link active' : 'settings-link'}
          aria-current={page === 'settings' ? 'page' : undefined} onClick={() => onNavigate('settings')}><Settings size={16}/> 設定</button>
      </nav>
    </>
  );
}
