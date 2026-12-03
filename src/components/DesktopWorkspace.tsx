import { useState } from 'react';
import type { DesktopModule, DesktopWorkspaceModule } from '../domain/desktopModules';
import { MobileBroadcastSimulator } from '../mobile/MobileBroadcastSimulator';
import { MobileFeaturePage, type FeatureKey } from '../mobile/MobileFeaturePage';
import { FriendGrowthPage, FriendGrowthPractice, type FriendTool } from '../mobile/FriendGrowthPage';
import { DesktopCampaignPractice } from './DesktopCampaignPractice';
import { DesktopMessageAssets } from './DesktopMessageAssets';
import { DesktopServicePractice } from './DesktopServicePractice';
import './desktop-workspace.css';

const sharedFeatures = {
  analytics: '分析', chat: '聊天', businessProfile: '商業簡介', extensions: '擴充功能', settings: '設定',
  notifications: '通知', help: 'Help', billing: '帳務專區', richmessage: '圖文訊息', stampcard: '集點卡',
  lineTouch: 'LINE Touch',
  latest: '最新資訊',
} satisfies Partial<Record<FeatureKey, string>>;

const featureTarget: Record<FeatureKey, DesktopModule> = {
  welcome: 'welcome', autoreply: 'autoreply', richmessage: 'richmessage', multipage: 'multipage',
  coupon: 'coupon', stampcard: 'stampcard', addfriend: 'addfriend', businessProfile: 'businessProfile',
  lineTouch: 'lineTouch', billing: 'billing', latest: 'latest', settings: 'settings', help: 'help',
  extensions: 'extensions', chat: 'chat', analytics: 'analytics', notifications: 'notifications',
};

export default function DesktopWorkspace({ kind, onBack, onNavigate, initialCreate }: {
  kind: DesktopWorkspaceModule;
  onBack: () => void;
  onNavigate: (page: DesktopModule) => void;
  initialCreate?: boolean;
}) {
  const [friendTool, setFriendTool] = useState<FriendTool | null>(null);

  switch (kind) {
    case 'step-message':
    case 'audience':
    case 'line-tag': return <DesktopCampaignPractice kind={kind} />;
    case 'multipage':
    case 'survey':
    case 'advanced-video': return <DesktopMessageAssets kind={kind} initialCreate={initialCreate} />;
    case 'voom':
    case 'oa-plus':
    case 'shop':
    case 'ai-reply': return <DesktopServicePractice kind={kind} onNavigate={onNavigate} />;
    case 'broadcast': return <section className="desktop-practice-content">
      <header className="desktop-practice-heading"><h1>群發訊息</h1>
        <a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-sendmsg/" target="_blank" rel="noreferrer">官方操作手冊</a>
      </header>
      <div className="desktop-feature-surface"><MobileBroadcastSimulator onBack={onBack} initialCreate={initialCreate} embedded /></div>
    </section>;
    case 'addfriend': return <section className="desktop-practice-content">
      <header className="desktop-practice-heading"><h1>增加好友人數</h1></header>
      <div className="desktop-friend-practice">
        <div className="desktop-feature-surface"><FriendGrowthPage tool={friendTool} onSelect={setFriendTool} onBack={onBack} /></div>
        <aside><FriendGrowthPractice tool={friendTool} onSelect={setFriendTool} onCoupon={() => onNavigate('coupon')} /></aside>
      </div>
    </section>;
    default: return <section className="desktop-practice-content">
      <header className="desktop-practice-heading"><h1>{sharedFeatures[kind]}</h1></header>
      <div className="desktop-feature-surface"><MobileFeaturePage key={kind} feature={kind} onBack={onBack} initialCreate={initialCreate}
        onOpenFeature={feature => onNavigate(featureTarget[feature])} /></div>
    </section>;
  }
}
