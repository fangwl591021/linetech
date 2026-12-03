import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ClipboardList, Film, GalleryHorizontalEnd, Image as ImageIcon,
  MessageCircle, Mic, PlaySquare, Plus, Smile, Ticket, X } from 'lucide-react';
import {
  audienceChoices, audienceFields, broadcastAudienceError, broadcastMessageLimit, broadcastMonthlyQuota,
  broadcastMonthlyUsed, broadcastRecordKey, broadcastRecipients, broadcastStatuses, broadcastTimeLabel,
  defaultBroadcastSettings, deliverBroadcast, estimateBroadcastAudience, legacyBroadcastRecordKey, readBroadcastRecords,
  scheduledBroadcastTime, settleScheduledBroadcasts, writeBroadcastRecords,
  type BroadcastRecord, type BroadcastSettings, type BroadcastStatus,
} from './broadcastState';
import { broadcastMedia, isBroadcastMedia, readBroadcastMedia } from './messageMedia';
import { ReplyMessageContent } from './AutoReplyMessages';
import { CouponPreview, type CouponPracticeSession } from '../components/CouponPreview';
import { describeReplyMessage, newReplyMessage, welcomeMessageTypes, type ReplyMessageType, type TypedReplyMessage } from './replyMessageTypes';
import { getCouponStatus, useAssets, type AssetData } from './trainingAssets';
import './broadcast-practice.css';

type BroadcastPage = 'list' | 'create' | 'settings' | 'detail';
type PreviewMode = 'preview' | 'test';
type Choice = { id: string; name: string };

interface Props {
  onBack: () => void;
  initialCouponId?: string;
  initialCreate?: boolean;
  embedded?: boolean;
}

const formatIcons = {
  文字: MessageCircle, 照片: ImageIcon, 圖文訊息: MessageCircle, 多頁訊息: GalleryHorizontalEnd,
  影片: PlaySquare, 優惠券: Ticket, 進階影片訊息: Film, 貼圖: Smile, 語音訊息: Mic, 問卷調查: ClipboardList,
};
const stickers = ['😊', '👍', '❤️', '🎉', '🙏', '☕'];
const emptyMessages: Record<BroadcastStatus, string> = {
  已預約傳送: '尚未預約訊息', 草稿: '尚無草稿訊息', 已傳送: '尚無已傳送訊息', 無法傳送: '沒有無法傳送的訊息',
};

function choicesFor(type: ReplyMessageType, assets: AssetData, date?: Date): Choice[] | null {
  switch (type) {
    case '優惠券': return assets.coupons.filter(coupon => {
      const status = getCouponStatus(coupon, date);
      return status === '有效' || status === '即將生效';
    });
    case '圖文訊息': return assets.richMessages;
    case '多頁訊息': return [...assets.multiPageMessages, { id: 'store-guide', name: '門市服務指南（教學範例）' }];
    case '進階影片訊息': return assets.advancedVideos;
    case '問卷調查': return [...assets.surveys, { id: 'welcome-preferences', name: '好友偏好調查（教學範例）' }];
    default: return null;
  }
}

function validBroadcastMessages(messages: TypedReplyMessage[], assets: AssetData, date?: Date) {
  return messages.length > 0 && messages.length <= broadcastMessageLimit && messages.every(message => {
    const choices = choicesFor(message.type, assets, date);
    return choices ? choices.some(option => option.id === message.value) : Boolean(message.value.trim());
  });
}

function broadcastTitle(record: BroadcastRecord) {
  const first = record.messages[0];
  return first ? describeReplyMessage(first) || first.type : '草稿';
}

function BroadcastDialog({ kind, title, onClose, children }: {
  kind: 'type' | 'preview'; title: string; onClose: () => void; children: ReactNode;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const opener = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return <div className={'broadcast-' + kind + '-backdrop'} onClick={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <div className={'broadcast-' + kind + '-sheet'} role="dialog" aria-modal="true" aria-label={title}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
        if (event.key !== 'Tab') return;
        const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
          'button:not([disabled]), select:not([disabled]), input:not([disabled]), video[controls], audio[controls]'
        );
        const first = focusable[0], last = focusable[focusable.length - 1];
        const boundary = event.shiftKey ? first : last;
        if (event.target === boundary) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}>
      <div className="broadcast-type-sheet-head">
        <strong>{title}</strong>
        <button type="button" aria-label={'關閉' + title} onClick={onClose} ref={closeButton}><X size={26} /></button>
      </div>
      {children}
    </div>
  </div>;
}

function MessagePreview({ messages, assets, preview }: {
  messages: TypedReplyMessage[]; assets: AssetData; preview: boolean;
}) {
  const [couponId, setCouponId] = useState<string | null>(null);
  const [couponSessions, setCouponSessions] = useState<Record<string, CouponPracticeSession>>({});
  const coupon = assets.coupons.find(item => item.id === couponId && item.status === 'saved');
  if (!preview && coupon) return <div className="broadcast-test-coupon">
    <button type="button" className="feature-text-link" onClick={() => setCouponId(null)}>返回測試訊息</button>
    <CouponPreview key={coupon.id} coupon={coupon} session={couponSessions[coupon.id]}
      onSessionChange={session => setCouponSessions(current => ({ ...current, [coupon.id]: session }))} />
  </div>;
  return <div className="broadcast-preview-body">
    {!messages.length && <span>尚未新增訊息</span>}
    {messages.map(message => <div className="broadcast-preview-chip" key={message.id}>
      <ReplyMessageContent message={message} assets={assets} preview={preview}
        onOpenCoupon={preview ? undefined : setCouponId} />
    </div>)}
  </div>;
}

export function MobileBroadcastSimulator({ onBack, initialCouponId, initialCreate = false, embedded = false }: Props) {
  const assets = useAssets();
  const [page, setPage] = useState<BroadcastPage>(initialCouponId || initialCreate ? 'create' : 'list');
  const [returnToCoupon, setReturnToCoupon] = useState(Boolean(initialCouponId));
  const [status, setStatus] = useState<BroadcastStatus>('已預約傳送');
  const [records, setRecords] = useState(readBroadcastRecords);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [settings, setSettings] = useState(defaultBroadcastSettings);
  const [messages, setMessages] = useState<TypedReplyMessage[]>(() =>
    initialCouponId ? [newReplyMessage('優惠券', initialCouponId)] : []);
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode | null>(null);
  const [testRecipient, setTestRecipient] = useState('自己');
  const [testSent, setTestSent] = useState(false);
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [uploading, setUploading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);

  const activeDetail = records.find(record => record.id === detailId);
  const hasReferralCoupon = messages.some(message => message.type === '優惠券' &&
    assets.coupons.some(coupon => coupon.id === message.value && coupon.type === '好友介紹'));
  const canPostToFeed = messages.length === 1 && !hasReferralCoupon;
  const valid = !uploading && validBroadcastMessages(messages, assets);
  const scheduleError = settings.scheduled && !(scheduledBroadcastTime(settings.scheduleTime) > Date.now())
    ? '請選擇晚於目前時間的預約日期。' : '';
  const audienceError = broadcastAudienceError(settings);
  const estimated = estimateBroadcastAudience(settings);
  const monthlyUsed = broadcastMonthlyUsed(records, new Date());
  const filteredRecords = records.filter(record => {
    const date = record.status === '已預約傳送' ? record.scheduleTime :
      broadcastTimeLabel(record.deliveredAt || record.updatedAt).replaceAll('/', '-');
    return record.status === status && (!dateFilter || date.startsWith(dateFilter)) &&
      broadcastTitle(record).toLocaleLowerCase('zh-TW').includes(query.trim().toLocaleLowerCase('zh-TW'));
  });

  useEffect(() => {
    const nextTime = Math.min(...records.filter(record => record.status === '已預約傳送')
      .map(record => scheduledBroadcastTime(record.scheduleTime)).filter(Number.isFinite));
    function refresh() {
      const current = readBroadcastRecords();
      const settled = settleScheduledBroadcasts(current, Date.now(),
        (queued, date) => validBroadcastMessages(queued, assets, date));
      if (settled !== current) writeBroadcastRecords(settled);
      setRecords(settled);
    }
    function handleStorage(event: StorageEvent) {
      if ([broadcastRecordKey, legacyBroadcastRecordKey, null].includes(event.key)) refresh();
    }
    const scheduler = Number.isFinite(nextTime)
      ? window.setTimeout(refresh, Math.max(0, Math.min(2 ** 31 - 1, nextTime - Date.now()))) : undefined;
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(scheduler);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', refresh);
    };
  }, [assets, records]);

  function patchSettings(patch: Partial<BroadcastSettings>) {
    setSettings(current => ({ ...current, ...patch }));
  }

  function persist(update: (current: BroadcastRecord[]) => BroadcastRecord[]) {
    const next = update(readBroadcastRecords());
    if (!writeBroadcastRecords(next)) {
      setFeedback({ text: '本機儲存失敗，請縮小檔案或清理空間。', error: true });
      return false;
    }
    setRecords(next);
    return true;
  }

  function prepareRecord(nextStatus: BroadcastStatus) {
    const now = new Date();
    const record: BroadcastRecord = {
      ...settings, id: recordId ?? crypto.randomUUID(), status: nextStatus,
      messages, postToFeed: settings.postToFeed && canPostToFeed,
      updatedAt: now.toISOString(),
    };
    let result = record;
    const success = persist(current => {
      if (record.status === '已傳送') result = deliverBroadcast(record, current, now, valid);
      return [result, ...current.filter(item => item.id !== record.id)];
    });
    if (!success) return null;
    setRecordId(record.id);
    return result;
  }

  function saveRecord(nextStatus: BroadcastStatus) {
    if (!messages.length || (nextStatus !== '草稿' && (!valid || scheduleError || audienceError))) return;
    const record = prepareRecord(nextStatus);
    if (!record) return;
    setReturnToCoupon(false);
    setStatus(record.status);
    setQuery('');
    setDateFilter('');
    setPage('list');
    setFeedback({ text: record.failure || (record.status === '草稿' ? '草稿已儲存於本機。'
      : record.status === '已預約傳送' ? '已建立模擬預約。' : '模擬傳送完成。'), error: Boolean(record.failure) });
  }

  function startCreate() {
    setRecordId(null);
    setMessages([]);
    setSettings(defaultBroadcastSettings);
    setFeedback(null);
    setPage('create');
    setPickerIndex(0);
  }

  function edit(record: BroadcastRecord, copy = false) {
    setRecordId(copy ? null : record.id);
    setMessages(record.messages);
    setSettings({
      scheduled: !copy && record.scheduled,
      scheduleTime: copy ? '' : record.scheduleTime,
      audience: record.audience,
      audienceSize: record.audienceSize,
      filters: record.filters,
      filterName: record.filterName,
      postToFeed: record.postToFeed,
      limitEnabled: record.limitEnabled,
      limitCount: record.limitCount,
    });
    setPickerIndex(null);
    setFeedback(null);
    setPage('create');
  }

  function openRecord(record: BroadcastRecord) {
    if (record.status === '草稿') {
      edit(record);
    } else {
      setDetailId(record.id);
      setConfirmDelete(false);
      setFeedback(null);
      setPage('detail');
    }
  }

  function cancelSchedule(record: BroadcastRecord) {
    if (!persist(current => current.map(item => item.id === record.id && item.status === '已預約傳送'
      ? { ...item, status: '草稿', scheduled: false, scheduleTime: '', updatedAt: new Date().toISOString() } : item))) return;
    setStatus('草稿');
    setQuery('');
    setDateFilter('');
    setPage('list');
    setFeedback({ text: '已取消模擬預約，訊息已移至草稿。' });
  }

  function deleteRecord(record: BroadcastRecord) {
    if (!persist(current => current.filter(item => item.id !== record.id))) return;
    setConfirmDelete(false);
    setPage('list');
    setFeedback({ text: '已刪除本機紀錄。' });
  }

  function chooseFormat(type: ReplyMessageType) {
    if (pickerIndex === null) return;
    setMessages(current => {
      if (current[pickerIndex]?.type === type) return current;
      const next = [...current];
      next[pickerIndex] = newReplyMessage(type);
      return next;
    });
    setPickerIndex(null);
  }

  function updateMessage(id: string, patch: Partial<TypedReplyMessage>) {
    setMessages(current => current.map(message => message.id === id ? { ...message, ...patch } : message));
  }

  async function upload(message: TypedReplyMessage, file?: File) {
    if (!file || uploading || !isBroadcastMedia(message.type)) return;
    setUploading(message.id);
    setFeedback(null);
    try {
      const value = await readBroadcastMedia(file, message.type);
      updateMessage(message.id, { value, name: file.name });
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : '檔案上傳失敗。', error: true });
    } finally {
      setUploading(null);
    }
  }

  function back() {
    setFeedback(null);
    if (page === 'list') onBack();
    else if (page === 'settings') setPage('create');
    else if (returnToCoupon) onBack();
    else setPage('list');
  }

  function testDelivery() {
    if (!valid || !prepareRecord('草稿')) return;
    setReturnToCoupon(false);
    setTestRecipient('自己');
    setTestSent(false);
    setPreviewMode('test');
  }

  function renderItemEditor(message: TypedReplyMessage) {
    if (message.type === '文字') return <>
      <textarea aria-label="訊息文字" maxLength={500} placeholder="輸入文字" value={message.value}
        onChange={event => updateMessage(message.id, { value: event.currentTarget.value })} />
      <div className="broadcast-text-editor-foot">
        <button type="button" onClick={() => updateMessage(message.id, { value: (message.value + '😊').slice(0, 500) })}>
          <Smile size={15} /> 表情貼
        </button>
        <span>{message.value.length}/500</span>
      </div>
    </>;
    if (message.type === '貼圖') return <div className="training-stickers">
      {stickers.map(sticker => <button type="button" key={sticker} aria-pressed={message.value === sticker}
        onClick={() => updateMessage(message.id, { value: sticker })}>{sticker}</button>)}
    </div>;
    if (isBroadcastMedia(message.type)) return <>
      <label>選擇{message.type}
        <input type="file" aria-label={'選擇' + message.type} accept={broadcastMedia[message.type].accept}
          disabled={Boolean(uploading)} onChange={event => void upload(message, event.currentTarget.files?.[0])} />
      </label>
      <small>本機教學檔案上限為 2 MB。</small>
      {message.value && <ReplyMessageContent message={message} assets={assets} preview />}
    </>;
    const choices = choicesFor(message.type, assets) ?? [];
    return <>
      <select aria-label={'選擇' + message.type} value={message.value} onChange={event => {
        const choice = choices.find(item => item.id === event.currentTarget.value);
        updateMessage(message.id, { value: choice?.id ?? '', name: choice?.name });
      }}>
        <option value="">請選擇{message.type}</option>
        {message.value && !choices.some(choice => choice.id === message.value) &&
          <option disabled value={message.value}>{message.name || '原有素材'}（無法選用）</option>}
        {choices.map(option => <option value={option.id} key={option.id}>{option.name}</option>)}
      </select>
      {!choices.length && <small>請先在素材管理建立{message.type}。</small>}
      {message.value && <ReplyMessageContent message={message} assets={assets} preview />}
    </>;
  }

  const titles = { list: '群發訊息', create: '建立', settings: '群發訊息設定', detail: '訊息詳情' };
  return <div className={'oa-mobile-screen broadcast-latest-screen' + (embedded ? ' broadcast-embedded' : '')}>
    <header className="broadcast-latest-header">
      <button type="button" aria-label="返回" onClick={back}><ChevronLeft size={embedded ? 24 : 31} /></button>
      <strong>{titles[page]}</strong>
      {page === 'create' ? <button type="button" className="broadcast-latest-preview-link"
        onClick={() => setPreviewMode('preview')}>預覽</button> : <span />}
    </header>
    {feedback && <p className="broadcast-feedback" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}

    {page === 'list' && <>
      <div className="broadcast-latest-list broadcast-page-body">
        <div className="broadcast-usage-card">
          <div><span>本月教學訊息用量</span><strong>{monthlyUsed} / {broadcastMonthlyQuota} 則</strong></div>
        </div>
        <label className="broadcast-status-select">
          <select aria-label="訊息狀態" value={status} onChange={event => setStatus(event.currentTarget.value as BroadcastStatus)}>
            {broadcastStatuses.map(next => <option key={next}>{next}</option>)}
          </select>
          <ChevronDown size={18} />
        </label>
        <div className="broadcast-list-filters">
          <input className="broadcast-list-search" type="search" aria-label="搜尋訊息" placeholder="搜尋訊息"
            value={query} onChange={event => setQuery(event.currentTarget.value)} />
          <label className="broadcast-field">篩選日期
            <input type="date" value={dateFilter} onChange={event => setDateFilter(event.currentTarget.value)} />
          </label>
        </div>
        {!filteredRecords.length ? <div className="broadcast-list-empty">{query || dateFilter ? '沒有相符的訊息' : emptyMessages[status]}</div>
          : <div className="broadcast-records">{filteredRecords.map(record =>
            <div className="broadcast-record" key={record.id}>
              <button type="button" onClick={() => openRecord(record)}>
                <strong>{broadcastTitle(record)}</strong>
                <small>{record.status === '已預約傳送'
                  ? broadcastTimeLabel(record.scheduleTime + ':00+08:00')
                  : broadcastTimeLabel(record.deliveredAt || record.updatedAt)}・{record.audience}</small>
              </button>
              {record.status === '草稿' && <button aria-label="刪除紀錄" type="button" onClick={() => {
                setDetailId(record.id); setConfirmDelete(true); setPage('detail');
              }}><X size={18} /></button>}
            </div>)}</div>}
      </div>
      <footer className="broadcast-list-bottom"><button type="button" onClick={startCreate}>建立新訊息</button></footer>
    </>}

    {page === 'create' && <>
      <div className="broadcast-slot-area latest-editor broadcast-page-body">
        {Array.from({ length: broadcastMessageLimit }, (_, index) => {
          const message = messages[index];
          const enabled = index <= messages.length;
          return <div className="broadcast-slot-row" key={message?.id || index}>
            <div className="broadcast-slot-avatar" aria-hidden="true">K</div>
            <div className={'broadcast-slot-card ' + (enabled ? 'enabled' : 'disabled') +
              (pickerIndex === index ? ' active' : '') + (message?.type === '文字' ? ' editor-open' : '')}>
              {message ? <div className={message.type === '文字' ? 'broadcast-text-editor' : 'broadcast-media-editor'}>
                <div className="broadcast-text-editor-head">
                  <strong>{message.type}</strong>
                  <div>
                    <button type="button" disabled={Boolean(uploading)} onClick={() => setPickerIndex(index)}>變更</button>
                    <button type="button" aria-label="刪除訊息" disabled={Boolean(uploading)}
                      onClick={() => setMessages(current => current.filter(item => item.id !== message.id))}><X size={15} /></button>
                  </div>
                </div>
                {renderItemEditor(message)}
              </div> : <button type="button" className="broadcast-slot-add-button" disabled={!enabled || Boolean(uploading)}
                onClick={() => setPickerIndex(index)}>
                <span className="broadcast-slot-add"><Plus size={22} /> 新增</span>
              </button>}
            </div>
          </div>;
        })}
      </div>
      <footer className="broadcast-create-latest-bottom">
        <button type="button" className="broadcast-next-latest" disabled={!valid} onClick={() => setPage('settings')}>下一步</button>
        <button type="button" className="broadcast-save-latest" disabled={!messages.length || Boolean(uploading)}
          onClick={() => saveRecord('草稿')}>儲存草稿</button>
      </footer>
    </>}

    {page === 'settings' && <>
      <div className="broadcast-settings-latest broadcast-page-body">
        <section>
          <h3>傳送時間</h3>
          <label className="broadcast-radio-latest"><input type="radio" name="broadcast-time" checked={!settings.scheduled}
            onChange={() => patchSettings({ scheduled: false })} />立即傳送</label>
          <label className="broadcast-radio-latest"><input type="radio" name="broadcast-time" checked={settings.scheduled}
            onChange={() => patchSettings({ scheduled: true })} />預約傳送</label>
          {settings.scheduled && <label className="broadcast-field">預約日期與時間（台灣）
            <input className="broadcast-datetime-latest" type="datetime-local" value={settings.scheduleTime}
              onChange={event => patchSettings({ scheduleTime: event.currentTarget.value })} />
          </label>}
          {scheduleError && <p className="broadcast-official-filter-help">{scheduleError}</p>}
        </section>

        <section>
          <h3>群發訊息設定</h3>
          <label className="broadcast-switch-latest">
            <span>同步張貼至貼文串</span>
            <input type="checkbox" checked={settings.postToFeed && canPostToFeed} disabled={!canPostToFeed}
              onChange={event => patchSettings({ postToFeed: event.currentTarget.checked })} />
          </label>
          <label className="broadcast-switch-latest">
            <span>指定群發訊息則數</span>
            <input type="checkbox" checked={settings.limitEnabled}
              onChange={event => patchSettings({ limitEnabled: event.currentTarget.checked })} />
          </label>
          {settings.limitEnabled && <label className="broadcast-field">群發上限
            <input className="broadcast-count-latest" type="number" min="1" max={settings.audienceSize}
              value={settings.limitCount} onChange={event => patchSettings({ limitCount: event.currentTarget.value })} />
          </label>}
        </section>

        <section>
          <h3>傳送對象</h3>
          <label className="broadcast-radio-latest"><input type="radio" name="broadcast-audience" checked={settings.audience === '所有好友'}
            onChange={() => patchSettings({ audience: '所有好友' })} />所有好友</label>
          <label className="broadcast-radio-latest"><input type="radio" name="broadcast-audience" checked={settings.audience === '依屬性篩選'}
            onChange={() => patchSettings({ audience: '依屬性篩選' })} />依屬性篩選</label>
          <label className="broadcast-field">教學好友數
            <select value={settings.audienceSize}
              onChange={event => patchSettings({ audienceSize: event.currentTarget.value === '120' ? 120 : 12 })}>
              <option value="12">12 位</option><option value="120">120 位</option>
            </select>
          </label>
          {settings.audience === '依屬性篩選' && settings.audienceSize >= 100 && <>
            <label className="broadcast-field">篩選條件名稱
              <input value={settings.filterName} maxLength={40}
                onChange={event => patchSettings({ filterName: event.currentTarget.value })} />
            </label>
            <div className="broadcast-audience-fields">
              {audienceFields.map(field => <label className="broadcast-field" key={field}>{field}
                <select value={settings.filters[field] || ''} onChange={event => patchSettings({
                  filters: { ...settings.filters, [field]: event.currentTarget.value },
                })}>
                  <option value="">不限</option>
                  {audienceChoices[field].map(choice => <option key={choice}>{choice}</option>)}
                </select>
              </label>)}
            </div>
          </>}
          {audienceError && <p className="broadcast-official-filter-help">{audienceError}</p>}
          <p className="broadcast-recipients">推測目標好友 {estimated} 位{settings.limitEnabled && !audienceError
            ? '，模擬傳送 ' + broadcastRecipients(settings) + ' 則' : ''}</p>
        </section>
      </div>
      <footer className="broadcast-settings-latest-bottom">
        <button type="button" onClick={() => saveRecord('草稿')}>儲存草稿</button>
        <button type="button" disabled={!valid} onClick={testDelivery}>傳送測試訊息</button>
        <button type="button" className="send" disabled={!valid || Boolean(scheduleError || audienceError)}
          onClick={() => saveRecord(settings.scheduled ? '已預約傳送' : '已傳送')}>傳送</button>
      </footer>
    </>}

    {page === 'detail' && <div className="broadcast-detail broadcast-page-body">
      {activeDetail ? <>
        <h2>{broadcastTitle(activeDetail)}</h2>
        <dl>
          <div><dt>狀態</dt><dd>{activeDetail.status}</dd></div>
          <div><dt>傳送對象</dt><dd>{activeDetail.audience}{activeDetail.filterName ? '・' + activeDetail.filterName : ''}</dd></div>
          <div><dt>傳送時間</dt><dd>{activeDetail.status === '已預約傳送'
            ? broadcastTimeLabel(activeDetail.scheduleTime + ':00+08:00')
            : broadcastTimeLabel(activeDetail.deliveredAt || (activeDetail.status === '已傳送' ? activeDetail.updatedAt : ''))}</dd></div>
          {activeDetail.status === '已傳送' && <div><dt>模擬傳送數</dt><dd>{activeDetail.recipients ?? broadcastRecipients(activeDetail)} 則</dd></div>}
          {activeDetail.status === '已傳送' && activeDetail.postToFeed && <div><dt>貼文串</dt><dd>已模擬同步張貼</dd></div>}
          {activeDetail.failure && <div><dt>原因</dt><dd>{activeDetail.failure}</dd></div>}
        </dl>
        <MessagePreview messages={activeDetail.messages} assets={assets} preview />
        <div className="broadcast-detail-actions">
          {!confirmDelete && activeDetail.status === '已預約傳送' &&
            <button type="button" onClick={() => cancelSchedule(activeDetail)}>取消預約並移至草稿</button>}
          {!confirmDelete && activeDetail.status !== '已預約傳送' && activeDetail.status !== '草稿' &&
            <button type="button" onClick={() => edit(activeDetail, true)}>複製內容</button>}
          {confirmDelete ? <>
            <p>確定刪除這則本機訊息紀錄？</p>
            <button type="button" onClick={() => setConfirmDelete(false)}>取消</button>
            <button type="button" onClick={() => deleteRecord(activeDetail)}>確認刪除</button>
          </> : <button type="button" onClick={() => setConfirmDelete(true)}>刪除紀錄</button>}
        </div>
      </> : <p>找不到訊息紀錄。</p>}
    </div>}

    {pickerIndex !== null && <BroadcastDialog kind="type" title="選擇訊息類型" onClose={() => setPickerIndex(null)}>
      <div className="broadcast-type-grid">
        {welcomeMessageTypes.map(type => {
          const Icon = formatIcons[type];
          return <button type="button" key={type} onClick={() => chooseFormat(type)}>
            <span className="broadcast-type-icon"><Icon size={27} aria-hidden="true" /></span><strong>{type}</strong>
          </button>;
        })}
      </div>
    </BroadcastDialog>}
    {previewMode && <BroadcastDialog kind="preview" title={previewMode === 'test' ? '傳送測試訊息' : '預覽'}
      onClose={() => setPreviewMode(null)}>
      {previewMode === 'preview' ? <MessagePreview messages={messages} assets={assets} preview /> : <div className="broadcast-test-content">
        {testSent ? <>
          <p role="status">已模擬傳送測試訊息給{testRecipient}。</p>
          <MessagePreview messages={messages} assets={assets} preview={false} />
        </> : <>
          <label className="broadcast-field">測試對象
            <select value={testRecipient} onChange={event => setTestRecipient(event.currentTarget.value)}>
              <option>自己</option><option>所有管理成員</option>
            </select>
          </label>
          <button type="button" onClick={() => setTestSent(true)}>模擬傳送</button>
        </>}
      </div>}
    </BroadcastDialog>}
  </div>;
}
