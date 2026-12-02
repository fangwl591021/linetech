import { useState } from 'react';
import { AutoReplyMessages, AutoReplyMessagesPreview } from '../mobile/AutoReplyMessages';
import { CustomerPractice, emptyMenu } from '../mobile/MobileMenuPractice';
import { useWelcomeEditor } from '../mobile/useWelcomeEditor';
import './desktop-auto-reply.css';

export default function DesktopWelcome() {
  const { messages, setMessages, welcomeEnabled, changeEnabled, valid, feedback, save } = useWelcomeEditor();
  const [previewOpen, setPreviewOpen] = useState(false);

  return <section className="desktop-reply">
    <header className="desktop-reply-header">
      <h1>加入好友的歡迎訊息</h1>
      <a className="desktop-reply-help" href="https://tw.linebiz.com/manual/line-official-account/20200514welcomemessage/"
        target="_blank" rel="noreferrer">操作手冊</a>
    </header>
    <div className="desktop-reply-layout">
      <div className="desktop-reply-main">
        {feedback && <p className={`desktop-reply-feedback${feedback.error ? ' desktop-reply-alert' : ''}`}
          role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
        <section className="desktop-reply-card">
          <h2>回應設定</h2>
          <label className="auto-schedule-toggle desktop-reply-switch">
            加入好友的歡迎訊息
            <input type="checkbox" role="switch" checked={welcomeEnabled}
              onChange={event => changeEnabled(event.currentTarget.checked)} />
          </label>
        </section>
        <section className="desktop-reply-card">
          <div className="desktop-reply-card-heading">
            <h2>訊息設定</h2>
            <button type="button" className="btn" onClick={() => setPreviewOpen(true)}>預覽</button>
          </div>
          <AutoReplyMessages view="desktop" purpose="welcome" messages={messages} onChange={setMessages} />
        </section>
        <footer className="desktop-reply-actions">
          <button type="button" className="btn primary" disabled={!valid} onClick={save}>儲存</button>
        </footer>
      </div>
      <aside className="desktop-reply-customer" aria-label="顧客測試">
        <CustomerPractice variant="desktop" template={null} image="" config={emptyMenu} context="welcome" />
      </aside>
    </div>
    {previewOpen && <AutoReplyMessagesPreview view="desktop" messages={messages} onClose={() => setPreviewOpen(false)} />}
  </section>;
}
