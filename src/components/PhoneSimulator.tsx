import { Menu, Search, SquareUserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { RichMenuDraft, RichMenuTemplate } from '../domain/types';
import { ReplyMessageContent } from '../mobile/AutoReplyMessages';
import type { TypedReplyMessage } from '../mobile/replyMessageTypes';
import { resolveRule, ruleMessages, type TrainingConfig } from '../mobile/trainingState';
import { useAssets, type Coupon } from '../mobile/trainingAssets';
import { CouponPreview, type CouponPracticeSession } from './CouponPreview';
import { RewardPracticePanel, rewardPracticeKey } from './RewardPracticePanel';
import './phone-simulator-practice.css';

export type PhonePracticeMessage =
  | { role: 'friend'; text: string }
  | { role: 'oa'; message: TypedReplyMessage };

export function practiceTextExchange(value: string, training: TrainingConfig, now = new Date()): PhonePracticeMessage[] {
  if (!value.trim()) return [];
  const rule = resolveRule(value, training, now);
  const replies: TypedReplyMessage[] = rule?.replyMessages ?? (rule ?
    ruleMessages(rule).filter(text => text.trim()).map((text, index) => ({
      id: rule.id + '-' + index, type: '文字', value: text,
    })) : []);
  return [{ role: 'friend', text: value }, ...replies.map(message => ({ role: 'oa' as const, message }))];
}

interface Props {
  draft: RichMenuDraft;
  template: RichMenuTemplate | null;
  teachingMode: boolean;
  onAreaClick: (areaId: string) => void;
  messages: Array<string | PhonePracticeMessage>;
  onSendMessage?: (value: string) => void;
  onOpenCoupon?: (couponId: string) => void;
  rewardOpen?: boolean;
  onCloseReward?: () => void;
  webView: string | null;
  notice: string | null;
  onCloseWebView: () => void;
  onToggleMenu: () => void;
  menuOpen: boolean;
  onToggleTeaching: () => void;
  coupon?: Coupon;
  couponSession?: CouponPracticeSession;
  onCouponSessionChange: (session:CouponPracticeSession) => void;
  onCloseCoupon: () => void;
}

export function PhoneSimulator({ draft, template, teachingMode, onAreaClick, messages, onSendMessage, onOpenCoupon, rewardOpen, onCloseReward,
  webView, notice, onCloseWebView, onToggleMenu, menuOpen, onToggleTeaching, coupon, couponSession,
  onCouponSessionChange, onCloseCoupon }: Props) {
  const assets = useAssets();
  const reward = assets.reward?.published ? assets.reward : undefined;
  const timeline = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState('');
  useEffect(() => {
    if (timeline.current) timeline.current.scrollTop = timeline.current.scrollHeight;
  }, [messages]);
  return (
    <aside className="simulator-panel">
      <div className="simulator-title">
        <div><strong>LINE 手機即時模擬</strong><span>設定後立即呈現</span></div>
        <button className={`teaching-indicator ${teachingMode ? 'on' : ''}`} onClick={onToggleTeaching}>{teachingMode ? '教學模式 ON' : '教學模式 OFF'}</button>
      </div>
      <div className="phone-shell">
        <div className="phone-notch" />
        <div className="phone-screen">
          <div className="phone-status"><span>9:41</span><span>▰ ◔ ▰</span></div>
          <div className="chat-head">
            <span className="back">‹</span>
            <span className="verified">●</span>
            <strong>康立全球智能系統</strong>
            <span className="head-icons"><Search size={15}/><SquareUserRound size={15}/><Menu size={16}/></span>
          </div>
          <div className="chat-timeline" ref={timeline} aria-live="polite">
            <div className="welcome-bubble">您好，這裡是 LINE OA 教學模擬器。<br/>請從下方圖文選單操作。</div>
            {messages.map((entry, index) => typeof entry === 'string' || entry.role === 'friend'
              ? <div key={index} className="message-row"><div className="user-bubble">
                {typeof entry === 'string' ? entry : entry.text}
              </div></div>
              : <div key={index} className="phone-practice-auto-reply">
                <ReplyMessageContent message={entry.message} assets={assets} onOpenCoupon={onOpenCoupon} />
              </div>)}
            {notice && <div className="sim-notice">{notice}</div>}
          </div>
          {webView && <div className="webview-mock"><div className="webview-head"><button onClick={onCloseWebView}>×</button><strong>LINE WebView</strong></div><div className="webview-body"><div className="globe">🌐</div><strong>模擬開啟網址</strong><code>{webView}</code><p>教學模式不會真的離開目前畫面。</p></div></div>}
          {coupon && <section className="desktop-coupon-preview" aria-label="顧客優惠券練習">
            <button type="button" className="btn secondary small" onClick={onCloseCoupon} autoFocus>關閉優惠券預覽</button>
            <CouponPreview key={coupon.id} coupon={coupon} session={couponSession} onSessionChange={onCouponSessionChange} />
          </section>}
          {rewardOpen && reward && <section className="desktop-coupon-preview" aria-label="顧客集點卡練習">
            <button type="button" className="btn secondary small" onClick={onCloseReward} autoFocus>關閉集點卡預覽</button>
            <RewardPracticePanel key={rewardPracticeKey(reward)} card={reward}
              coupon={assets.coupons.find(item => item.id === reward.couponId && item.status === 'saved')} />
          </section>}
          {menuOpen && template && <div className="rich-menu-preview" style={{ aspectRatio: template.aspectRatio }}>
            {draft.imageDataUrl ? <img src={draft.imageDataUrl} alt="Rich Menu"/> : <div className="rich-menu-placeholder">請在左側選擇圖片</div>}
            {template.areas.map(a => (
              <button
                key={a.id}
                className={`hotspot ${teachingMode || draft.showFrame ? 'visible' : ''}`}
                style={{ left: `${a.x*100}%`, top: `${a.y*100}%`, width: `${a.width*100}%`, height: `${a.height*100}%` }}
                aria-label={draft.actions[a.id]?.label || '熱區 ' + a.id}
                onClick={() => onAreaClick(a.id)}
              >
                {(teachingMode || draft.showFrame) && <span>{a.id}</span>}
              </button>
            ))}
          </div>}
          <button className="chatbar" onClick={onToggleMenu}><span>▦</span><strong>{draft.chatBarTextMode === 'custom' && draft.chatBarText ? draft.chatBarText : '選單'}</strong><span>{menuOpen ? '⌄' : '⌃'}</span></button>
          {onSendMessage && <form className="phone-practice-input" onSubmit={event => {
            event.preventDefault();
            if (!input.trim()) return;
            onSendMessage(input);
            setInput('');
          }}>
            <input aria-label="顧客訊息" value={input} onChange={event => setInput(event.currentTarget.value)} maxLength={500} />
            <button type="submit" disabled={!input.trim()}>傳送</button>
          </form>}
        </div>
      </div>
      <div className="simulator-help"><strong>測試方式</strong><span>左側完成 Action 後，直接點手機圖文選單熱區。</span></div>
    </aside>
  );
}
