import { useEffect, useId, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import {
  ChevronDown, ChevronUp, ClipboardList, Film, GalleryHorizontalEnd, Image as ImageIcon, MessageSquarePlus,
  Mic, PlaySquare, Plus, Smile, Ticket, Type, X,
} from 'lucide-react';
import {
  describeReplyMessage, newReplyMessage, replyMessageLimit, replyMessageTypes, welcomeMessageTypes,
  type ReplyMessageType, type TypedReplyMessage,
} from './replyMessageTypes';
import { readImage, richLayouts, useAssets, usableCoupons, type AssetData, type RichAsset, type MultiPageAsset } from './trainingAssets';
import { AdvancedVideoPreview, MultiPagePreview, SurveyPreview } from '../components/MessageAssetPreview';
import { welcomeText } from './trainingState';
import './auto-reply-messages.css';

interface AutoReplyMessagesProps {
  messages: TypedReplyMessage[];
  onChange: Dispatch<SetStateAction<TypedReplyMessage[]>>;
  view?: 'mobile' | 'desktop';
  purpose?: 'auto-reply' | 'welcome';
}

interface MessageDialogProps {
  view: NonNullable<AutoReplyMessagesProps['view']>;
  kind: 'type' | 'preview';
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

function MessageDialog({ view, kind, title, closeLabel, onClose, children }: MessageDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    return () => {
      element.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [view]);

  const content = <>
    <div className="broadcast-type-sheet-head">
      <strong>{title}</strong>
      <button type="button" autoFocus={view === 'mobile'} aria-label={closeLabel} onClick={onClose}><X size={22} /></button>
    </div>
    {children}
  </>;

  if (view === 'desktop') {
    return <dialog ref={dialog} aria-label={title} className={`auto-reply-desktop-dialog auto-reply-desktop-${kind}`}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}>
      {content}
    </dialog>;
  }
  return <div className={`broadcast-${kind}-backdrop`} onKeyDown={event => {
    if (event.key === 'Escape') onClose();
  }}>
    <div className={`broadcast-${kind}-sheet`} role="dialog" aria-modal="true" aria-label={title}>
      {content}
    </div>
  </div>;
}

const messageIcons = {
  文字: Type,
  照片: ImageIcon,
  圖文訊息: MessageSquarePlus,
  多頁訊息: GalleryHorizontalEnd,
  影片: PlaySquare,
  優惠券: Ticket,
  進階影片訊息: Film,
  貼圖: Smile,
  語音訊息: Mic,
  問卷調查: ClipboardList,
};

const samplePages = [
  { title: '營業時間', description: '平日 10:00–18:00，週末 11:00–17:00。' },
  { title: '門市服務', description: '提供現場選購與預約取貨。' },
  { title: '如何預約', description: '在聊天室輸入「預約」，查看預約資訊。' },
];
const trainingStickers = ['😊', '👍', '❤️', '🎉', '🙏', '☕'];
const welcomeSurvey = {
  id: 'welcome-preferences',
  title: '好友偏好調查',
  question: '你想優先收到哪類消息？',
  choices: ['優惠活動', '新品消息', '門市與營業資訊'],
};
const localMediaLimit = 2 * 1024 * 1024;
const mediaOptions = {
  照片: { accept: 'image/jpeg,image/png', mimePrefix: 'image/' },
  影片: { accept: 'video/*', mimePrefix: 'video/' },
  進階影片訊息: { accept: 'video/*', mimePrefix: 'video/' },
  語音訊息: { accept: 'audio/*', mimePrefix: 'audio/' },
};
type MediaType = keyof typeof mediaOptions;

function isMediaType(type: ReplyMessageType): type is MediaType {
  return Object.hasOwn(mediaOptions, type);
}

async function readMessageMedia(file: File, type: MediaType): Promise<string> {
  if (type === '照片') return readImage(file, localMediaLimit);
  if (!file.type.startsWith(mediaOptions[type].mimePrefix) || file.size > localMediaLimit) {
    throw new Error('請選擇 2 MB 以內且格式相符的教學檔案。');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('檔案讀取失敗，請重新選擇。'));
    reader.readAsDataURL(file);
  });
}

function PracticeSurvey({ preview }: { preview: boolean }) {
  const groupName = useId();
  const [choice, setChoice] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return <section className="practice-survey">
    <strong>{welcomeSurvey.title}</strong>
    {preview ? <>
      <p>{welcomeSurvey.question}</p>
      <ul>{welcomeSurvey.choices.map(option => <li key={option}>{option}</li>)}</ul>
    </> : submitted ? <p role="status">已送出答案</p> :
      <form onSubmit={event => {
        event.preventDefault();
        if (choice) setSubmitted(true);
      }}>
        <fieldset>
          <legend>{welcomeSurvey.question}</legend>
          {welcomeSurvey.choices.map(option => <label key={option}>
            <input type="radio" name={groupName} value={option} checked={choice === option}
              onChange={() => setChoice(option)} />{option}
          </label>)}
        </fieldset>
        <button type="submit" disabled={!choice}>送出答案</button>
      </form>}
  </section>;
}

function RichAssetMessage({ asset, onOpenCoupon }: { asset: RichAsset; onOpenCoupon?: (id: string) => void }) {
  const layout = richLayouts.find(item => item.id === asset.template);
  const [feedback, setFeedback] = useState('');
  return <>
    <div className="reply-rich-asset">
      <img className="auto-reply-media" src={asset.image} alt={asset.name} />
      {layout?.areas.map(([left, top, width, height], index) => {
        const action = asset.actions[index];
        if (!action?.value || !action.label) return null;
        return <button type="button" key={index} aria-label={action.label}
          style={{ left: left * 100 + '%', top: top * 100 + '%', width: width * 100 + '%', height: height * 100 + '%' }}
          onClick={() => {
            if (action.type === '優惠券' && onOpenCoupon) onOpenCoupon(action.value);
            else setFeedback(action.type === '連結' ? '連結預覽：' + action.value : action.label);
          }} />;
      })}
    </div>
    {feedback && <p role="status">{feedback}</p>}
  </>;
}

function StoredMultiPageMessage({ asset, assets, preview, onOpenCoupon }: {
  asset: MultiPageAsset; assets: AssetData; preview: boolean; onOpenCoupon?: (id: string) => void;
}) {
  const [surveyId, setSurveyId] = useState<string>();
  const [showReward, setShowReward] = useState(false);
  const survey = assets.surveys.find(item => item.id === surveyId);
  return <>
    <MultiPagePreview asset={asset} onOpenCoupon={onOpenCoupon} onOpenSurvey={setSurveyId}
      onOpenReward={() => setShowReward(true)} />
    {survey && <SurveyPreview key={survey.id} asset={survey} preview={preview} onOpenCoupon={onOpenCoupon} />}
    {showReward && <p role="status">{assets.reward?.published ? '集點卡 · 集滿 ' + assets.reward.goal + ' 點' : '集點卡尚未公開。'}</p>}
  </>;
}

export function ReplyMessageContent({ message, assets, onOpenCoupon, preview = false }: {
  message: TypedReplyMessage;
  assets?: AssetData;
  onOpenCoupon?: (couponId: string) => void;
  preview?: boolean;
}) {
  if (!message.value.trim()) return <span>尚未設定{message.type}</span>;
  switch (message.type) {
    case '文字': {
      const text = preview ? message.value.replaceAll('[好友顯示名稱]', '{Nickname}') : message.value;
      return <span className="auto-reply-text-preview">{welcomeText(text)}</span>;
    }
    case '照片': return <img className="auto-reply-media" src={message.value} alt="回應照片" />;
    case '影片': return <video className="auto-reply-media" src={message.value} aria-label={message.type} controls preload="metadata" />;
    case '進階影片訊息': {
      const asset = assets?.advancedVideos.find(item => item.id === message.value);
      return asset ? <AdvancedVideoPreview asset={asset} /> :
        message.value.startsWith('data:video/') ? <video className="auto-reply-media" src={message.value} aria-label={message.type} controls preload="metadata" /> :
          <span>{describeReplyMessage(message)}</span>;
    }
    case '語音訊息': return <audio className="auto-reply-media" src={message.value} aria-label="語音訊息" controls preload="metadata" />;
    case '貼圖': return <span className="auto-reply-sticker" aria-label="教學貼圖">{message.value}</span>;
    case '問卷調查': {
      const asset = assets?.surveys.find(item => item.id === message.value);
      return asset ? <SurveyPreview key={asset.id} asset={asset} preview={preview} onOpenCoupon={onOpenCoupon} /> :
        message.value === welcomeSurvey.id ? <PracticeSurvey preview={preview} /> : <span>{describeReplyMessage(message)}</span>;
    }
    case '多頁訊息': {
      const asset = assets?.multiPageMessages.find(item => item.id === message.value);
      if (asset && assets) return <StoredMultiPageMessage key={asset.id} asset={asset} assets={assets} preview={preview} onOpenCoupon={onOpenCoupon} />;
      return message.value === 'store-guide' ? <div className="auto-reply-pages" aria-label="多頁訊息">
        {samplePages.map(page => <section key={page.title}><strong>{page.title}</strong><p>{page.description}</p></section>)}
      </div> : <span>{describeReplyMessage(message)}</span>;
    }
    case '圖文訊息': {
      const asset = assets?.richMessages.find(item => item.id === message.value);
      return asset ? <RichAssetMessage key={asset.id} asset={asset} onOpenCoupon={onOpenCoupon} /> :
        <span>{describeReplyMessage(message)}</span>;
    }
    case '優惠券': {
      const coupon = assets?.coupons.find(item => item.id === message.value && item.status === 'saved');
      return <div className="auto-reply-coupon">
        {coupon?.image && <img className="auto-reply-media" src={coupon.image} alt="優惠券圖片" />}
        {coupon && onOpenCoupon
          ? <button type="button" className="feature-text-link" onClick={() => onOpenCoupon(coupon.id)}>{coupon.name}</button>
          : <strong>{coupon?.name || describeReplyMessage(message)}</strong>}
      </div>;
    }
  }
}

export function AutoReplyMessages({ messages, onChange, view = 'mobile', purpose = 'auto-reply' }: AutoReplyMessagesProps) {
  const assets = useAssets();
  const coupons = usableCoupons(assets);
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState<string>();
  const [error, setError] = useState('');
  const slots = useRef<HTMLOListElement>(null);
  const selectedSlot = useRef<number | null>(null);
  const messageTypes = purpose === 'welcome' ? welcomeMessageTypes : replyMessageTypes;

  useEffect(() => {
    if (pickerIndex !== null || selectedSlot.current === null) return;
    const row = slots.current?.children[selectedSlot.current];
    row?.querySelector<HTMLElement>('.auto-message-content textarea, .auto-message-content input, .auto-message-content select, .training-stickers button')?.focus();
    selectedSlot.current = null;
  }, [pickerIndex]);

  function update(id: string, value: string, name?: string) {
    onChange(previous => previous.map(message => message.id === id ? { ...message, value, name } : message));
  }

  function selectType(type: ReplyMessageType) {
    if (pickerIndex === null) return;
    if (view === 'desktop') selectedSlot.current = pickerIndex;
    const initial = newReplyMessage(type);
    onChange(previous => {
      if (previous[pickerIndex]?.type === type) return previous;
      return pickerIndex === previous.length ? [...previous, initial] :
        previous.map((message, index) => index === pickerIndex ? initial : message);
    });
    setPickerIndex(null);
    setError('');
  }

  function moveMessage(from: number, to: number) {
    onChange(previous => {
      const reordered = [...previous];
      [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
      return reordered;
    });
  }

  async function upload(message: TypedReplyMessage, file?: File) {
    if (!file || !isMediaType(message.type)) return;
    setError('');
    setUploading(message.id);
    try {
      update(message.id, await readMessageMedia(file, message.type), file.name);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '無法讀取檔案。');
    } finally {
      setUploading(undefined);
    }
  }

  const openPicker = (index: number) => {
    setError('');
    setPickerIndex(index);
  };
  const canAdd = !uploading && messages.every(message => Boolean(message.value.trim()));

  function renderEditor(message: TypedReplyMessage, index: number) {
    if (message.type === '文字') {
      return <>
        <textarea aria-label={`回應訊息 ${index + 1}`} maxLength={500} placeholder="輸入文字" value={message.value}
          onChange={event => update(message.id, event.currentTarget.value)} />
        <div className="auto-count">{message.value.length}/500</div>
        <div className="auto-message-tools">
          <button type="button" onClick={() => update(message.id, `${message.value}😊`.slice(0, 500))}>表情貼</button>
          <button type="button" onClick={() => update(message.id, `${message.value}[好友顯示名稱]`.slice(0, 500))}>好友的顯示名稱</button>
          <button type="button" onClick={() => update(message.id, `${message.value}[帳號名稱]`.slice(0, 500))}>帳號名稱</button>
        </div>
      </>;
    }
    if (isMediaType(message.type)) {
      return <div className="auto-reply-format-editor">
        {message.type === '進階影片訊息' && assets.advancedVideos.length > 0 && <label>從進階影片素材選擇
          <select value={assets.advancedVideos.some(asset => asset.id === message.value) ? message.value : ''}
            onChange={event => {
              const asset = assets.advancedVideos.find(item => item.id === event.currentTarget.value);
              update(message.id, asset?.id ?? '', asset?.name);
            }}>
            <option value="">請選擇</option>{assets.advancedVideos.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
          </select>
        </label>}
        <label>選擇{message.type}
          <input aria-label={`選擇${message.type}`} type="file" accept={mediaOptions[message.type].accept} disabled={Boolean(uploading)}
            onChange={event => {
              void upload(message, event.currentTarget.files?.[0]);
              event.currentTarget.value = '';
            }} />
        </label>
        <small>本機練習檔案最多 2 MB。</small>
        {uploading === message.id && <span role="status">檔案讀取中…</span>}
        {message.value && <ReplyMessageContent message={message} assets={assets} />}
      </div>;
    }
    if (message.type === '貼圖') {
      return <div className="auto-reply-format-editor">
        <span>教學貼圖</span>
        <div className="training-stickers">
          {trainingStickers.map(sticker => <button type="button" key={sticker} aria-pressed={message.value === sticker}
            onClick={() => update(message.id, sticker)}>{sticker}</button>)}
        </div>
      </div>;
    }
    if (message.type === '多頁訊息') {
      return <div className="auto-reply-format-editor">
        <label>選擇多頁訊息
          <select aria-label="選擇多頁訊息" value={message.value}
            onChange={event => {
              const value = event.currentTarget.value;
              update(message.id, value, value === 'store-guide' ? '門市服務指南' : assets.multiPageMessages.find(asset => asset.id === value)?.name);
            }}>
            <option value="">請選擇</option><option value="store-guide">門市服務指南（教學範例）</option>
            {assets.multiPageMessages.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
          </select>
        </label>
        {message.value && <ReplyMessageContent message={message} assets={assets} />}
      </div>;
    }
    if (message.type === '問卷調查') {
      return <div className="auto-reply-format-editor">
        <label>選擇問卷調查
          <select aria-label="選擇問卷調查" value={message.value} onChange={event => {
            const value = event.currentTarget.value;
            update(message.id, value, value === welcomeSurvey.id ? welcomeSurvey.title : assets.surveys.find(asset => asset.id === value)?.name);
          }}>
            <option value="">請選擇</option>
            <option value={welcomeSurvey.id}>{welcomeSurvey.title}（教學範例）</option>
            {assets.surveys.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
          </select>
        </label>
        {message.value && <ReplyMessageContent message={message} assets={assets} preview />}
      </div>;
    }
    const options = message.type === '優惠券' ? coupons : assets.richMessages;
    return <div className="auto-reply-format-editor">
      <label>選擇{message.type}
        <select aria-label={`選擇${message.type}`} value={message.value} onChange={event => {
          const asset = options.find(item => item.id === event.currentTarget.value);
          update(message.id, asset?.id ?? '', asset?.name);
        }}>
          <option value="">請選擇</option>
          {message.value && !options.some(item => item.id === message.value) &&
            <option value={message.value} disabled>{message.name || '原有素材'}（已無法選用）</option>}
          {options.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </label>
      {!options.length && <small>請先從主頁建立可選用的{message.type}。</small>}
      {message.value && <ReplyMessageContent message={message} assets={assets} />}
    </div>;
  }

  return <>
    <div className={`auto-reply-body auto-compose${view === 'desktop' ? ' auto-reply-desktop-compose' : ''}`}>
      {error && <p className="auto-reply-message-error" role="alert">{error}</p>}
      <ol ref={slots} className="auto-reply-message-slots" aria-label="回應訊息順序">
        {Array.from({ length: Math.max(replyMessageLimit, messages.length) }, (_, index) => {
          const item = messages[index];
          const available = !item && index === messages.length && index < replyMessageLimit && canAdd;
          return <li className="auto-reply-message-row" key={item?.id ?? `empty-${index}`}>
            <span className="broadcast-slot-avatar" aria-hidden="true">K</span>
            {item ? <div className={`auto-message-card${purpose === 'welcome' ? ' welcome-message-card' : ''}`}>
              <div className="auto-message-heading">{item.type}<div>
                <button type="button" aria-label="變更訊息類型" disabled={Boolean(uploading)} onClick={() => openPicker(index)}>變更</button>
                <button type="button" aria-label="向上移動" disabled={index === 0} onClick={() => moveMessage(index, index - 1)}><ChevronUp size={16} /></button>
                <button type="button" aria-label="向下移動" disabled={index === messages.length - 1} onClick={() => moveMessage(index, index + 1)}><ChevronDown size={16} /></button>
                <button type="button" aria-label="刪除對話框" disabled={uploading === item.id} onClick={() => {
                  setError('');
                  onChange(previous => previous.filter(message => message.id !== item.id));
                }}><X size={16} /></button>
              </div></div>
              <div className="auto-message-content">{renderEditor(item, index)}</div>
            </div> : <button type="button" className="auto-reply-add-slot" disabled={!available}
              aria-label={available ? '新增' : `新增訊息 ${index + 1}`} onClick={() => openPicker(index)}>
              <Plus size={18} aria-hidden="true" />新增
            </button>}
          </li>;
        })}
      </ol>
    </div>

    {pickerIndex !== null && <MessageDialog view={view} kind="type" title="選擇訊息類型" closeLabel="關閉" onClose={() => setPickerIndex(null)}>
      <div className="broadcast-type-grid">
        {messageTypes.map((type, index) => {
          const Icon = messageIcons[type];
          const position = view === 'mobile' ? { gridColumn: index % 2 + 1, gridRow: Math.floor(index / 2) + 1 } : undefined;
          return <button type="button" key={type} style={position} onClick={() => selectType(type)}>
            <span className="broadcast-type-icon"><Icon size={26} aria-hidden="true" /></span><strong>{type}</strong>
          </button>;
        })}
      </div>
    </MessageDialog>}

  </>;
}

export function AutoReplyMessagesPreview({ messages, onClose, view = 'mobile' }: {
  messages: TypedReplyMessage[];
  onClose: () => void;
  view?: AutoReplyMessagesProps['view'];
}) {
  const assets = useAssets();
  return <MessageDialog view={view} kind="preview" title="預覽" closeLabel="關閉預覽" onClose={onClose}>
    <div className="broadcast-preview-body auto-reply-preview-body">
      {messages.length ? messages.map(message => <div className="broadcast-preview-chip" key={message.id}>
        <ReplyMessageContent message={message} assets={assets} preview />
      </div>) : <span>尚未新增訊息</span>}
    </div>
  </MessageDialog>;
}
