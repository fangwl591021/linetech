import { useState } from 'react';
import { ChevronRight, CircleHelp, Image as ImageIcon, X } from 'lucide-react';

import type { ReplyRule } from './trainingState';
import { AutoReplyMessages, AutoReplyMessagesPreview } from './AutoReplyMessages';
import { AutoReplySchedule } from './AutoReplySchedule';
import { useWelcomeEditor } from './useWelcomeEditor';
import { replyScheduleLabel, savedReplySchedule, useAutoReplyEditor } from './useAutoReplyEditor';

import { AssetEditors } from './AssetEditors';
import { CouponManager } from '../components/CouponManager';
import { BusinessProfilePage, ChatPage, FeatureHeader as Header, HelpPage, LatestInfoPage } from './FeatureAdminPages';
import { AnalyticsPage, BillingPage, ExtensionsPage, LineTouchPage, NotificationsPage, SettingsPage } from './FeatureUtilityPages';
import { FriendGrowthPage, type FriendTool } from './FriendGrowthPage';
import { useAssets } from './trainingAssets';
export type FeatureKey =
  | 'welcome'
  | 'autoreply'
  | 'richmessage'
  | 'multipage'
  | 'coupon'
  | 'stampcard'
  | 'addfriend'
  | 'businessProfile'
  | 'lineTouch'
  | 'billing'
  | 'latest'
  | 'settings'
  | 'help'
  | 'extensions'
  | 'chat'
  | 'analytics'
  | 'notifications';

interface Props {
  feature: FeatureKey;
  initialCreate?: boolean;
  onBack: () => void;
  onOpenRichMenu?: () => void;
  onOpenBroadcast?: (couponId: string) => void;
  onOpenFeature?: (feature: FeatureKey) => void;
  onOpenDesktopMultiPage?: () => void;
}

export function MobileFeaturePage(props: Props) {
  const { feature, initialCreate, onBack, onOpenRichMenu, onOpenBroadcast, onOpenFeature, onOpenDesktopMultiPage } = props;
  switch (feature) {
    case 'welcome': return <WelcomePage onBack={onBack}/>;
    case 'autoreply': return <AutoReplyPage onBack={onBack}/>;
    case 'richmessage': return <AssetEditors kind="richmessage" onBack={onBack} initialCreate={initialCreate}/>;
    case 'multipage': return <MultiPagePage onBack={onBack} onOpenDesktopMultiPage={onOpenDesktopMultiPage}/>;
    case 'coupon': return <CouponManager mode="mobile" onBack={onBack}
      onOpenRichMenu={onOpenRichMenu} onOpenBroadcast={onOpenBroadcast}/>;
    case 'stampcard': return <AssetEditors kind="stampcard" onBack={onBack}/>;
    case 'addfriend': return <AddFriendPage onBack={onBack}/>;
    case 'businessProfile': return <BusinessProfilePage onBack={onBack}/>;
    case 'lineTouch': return <LineTouchPage onBack={onBack}/>;
    case 'billing': return <BillingPage onBack={onBack} onOpenAnalytics={onOpenFeature && (() => onOpenFeature('analytics'))}/>;
    case 'latest': return <LatestInfoPage onBack={onBack}/>;
    case 'settings': return <SettingsPage onBack={onBack}/>;
    case 'help': return <HelpPage onBack={onBack}/>;
    case 'extensions': return <ExtensionsPage onBack={onBack} onOpenFeature={onOpenFeature}/>;
    case 'chat': return <ChatPage onBack={onBack}/>;
    case 'analytics': return <AnalyticsPage onBack={onBack}/>;
    case 'notifications': return <NotificationsPage onBack={onBack}/>;
  }
}

function WelcomePage({ onBack }: { onBack: () => void }) {
  const { messages, setMessages, welcomeEnabled, changeEnabled, valid, feedback, save } = useWelcomeEditor();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <div className="oa-mobile-screen official-feature-screen welcome-feature-screen">
      <Header title="加入好友的歡迎訊息" onBack={onBack}
        right={<button className="feature-text-link" onClick={()=>setPreviewOpen(true)}>預覽</button>}/>
      <AutoReplyMessages purpose="welcome" messages={messages} onChange={setMessages} />
      <div className="welcome-settings">
        <button type="button" className="official-sub-link" aria-expanded={settingsOpen}
          onClick={()=>setSettingsOpen(open => !open)}>回應設定</button>
        {settingsOpen && <label className="auto-schedule-toggle">
          加入好友的歡迎訊息
          <input type="checkbox" role="switch" checked={welcomeEnabled}
            onChange={event=>changeEnabled(event.currentTarget.checked)} />
        </label>}
        {feedback && <p className="welcome-feedback" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      </div>
      <div className="official-bottom-save"><button type="button" disabled={!valid} onClick={save}>儲存</button></div>
      {previewOpen && <AutoReplyMessagesPreview messages={messages} onClose={()=>setPreviewOpen(false)} />}
    </div>
  );
}

function AutoReplyPage({ onBack }: { onBack: () => void }) {
  const {
    config, editId, title, setTitle, keywords, setKeywords, keyword, setKeyword, messages, setMessages,
    mode, changeMode, schedule, setSchedule, start, settingsError, valid, addKeyword, save, toggleRule, removeRule,
  } = useAutoReplyEditor();
  const [page,setPage]=useState<'list'|'content'|'settings'|'schedule'>('list');
  const [statusOpen,setStatusOpen]=useState(false);
  const [preview,setPreview]=useState(false);
  const [toast,setToast]=useState('');

  function edit(rule?: ReplyRule) {
    start(rule);
    setToast('');
    setPage('settings');
  }

  function finish(error: string) {
    setToast(error);
    if (!error) setPage('list');
  }

  return <div className={"oa-mobile-screen auto-reply-screen auto-tw-screen auto-page-"+page}>
    <div className="auto-tw-status" aria-hidden="true"><span>07:14</span><span>▂▄▆▇ 5G ▰</span></div>
    {page==='list'?<>
      <Header title="自動回應訊息" onBack={onBack} right={<button aria-label="目前狀態" className="feature-text-link" onClick={()=>setStatusOpen(true)}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 4h18M2 11h18M2 18h9M14 17l4 4 5-6"/></svg></button>}/>
      <div className="auto-reply-body">
        <p className="auto-tw-description">可設定當用戶傳訊給本帳號時，系統將自動回傳的訊息內容。</p>
        {!config.rules.length&&<div className="auto-empty">尚無自動回應訊息</div>}
        {config.rules.map(r=><div className="auto-rule-row" key={r.id}>
          <button className="auto-tw-rule-button" onClick={()=>edit(r)}><span className="auto-rule-thumb"><ImageIcon size={27} fill="#caccd0" stroke="#e9eaed"/></span><span className="auto-tw-rule-info"><strong>{r.title||r.keyword||'自動回應'}</strong><span>{r.mode==='關鍵字'?'關鍵字回應':'一律回應'}</span>{(r.start || r.end) && <span>{replyScheduleLabel(savedReplySchedule(r))}</span>}<span className={r.enabled?'auto-on':'auto-off'}>{r.enabled?'使用中':'停用中'}</span></span></button>
        </div>)}
      </div>
      <div className="auto-reply-footer"><button onClick={()=>edit()}>建立</button></div>
    </>:page==='content'?<>
      <Header title="訊息設定" onBack={()=>setPage('settings')} right={<button className="feature-text-link" onClick={()=>setPreview(true)}>預覽</button>}/>
      <AutoReplyMessages messages={messages} onChange={setMessages} />
      <div className="auto-reply-footer auto-stack">
        {toast && <p role="alert" className="menu-practice-error">{toast}</p>}
        <button type="button" disabled={!valid} onClick={()=>finish(save(true))}>啟用</button>
        <button type="button" className="auto-secondary" disabled={!valid} onClick={()=>finish(save(false))}>儲存</button>
      </div>
    </>:page==='settings'?<>
      <Header title={editId?'編輯':'建立'} onBack={()=>setPage('list')} right={<button className="feature-text-link" onClick={()=>setPreview(true)}>預覽</button>}/>
      <div className="auto-reply-body auto-settings">
        <section className="auto-source-section auto-tw-title">
          <strong>標題</strong>
          <div className="auto-title-field">
            <input aria-label="標題" maxLength={20} value={title} onChange={event=>setTitle(event.currentTarget.value)} placeholder="輸入標題" />
            {title && <button type="button" aria-label="清除標題" onClick={()=>setTitle('')}><X size={14}/></button>}
          </div>
          <div className="auto-tw-title-foot"><small>標題為方便後台管理用，不會向用戶顯示。</small><small>{title.length}/20</small></div>
        </section>
        <section className="auto-source-section auto-tw-types"><strong>回應類型</strong><a className="auto-tw-help" href="https://tw.linebiz.com/manual/line-official-account/oa-manager-autoreply/" target="_blank" rel="noreferrer"><CircleHelp size={15}/> Help</a><label className="auto-radio"><input type="radio" name="reply-mode" checked={mode==='預設回應'} onChange={()=>changeMode('預設回應')}/>一律回應</label><label className="auto-radio"><input type="radio" name="reply-mode" checked={mode==='關鍵字'} onChange={()=>changeMode('關鍵字')}/>關鍵字回應</label>
        {mode==='關鍵字'&&<><form className="auto-keyword-entry" onSubmit={e=>{e.preventDefault();setToast(addKeyword());}}><input aria-label="輸入關鍵字" maxLength={30} value={keyword} onChange={e=>setKeyword(e.target.value)} placeholder="輸入關鍵字"/><button aria-disabled={!keyword.trim()}>新增</button></form><small className="auto-keyword-count">{keyword.length}/30</small><div className="auto-chips">{keywords.map(k=><span key={k}>{k}<button aria-label={'刪除關鍵字 '+k} onClick={()=>setKeywords(v=>v.filter(x=>x!==k))}><X size={14}/></button></span>)}</div></>}
        </section>
        <section className="auto-source-section auto-tw-options"><strong>選項設定</strong><button className="auto-link-row" aria-label="指定日期或時間" onClick={()=>{setPage('schedule');setToast('');}}>指定日期或時間 <span>{replyScheduleLabel(schedule)} <ChevronRight size={16}/></span></button></section>
        {toast&&<p role="alert" className="menu-practice-error">{toast}</p>}
        <div className="auto-inline-action"><button onClick={()=>{if(settingsError){setToast(settingsError);return;}setPage('content');setToast('');}}>下一步</button></div>
        {editId&&<>
          <div className="auto-inline-action"><button className="auto-secondary" onClick={()=>finish(toggleRule(editId))}>{config.rules.find(r=>r.id===editId)?.enabled?'停止使用':'啟用已儲存訊息'}</button></div>
          <button className="auto-delete-link" onClick={()=>finish(removeRule(editId))}>刪除</button>
        </>}
      </div>
    </>:<>
      <Header title="指定日期或時間" onBack={()=>setPage('settings')}/>
      <AutoReplySchedule value={schedule} onSave={next=>{setSchedule(next);setPage('settings');}} />
    </>}
    {statusOpen&&<div className="broadcast-type-backdrop"><div className="broadcast-type-sheet"><div className="broadcast-type-sheet-head"><strong>目前狀態</strong><button aria-label="關閉" onClick={()=>setStatusOpen(false)}><X size={23}/></button></div><div className="auto-status-copy"><p>{config.autoEnabled?'自動回應功能已開啟。':'自動回應功能已關閉。'}</p><p>已啟用訊息：{config.rules.filter(r=>r.enabled).length} 則</p><p>回應設定請由主頁進入「設定」。</p></div></div></div>}
    {preview && <AutoReplyMessagesPreview messages={messages} onClose={()=>setPreview(false)} />}
  </div>;
}

function MultiPagePage({ onBack, onOpenDesktopMultiPage }: { onBack: () => void; onOpenDesktopMultiPage?: () => void }) {
  const { multiPageMessages } = useAssets();
  const [selected, setSelected] = useState<string>();
  const [card, setCard] = useState(0);
  const asset = multiPageMessages.find(item => item.id === selected);
  const current = asset?.pages[card];
  return <div className="oa-mobile-screen official-feature-screen">
    <Header title={asset ? asset.name : '多頁訊息'} onBack={asset ? () => setSelected(undefined) : onBack}/>
    <div className="official-feature-body">
      {!asset && <>
        <div className="official-info-card"><ImageIcon size={42}/><strong>多頁訊息目前請使用電腦版設定</strong>
          <p>電腦版已儲存的多頁訊息，可在這裡預覽並於訊息功能選用。</p>
          {onOpenDesktopMultiPage
            ? <button type="button" className="official-add-outline" onClick={onOpenDesktopMultiPage}>開啟電腦版多頁訊息</button>
            : <a href="https://tw.linebiz.com/manual/line-official-account/20200515elearning05/" target="_blank" rel="noreferrer">查看 LINE 官方多頁訊息操作手冊</a>}
        </div>
        {!multiPageMessages.length && <div className="official-empty-center">尚無可選用的多頁訊息</div>}
        {multiPageMessages.map(item => <button key={item.id} type="button" className="official-list-button" onClick={() => { setSelected(item.id); setCard(0); }}>
          <ImageIcon /><span>{item.name}</span><ChevronRight />
        </button>)}
      </>}
      {asset && current && <>
        <article className="practice-mobile-page-card" aria-label={'第 ' + (card + 1) + ' 張卡片'}>
          {current.image && <img src={current.image} alt="" />}
          <strong>{current.title}</strong>
          {current.description && <p>{current.description}</p>}
          {current.actionLabel && <p>{current.actionLabel} · {current.actionType}</p>}
        </article>
        <div className="practice-mobile-page-nav">
          <button type="button" className="btn" onClick={() => setCard(index => index - 1)} disabled={card === 0}>上一頁</button>
          <span>{card + 1} / {asset.pages.length}</span>
          <button type="button" className="btn" onClick={() => setCard(index => index + 1)} disabled={card === asset.pages.length - 1}>下一頁</button>
        </div>
      </>}
    </div>
  </div>;
}

function AddFriendPage({ onBack }: { onBack: () => void }) {
  const [tool, setTool] = useState<FriendTool | null>(null);
  return <FriendGrowthPage tool={tool} onSelect={setTool} onBack={onBack} />;
}
