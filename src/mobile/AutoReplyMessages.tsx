import { useState, type Dispatch, type SetStateAction } from 'react';
import {
  ChevronDown, ChevronUp, Film, GalleryHorizontalEnd, Image as ImageIcon, MessageSquarePlus,
  Mic, PlaySquare, Plus, Smile, Ticket, Type, X,
} from 'lucide-react';
import {
  describeReplyMessage, newReplyMessage, replyMessageLimit, replyMessageTypes,
  type ReplyMessageType, type TypedReplyMessage,
} from './replyMessageTypes';
import { readImage, useAssets, usableCoupons, type AssetData } from './trainingAssets';
import { welcomeText } from './trainingState';
import './auto-reply-messages.css';

interface AutoReplyMessagesProps {
  messages: TypedReplyMessage[];
  onChange: Dispatch<SetStateAction<TypedReplyMessage[]>>;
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
};

const samplePages = [
  { title: '營業時間', description: '平日 10:00–18:00，週末 11:00–17:00。' },
  { title: '門市服務', description: '提供現場選購與預約取貨。' },
  { title: '如何預約', description: '在聊天室輸入「預約」，查看預約資訊。' },
];
const trainingStickers = ['😊', '👍', '❤️', '🎉', '🙏', '☕'];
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
    case '影片':
    case '進階影片訊息': return <video className="auto-reply-media" src={message.value} aria-label={message.type} controls preload="metadata" />;
    case '語音訊息': return <audio className="auto-reply-media" src={message.value} aria-label="語音訊息" controls preload="metadata" />;
    case '貼圖': return <span className="auto-reply-sticker" aria-label="教學貼圖">{message.value}</span>;
    case '多頁訊息': return <div className="auto-reply-pages" aria-label="多頁訊息">
      {samplePages.map(page => <section key={page.title}><strong>{page.title}</strong><p>{page.description}</p></section>)}
    </div>;
    case '圖文訊息': {
      const asset = assets?.richMessages.find(item => item.id === message.value);
      return asset ? <img className="auto-reply-media" src={asset.image} alt={asset.name} /> :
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

export function AutoReplyMessages({ messages, onChange }: AutoReplyMessagesProps) {
  const assets = useAssets();
  const coupons = usableCoupons(assets);
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState<string>();
  const [error, setError] = useState('');

  function update(id: string, value: string, name?: string) {
    onChange(previous => previous.map(message => message.id === id ? { ...message, value, name } : message));
  }

  function selectType(type: ReplyMessageType) {
    if (pickerIndex === null) return;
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
            onChange={event => update(message.id, event.currentTarget.value, '門市服務指南')}>
            <option value="">請選擇</option><option value="store-guide">門市服務指南（教學範例）</option>
          </select>
        </label>
        {message.value && <ReplyMessageContent message={message} assets={assets} />}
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
    <div className="auto-reply-body auto-compose">
      {error && <p className="auto-reply-message-error" role="alert">{error}</p>}
      <ol className="auto-reply-message-slots" aria-label="回應訊息順序">
        {Array.from({ length: Math.max(replyMessageLimit, messages.length) }, (_, index) => {
          const item = messages[index];
          const available = !item && index === messages.length && index < replyMessageLimit && canAdd;
          return <li className="auto-reply-message-row" key={item?.id ?? `empty-${index}`}>
            <span className="broadcast-slot-avatar" aria-hidden="true">K</span>
            {item ? <div className="auto-message-card">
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

    {pickerIndex !== null && <div className="broadcast-type-backdrop" onKeyDown={event => {
      if (event.key === 'Escape') setPickerIndex(null);
    }}>
      <div className="broadcast-type-sheet" role="dialog" aria-modal="true" aria-label="選擇訊息類型">
        <div className="broadcast-type-sheet-head"><strong>選擇訊息類型</strong>
          <button type="button" autoFocus aria-label="關閉" onClick={() => setPickerIndex(null)}><X size={22} /></button>
        </div>
        <div className="broadcast-type-grid">
          {replyMessageTypes.map((type, index) => {
            const Icon = messageIcons[type];
            return <button type="button" key={type} style={{ gridColumn: index % 2 + 1, gridRow: Math.floor(index / 2) + 1 }}
              onClick={() => selectType(type)}>
              <span className="broadcast-type-icon"><Icon size={26} aria-hidden="true" /></span><strong>{type}</strong>
            </button>;
          })}
        </div>
      </div>
    </div>}

  </>;
}

export function AutoReplyMessagesPreview({ messages, onClose }: {
  messages: TypedReplyMessage[];
  onClose: () => void;
}) {
  const assets = useAssets();
  return <div className="broadcast-preview-backdrop" onKeyDown={event => {
    if (event.key === 'Escape') onClose();
  }}>
    <div className="broadcast-preview-sheet" role="dialog" aria-modal="true" aria-label="預覽">
      <div className="broadcast-type-sheet-head"><strong>預覽</strong>
        <button type="button" autoFocus aria-label="關閉預覽" onClick={onClose}><X size={22} /></button>
      </div>
      <div className="broadcast-preview-body auto-reply-preview-body">
        {messages.length ? messages.map(message => <div className="broadcast-preview-chip" key={message.id}>
          <ReplyMessageContent message={message} assets={assets} preview />
        </div>) : <span>尚未新增訊息</span>}
      </div>
    </div>
  </div>;
}
