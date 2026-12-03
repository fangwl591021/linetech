import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, BarChart3, BookOpen, ChevronDown, CircleHelp, FilePlus2, Film, GalleryHorizontal, Image,
  MessageCircle, Send, Ticket, Users, X,
} from 'lucide-react';
import type { DesktopModule } from '../domain/desktopModules';
import { broadcastMonthlyQuota, broadcastMonthlyUsed, broadcastTimeLabel, readBroadcastRecords } from '../mobile/broadcastState';
import {
  accountKey, announcementKey, chatKey, defaultAccount, initialAnnouncements, initialChats, useFeatureState,
} from '../mobile/featureLocalState';
import { describeReplyMessage } from '../mobile/replyMessageTypes';
import './desktop-home.css';

type Navigate = (module: DesktopModule, entry?: 'create') => void;
type Shortcut = { label: string; module: DesktopModule; entry?: 'create' };

const contentChoices = [
  { label: '圖文訊息', icon: Image, module: 'richmessage', detail: '為一張圖片設定可點選區域。' },
  { label: '進階影片訊息', icon: Film, module: 'advanced-video', detail: '上傳影片並設定連結按鈕。' },
  { label: '多頁訊息', icon: GalleryHorizontal, module: 'multipage', detail: '用多張卡片呈現不同內容。' },
  { label: '優惠券', icon: Ticket, module: 'coupon', detail: '設定優惠內容、效期與領取方式。' },
] as const;

const checklist: { title: string; shortcuts: Shortcut[] }[] = [
  { title: '初始設定', shortcuts: [
    { label: '設定帳號資料', module: 'settings' },
    { label: '編輯商業簡介', module: 'businessProfile' },
  ] },
  { title: '增加好友人數', shortcuts: [
    { label: '開啟增加好友工具', module: 'addfriend' },
    { label: '查看好友分析', module: 'analytics' },
  ] },
  { title: '與好友用戶互動', shortcuts: [
    { label: '自訂加入好友的歡迎訊息', module: 'welcome' },
    { label: '設定自動回應', module: 'autoreply' },
    { label: '設定圖文選單', module: 'rich-menu' },
  ] },
  { title: '吸引更多顧客', shortcuts: [
    { label: '建立優惠券', module: 'coupon', entry: 'create' },
    { label: '設定集點卡', module: 'stampcard' },
    { label: '建立問卷調查', module: 'survey', entry: 'create' },
  ] },
  { title: '輕鬆經營帳號', shortcuts: [
    { label: '設定受眾', module: 'audience' },
    { label: '設定漸進式訊息', module: 'step-message' },
    { label: '設定 LINE Tag', module: 'line-tag' },
  ] },
];

export function DesktopHome({ onNavigate }: { onNavigate: Navigate }) {
  const chooser = useRef<HTMLDialogElement>(null);
  const [account] = useFeatureState(accountKey, defaultAccount);
  const [chats] = useFeatureState(chatKey, initialChats);
  const [announcements] = useFeatureState(announcementKey, initialAnnouncements);
  const [broadcasts, setBroadcasts] = useState(readBroadcastRecords);
  useEffect(() => {
    const reload = () => setBroadcasts(readBroadcastRecords());
    window.addEventListener('storage', reload);
    return () => window.removeEventListener('storage', reload);
  }, []);

  const recentBroadcasts = [...broadcasts].sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')).slice(0, 3);
  const unread = chats.filter(thread => thread.unread).length;
  const monthUsed = broadcastMonthlyUsed(broadcasts, new Date());

  return <section className="desktop-home" aria-labelledby="desktop-home-title">
    <header className="desktop-home-head">
      <div>
        <h1 id="desktop-home-title">主頁</h1>
        <p>{account.name === defaultAccount.name ? 'LINEOA建置模擬器 · 教學帳號' : account.name}</p>
        {account.status && <p className="desktop-home-status">{account.status}</p>}
      </div>
      <button type="button" className="desktop-home-secondary" onClick={() => onNavigate('businessProfile')}>編輯帳號</button>
    </header>

    <section className="desktop-home-actions" aria-label="常用操作">
      <button type="button" className="desktop-home-quick strong" aria-label="建立新訊息" onClick={() => onNavigate('broadcast', 'create')}>
        <span className="desktop-home-quick-icon"><Send size={21} aria-hidden="true" /></span>
        <span><strong>建立新訊息</strong><small>編輯群發內容、傳送對象與時間。</small></span>
        <ArrowRight size={19} aria-hidden="true" />
      </button>
      <button type="button" className="desktop-home-quick" aria-label="建立內容" onClick={() => chooser.current?.showModal()}>
        <span className="desktop-home-quick-icon"><FilePlus2 size={21} aria-hidden="true" /></span>
        <span><strong>建立內容</strong><small>新增群發可搭配使用的素材。</small></span>
        <ArrowRight size={19} aria-hidden="true" />
      </button>
    </section>

    <div className="desktop-home-overview">
      <section className="desktop-home-card desktop-home-checklist" aria-labelledby="desktop-home-setup">
        <div className="desktop-home-card-head">
          <h2 id="desktop-home-setup"><BookOpen size={19} aria-hidden="true" />基本設定列表</h2>
          <button type="button" className="desktop-home-text" onClick={() => onNavigate('rich-menu', 'create')}>建立圖文選單<ArrowRight size={15} aria-hidden="true" /></button>
        </div>
        <div className="desktop-home-steps">
          {checklist.map((group, index) => <details key={group.title} open={index === 0 ? true : undefined}>
            <summary>{group.title}<ChevronDown size={16} aria-hidden="true" /></summary>
            <ul>{group.shortcuts.map(shortcut => <li key={shortcut.label}>
              <button type="button" onClick={() => onNavigate(shortcut.module, shortcut.entry)}>
                {shortcut.label}<ArrowRight size={15} aria-hidden="true" />
              </button>
            </li>)}</ul>
          </details>)}
        </div>
      </section>

      <div className="desktop-home-activity">
        <section className="desktop-home-card" aria-labelledby="desktop-home-friends">
          <div className="desktop-home-card-head">
            <h2 id="desktop-home-friends"><Users size={19} aria-hidden="true" />好友</h2>
            <button type="button" className="desktop-home-text" onClick={() => onNavigate('analytics')}>前往分析畫面<ArrowRight size={15} aria-hidden="true" /></button>
          </div>
          <dl className="desktop-home-metrics">
            <div><dt>練習聯絡人</dt><dd>{chats.length}</dd></div>
            <div><dt>未讀聊天室</dt><dd>{unread}</dd></div>
            <div><dt>已加標籤</dt><dd>{chats.filter(thread => thread.tags.length).length}</dd></div>
          </dl>
        </section>
        <section className="desktop-home-card" aria-labelledby="desktop-home-broadcast">
          <div className="desktop-home-card-head">
            <h2 id="desktop-home-broadcast"><BarChart3 size={19} aria-hidden="true" />群發訊息</h2>
            <button type="button" className="desktop-home-text" onClick={() => onNavigate('broadcast')}>前往訊息一覽<ArrowRight size={15} aria-hidden="true" /></button>
          </div>
          <p className="desktop-home-quota">本月練習已用 <strong>{monthUsed}</strong> / {broadcastMonthlyQuota} 則</p>
          {recentBroadcasts.length > 0 ? <ul className="desktop-home-history">
            {recentBroadcasts.map(record => <li key={record.id}>
              <div><strong>{record.messages[0] ? describeReplyMessage(record.messages[0]).slice(0, 48) : '未填寫內容'}</strong>
                <small>{broadcastTimeLabel(record.deliveredAt || record.updatedAt)}</small></div>
              <span>{record.status}</span>
            </li>)}
          </ul> : <p className="desktop-home-empty">目前沒有群發紀錄。</p>}
        </section>
      </div>
    </div>

    <div className="desktop-home-support">
      <section className="desktop-home-card" aria-labelledby="desktop-home-chat">
        <div className="desktop-home-card-head">
          <h2 id="desktop-home-chat"><MessageCircle size={19} aria-hidden="true" />最近聊天</h2>
          <button type="button" className="desktop-home-text" onClick={() => onNavigate('chat')}>開啟聊天列表<ArrowRight size={15} aria-hidden="true" /></button>
        </div>
        <ul className="desktop-home-history">
          {chats.slice(0, 3).map(thread => <li key={thread.id}>
            <div><strong>{thread.name}</strong><small>{thread.messages.at(-1)?.text}</small></div>
            {thread.unread && <span>未讀</span>}
          </li>)}
        </ul>
      </section>
      <section className="desktop-home-card" aria-labelledby="desktop-home-news">
        <div className="desktop-home-card-head">
          <h2 id="desktop-home-news"><CircleHelp size={19} aria-hidden="true" />最新資訊</h2>
          <button type="button" className="desktop-home-text" onClick={() => onNavigate('latest')}>顯示更多<ArrowRight size={15} aria-hidden="true" /></button>
        </div>
        {announcements.length > 0 && <ul className="desktop-home-history">
          {announcements.slice(0, 3).map(notice => <li key={notice.id}>
            <div><strong>{notice.title}</strong><small>{broadcastTimeLabel(notice.updatedAt)}</small></div>
          </li>)}
        </ul>}
        <div className="desktop-home-resources">
          <a className="desktop-home-manual" href="https://tw.linebiz.com/manual/line-official-account/"
            target="_blank" rel="noreferrer">LINE 官方操作教學手冊<ArrowRight size={15} aria-hidden="true" /></a>
          <button type="button" className="desktop-home-text" onClick={() => onNavigate('help')}>開啟說明中心<ArrowRight size={15} aria-hidden="true" /></button>
        </div>
      </section>
    </div>

    <dialog ref={chooser} className="desktop-home-chooser" aria-labelledby="desktop-home-chooser-title" onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    }}>
      <div className="desktop-home-chooser-head">
        <h2 id="desktop-home-chooser-title">建立內容</h2>
        <button aria-label="關閉建立內容" type="button" onClick={() => chooser.current?.close()}><X size={22} aria-hidden="true" /></button>
      </div>
      <div className="desktop-home-choices">
        {contentChoices.map(({ label, icon: Icon, module, detail }) => <button key={module} type="button"
          aria-label={label} onClick={() => {
            chooser.current?.close();
            onNavigate(module, 'create');
          }}>
          <Icon size={23} aria-hidden="true" />
          <span><strong>{label}</strong><small>{detail}</small></span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>)}
      </div>
    </dialog>
  </section>;
}
