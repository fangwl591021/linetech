import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { AutoReplyMessages, AutoReplyMessagesPreview } from '../mobile/AutoReplyMessages';
import { AutoReplySchedule, type AutoReplyScheduleValue } from '../mobile/AutoReplySchedule';
import { CustomerPractice, emptyMenu } from '../mobile/MobileMenuPractice';
import { normalizeKeyword, ruleKeywords, ruleMessages, updateTraining, type ReplyRule } from '../mobile/trainingState';
import { replyScheduleLabel, savedReplySchedule, useAutoReplyEditor } from '../mobile/useAutoReplyEditor';
import './desktop-auto-reply.css';

function ScheduleDialog({ value, onSave, onClose }: {
  value: AutoReplyScheduleValue | null;
  onSave: (next: AutoReplyScheduleValue | null) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const current = dialog.current;
    if (current && !current.open) current.showModal();
    return () => { if (current?.open) current.close(); };
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return <dialog ref={dialog} className="desktop-reply-schedule auto-tw-screen" aria-labelledby="desktop-reply-schedule-title"
    onCancel={event => { event.preventDefault(); close(); }}>
    <header className="desktop-reply-dialog-heading">
      <h2 id="desktop-reply-schedule-title">指定日期或時間</h2>
      <button type="button" aria-label="關閉排程" onClick={close}><X size={20} /></button>
    </header>
    <AutoReplySchedule value={value} onSave={next => { dialog.current?.close(); onSave(next); }} />
  </dialog>;
}

function matchingRule(rule: ReplyRule, query: string) {
  const typedText = rule.replyMessages?.filter(item => item.type === '文字').map(item => item.value);
  return [rule.title, ...ruleKeywords(rule), ...(typedText ?? ruleMessages(rule))]
    .some(value => value && normalizeKeyword(value).includes(query));
}

export default function DesktopAutoReply() {
  const {
    config, editId, title, setTitle, keywords, setKeywords, keyword, setKeyword, messages, setMessages,
    mode, changeMode, schedule, setSchedule, start, valid, addKeyword, save, toggleRule, removeRule,
  } = useAutoReplyEditor();
  const [editing, setEditing] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [search, setSearch] = useState('');
  const [alert, setAlert] = useState('');
  const [notice, setNotice] = useState('');
  const scheduleButton = useRef<HTMLButtonElement>(null);
  const query = normalizeKeyword(search.trim());
  const visibleRules = query ? config.rules.filter(rule => matchingRule(rule, query)) : config.rules;

  function openEditor(rule?: ReplyRule) {
    start(rule);
    setAlert('');
    setNotice('');
    setConfirmRemoval(false);
    setEditing(true);
  }

  function back() {
    setEditing(false);
    setConfirmRemoval(false);
    setAlert('');
  }

  function finish(error: string, success: string) {
    if (error) {
      setAlert(error);
      return;
    }
    back();
    setSearch('');
    setNotice(success);
  }

  function closeSchedule() {
    setScheduleOpen(false);
    scheduleButton.current?.focus();
  }

  return <section className="desktop-reply">
    <header className="desktop-reply-header">
      <div>
        {editing && <button type="button" className="desktop-reply-back" onClick={back}><ChevronLeft size={17} />返回列表</button>}
        <h1>{editing ? (editId ? '編輯自動回應訊息' : '建立自動回應訊息') : '自動回應訊息'}</h1>
      </div>
      <a className="desktop-reply-help" href="https://tw.linebiz.com/manual/line-official-account/oa-manager-autoreply/"
        target="_blank" rel="noreferrer">操作手冊</a>
    </header>
    <div className="desktop-reply-layout">
      <div className="desktop-reply-main">
        {alert && <p className="desktop-reply-feedback desktop-reply-alert" role="alert">{alert}</p>}
        {notice && <p className="desktop-reply-feedback" role="status">{notice}</p>}
        {editing ? <>
          <section className="desktop-reply-card">
            <h2>基本設定</h2>
            <label className="desktop-reply-title-field">標題
              <input aria-label="標題" value={title} maxLength={20} onChange={event => setTitle(event.currentTarget.value)} />
              <small>{title.length}/20 · 僅供後台管理</small>
            </label>
            <fieldset className="desktop-reply-types">
              <legend>回應類型</legend>
              <label><input type="radio" name="desktop-reply-mode" checked={mode === '預設回應'}
                onChange={() => changeMode('預設回應')} />一律回應</label>
              <label><input type="radio" name="desktop-reply-mode" checked={mode === '關鍵字'}
                onChange={() => changeMode('關鍵字')} />關鍵字回應</label>
            </fieldset>
            {mode === '關鍵字' && <div>
              <form className="auto-keyword-entry desktop-reply-keywords" onSubmit={event => { event.preventDefault(); setAlert(addKeyword()); }}>
                <input aria-label="輸入關鍵字" placeholder="輸入關鍵字" maxLength={30} value={keyword}
                  onChange={event => setKeyword(event.currentTarget.value)} />
                <button type="submit" className="btn" disabled={!keyword.trim()}>新增</button>
              </form>
              {keywords.length > 0 && <div className="desktop-reply-chips">{keywords.map(word => <span key={word}>{word}
                <button type="button" aria-label={`刪除關鍵字 ${word}`} onClick={() => setKeywords(current => current.filter(item => item !== word))}><X size={14} /></button>
              </span>)}</div>}
            </div>}
            <button ref={scheduleButton} type="button" className="desktop-reply-schedule-link" aria-label="指定日期或時間"
              onClick={() => setScheduleOpen(true)}>
              <span>指定日期或時間</span><span>{replyScheduleLabel(schedule)}{schedule?.timeZone && ` · ${schedule.timeZone}`}<ChevronRight size={16} /></span>
            </button>
          </section>
          <section className="desktop-reply-card">
            <div className="desktop-reply-card-heading">
              <h2>訊息設定</h2>
              <button type="button" className="btn" onClick={() => setPreviewOpen(true)}>預覽</button>
            </div>
            <AutoReplyMessages view="desktop" messages={messages} onChange={setMessages} />
          </section>
          <footer className="desktop-reply-actions">
            {editId && !confirmRemoval && <button type="button" className="desktop-reply-remove" onClick={() => setConfirmRemoval(true)}>刪除</button>}
            {editId && confirmRemoval && <div role="group" aria-label="刪除自動回應">
              <button type="button" className="btn" onClick={() => setConfirmRemoval(false)}>取消</button>
              <button type="button" className="desktop-reply-remove" onClick={() => finish(removeRule(editId), '已刪除自動回應。')}>確認刪除</button>
            </div>}
            <button type="button" className="btn" disabled={!valid}
              onClick={() => finish(save(false), '已儲存，這則回應目前停用。')}>儲存</button>
            <button type="button" className="btn primary" disabled={!valid}
              onClick={() => finish(save(true), '已啟用自動回應。')}>啟用</button>
          </footer>
        </> : <>
          <div className="desktop-reply-toolbar">
            <label className="desktop-reply-search"><Search aria-hidden="true" size={17} />
              <input type="search" aria-label="搜尋自動回應" placeholder="搜尋標題、關鍵字或文字內容" value={search} onChange={event => setSearch(event.currentTarget.value)} />
            </label>
            <button type="button" className="btn primary" onClick={() => openEditor()}>建立</button>
          </div>
          <label className="auto-schedule-toggle desktop-reply-switch">
            全域自動回應
            <input type="checkbox" role="switch" checked={config.autoEnabled} onChange={event => {
              const saved = updateTraining({ autoEnabled: event.currentTarget.checked });
              setAlert(saved ? '' : '儲存失敗');
              setNotice('');
            }} />
          </label>
          <div className="desktop-reply-table-wrap">
            <table className="desktop-reply-table">
              <thead><tr><th scope="col">標題／回應內容</th><th scope="col">類型／排程</th><th scope="col">使用狀態</th></tr></thead>
              <tbody>{visibleRules.map(rule => {
                const terms = ruleKeywords(rule);
                const timing = savedReplySchedule(rule);
                const preview = ruleMessages(rule).filter(Boolean).join(' · ');
                return <tr key={rule.id}>
                  <td>
                    <button className="desktop-reply-edit" type="button" onClick={() => openEditor(rule)}>
                      {rule.title || rule.keyword || '自動回應'}
                    </button>
                    {preview && <small title={preview}>{preview}</small>}
                  </td>
                  <td>
                    {rule.mode === '關鍵字' ? '關鍵字回應' : '一律回應'}
                    {terms.length > 0 && <small>{terms.join('、')}</small>}
                    {timing && <small>{replyScheduleLabel(timing)} {timing.timeZone}</small>}
                  </td>
                  <td><button type="button" className="desktop-reply-stage" aria-pressed={rule.enabled}
                    onClick={() => { setAlert(toggleRule(rule.id)); setNotice(''); }}>{rule.enabled ? '使用中' : '停用中'}</button></td>
                </tr>;
              })}</tbody>
            </table>
            {visibleRules.length === 0 && <p className="desktop-reply-empty">{query ? '找不到符合的回應' : '尚未建立自動回應'}</p>}
          </div>
        </>}
      </div>
      <aside className="desktop-reply-customer" aria-label="顧客測試">
        <CustomerPractice variant="desktop" template={null} image="" config={emptyMenu} context="reply" />
      </aside>
    </div>
    {scheduleOpen && <ScheduleDialog value={schedule} onClose={closeSchedule} onSave={next => { setSchedule(next); closeSchedule(); }} />}
    {previewOpen && <AutoReplyMessagesPreview view="desktop" messages={messages} onClose={() => setPreviewOpen(false)} />}
  </section>;
}
