import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gift, Share2, Ticket } from 'lucide-react';
import {
  deleteTrainingCoupon,
  getCouponStatus,
  newTrainingCoupon,
  readCouponImage,
  saveTrainingCoupon,
  useAssets,
  validateCoupon,
  type Coupon,
} from '../mobile/trainingAssets';
import { CouponPreview } from './CouponPreview';
import '../coupons.css';

interface CouponManagerProps {
  mode: 'desktop' | 'mobile';
  onBack?: () => void;
  onOpenRichMenu?: () => void;
  onOpenBroadcast?: () => void;
}

type Screen = 'list' | 'type' | 'edit' | 'preview';
type PhotoField = 'image' | 'introductionImage';
type StatusFilter = '全部' | ReturnType<typeof getCouponStatus>;

const couponTypes = [
  { name: '無條件', description: '取得優惠券即可領取', icon: Ticket },
  { name: '抽獎', description: '依設定的機率模擬抽獎，中獎後領取', icon: Gift },
  { name: '好友介紹', description: '由好友分享活動，符合介紹條件後領取', icon: Share2 },
] as const;

const filters: StatusFilter[] = ['全部', '草稿', '即將生效', '有效', '過期', '介紹時間結束'];
const statusTone = {
  草稿: 'draft',
  即將生效: 'upcoming',
  有效: 'active',
  過期: 'expired',
  介紹時間結束: 'expired',
};

export function CouponManager({ mode, onBack, onOpenRichMenu, onOpenBroadcast }: CouponManagerProps) {
  const { coupons } = useAssets();
  const [screen, setScreen] = useState<Screen>('list');
  const [filter, setFilter] = useState<StatusFilter>('全部');
  const [coupon, setCoupon] = useState(newTrainingCoupon);
  const [editingTitle, setEditingTitle] = useState('建立優惠券');
  const [editorBack, setEditorBack] = useState<'list' | 'type'>('type');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState<PhotoField | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const uploadVersion = useRef(0);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [screen]);

  useEffect(() => () => { uploadVersion.current++; }, []);

  const mobile = mode === 'mobile';
  const editing = screen === 'edit';
  const preview = coupons.find(item => item.id === previewId);
  const referral = coupon.type === '好友介紹';
  const validation = editing ? validateCoupon(coupon) : '';
  const list = coupons.filter(item => filter === '全部' || getCouponStatus(item) === filter);
  const canPractice = Boolean(createdId && coupons.some(item => item.id === createdId) &&
    (onOpenRichMenu || onOpenBroadcast));
  const title = screen === 'list' ? '優惠券' : screen === 'type' ? '選擇優惠券類型' :
    screen === 'preview' ? '優惠券預覽' : editingTitle;

  function change(patch: Partial<Coupon>) {
    setCoupon(current => ({ ...current, ...patch }));
    setError('');
  }

  function navigate(next: Screen) {
    uploadVersion.current++;
    setUploading(null);
    setError('');
    setNotice('');
    setCreatedId(null);
    setDeleteId(null);
    setScreen(next);
  }

  function back() {
    if (editing) navigate(editorBack);
    else if (screen !== 'list') navigate('list');
    else onBack?.();
  }

  function start(type: Coupon['type']) {
    navigate('edit');
    setCoupon(newTrainingCoupon(type));
    setEditingTitle('建立優惠券');
    setEditorBack('type');
  }

  function editOrCopy(current: Coupon) {
    const isDraft = current.status === 'draft';
    navigate('edit');
    setCoupon(isDraft ? { ...current } : { ...current, id: newTrainingCoupon(current.type).id, status: 'draft' });
    setEditingTitle(isDraft ? '編輯優惠券' : '複製優惠券');
    setEditorBack('list');
  }

  async function upload(file: File | undefined, field: PhotoField) {
    if (!file) return;
    const version = ++uploadVersion.current;
    setUploading(field);
    setError('');
    try {
      const photo = await readCouponImage(file);
      if (version === uploadVersion.current) change({ [field]: photo });
    } catch (failure) {
      if (version === uploadVersion.current) {
        setError(failure instanceof Error ? failure.message : '無法讀取圖片，請重新選擇。');
      }
    } finally {
      if (version === uploadVersion.current) setUploading(null);
    }
  }

  function save(status: Coupon['status']) {
    if (uploading || !coupon.name.trim() || (status === 'saved' && validation)) return;
    if (!saveTrainingCoupon(coupon, status)) {
      setError('無法儲存優惠券。請確認本機儲存空間，或重新開啟優惠券列表後再試。');
      return;
    }
    navigate('list');
    setFilter('全部');
    setNotice(status === 'draft' ? '優惠券草稿已儲存。' : '優惠券已建立。');
    if (status === 'saved') setCreatedId(coupon.id);
  }

  function removeDraft(id: string) {
    setDeleteId(null);
    if (deleteTrainingCoupon(id)) {
      setNotice('優惠券草稿已刪除。');
    } else {
      setError('無法刪除優惠券草稿，請重新開啟列表後再試。');
    }
  }

  const body = <div className="asset-editor-body coupon-flow-body" ref={scrollRef}>
    {notice && <p className="coupon-feedback" role="status">{notice}</p>}
    {error && <p className="coupon-feedback coupon-feedback--error" role="alert">{error}</p>}

    {screen === 'list' && <>
      {canPractice && <div className="coupon-practice-links">
        {onOpenRichMenu && <button type="button" className="coupon-button" onClick={onOpenRichMenu}>前往圖文選單</button>}
        {onOpenBroadcast && <button type="button" className="coupon-button" onClick={onOpenBroadcast}>前往群發訊息</button>}
      </div>}
      {coupons.length > 0 && <div className="coupon-list-tools">
        <span>{list.length} 張優惠券</span>
        <label>狀態<select value={filter} onChange={event => setFilter(event.currentTarget.value as StatusFilter)}>
          {filters.map(option => <option key={option}>{option}</option>)}
        </select></label>
      </div>}
      {list.length === 0 ? <div className="coupon-empty">
        <Ticket aria-hidden="true" size={26} />
        <strong>{filter === '全部' ? '尚無優惠券' : '這個狀態沒有優惠券'}</strong>
        {filter === '全部' && <p>建立第一張優惠券，練習在圖文選單或群發訊息中使用。</p>}
      </div> : <div className="coupon-records">
        {list.map(item => {
          const status = getCouponStatus(item);
          return <article className="asset-record" key={item.id}>
            {item.image ? <img src={item.image} alt="" /> : <span className="coupon-tile-icon"><Ticket size={20} aria-hidden="true" /></span>}
            <div className="coupon-record-copy">
              <strong>{item.name}</strong>
              <small>{item.type}{item.start && item.end ? ` · ${item.start} ～ ${item.end}` : ''}</small>
            </div>
            <span className={`coupon-status coupon-status--${statusTone[status]}`}>{status}</span>
            <div className="coupon-record-actions">
              {deleteId === item.id ? <>
                <button type="button" onClick={() => setDeleteId(null)}>取消</button>
                <button type="button" className="coupon-remove" onClick={() => removeDraft(item.id)}>刪除草稿</button>
              </> : <>
                <button type="button" onClick={() => { navigate('preview'); setPreviewId(item.id); }}>預覽</button>
                <button type="button" onClick={() => editOrCopy(item)}>{item.status === 'draft' ? '編輯' : '複製'}</button>
                {item.status === 'draft' && <button type="button" onClick={() => setDeleteId(item.id)}>刪除</button>}
              </>}
            </div>
          </article>;
        })}
      </div>}
    </>}

    {screen === 'type' && <div className="coupon-type-list">
      {couponTypes.map(({ name, description, icon: Icon }) => <button type="button" key={name} aria-label={name} onClick={() => start(name)}>
        <span className="coupon-tile-icon"><Icon aria-hidden="true" size={20} /></span>
        <div><strong>{name}</strong><span>{description}</span></div>
        <ChevronRight aria-hidden="true" size={18} />
      </button>)}
    </div>}

    {editing && <div className="coupon-form-grid">
      <section className="coupon-fieldset">
        <h2>基本內容</h2>
        <p className="coupon-type-text">{coupon.type}優惠券</p>
        <label className="coupon-field">優惠券名稱
          <input maxLength={60} required value={coupon.name} onChange={event => change({ name: event.currentTarget.value })} />
        </label>
        <div className="coupon-date-fields">
          <label className="coupon-field">{referral ? '介紹開始日期' : '開始日期'}
            <input type="date" required value={coupon.start} onChange={event => change({ start: event.currentTarget.value })} />
          </label>
          <label className="coupon-field">{referral ? '介紹結束日期' : '結束日期'}
            <input type="date" required value={coupon.end} onChange={event => change({ end: event.currentTarget.value })} />
          </label>
        </div>
        <label className="coupon-field">主要圖片（選填）
          <input aria-label="優惠券圖片" aria-describedby="coupon-photo-guidance" type="file" accept="image/jpeg,image/png" disabled={Boolean(uploading)}
            onChange={event => {
              void upload(event.currentTarget.files?.[0], 'image');
              event.currentTarget.value = '';
            }} />
        </label>
        <p className="coupon-type-text" id="coupon-photo-guidance">JPG 或 PNG，最多 10 MB，建議 1 MB 以內。</p>
        {coupon.image && <div className="coupon-form-photo">
          <img className="asset-upload-preview" src={coupon.image} alt="優惠券圖片預覽" />
          <button type="button" className="coupon-button" onClick={() => change({ image: '' })} disabled={Boolean(uploading)}>移除主要圖片</button>
        </div>}
        <label className="coupon-field">優惠券詳情（選填）
          <textarea aria-label="優惠券詳情" rows={4} maxLength={500} value={coupon.details} onChange={event => change({ details: event.currentTarget.value })} />
        </label>
        {referral && <>
          <label className="coupon-field">介紹頁首圖
            <input aria-describedby="coupon-photo-guidance" type="file" accept="image/jpeg,image/png" disabled={Boolean(uploading)}
              onChange={event => {
                void upload(event.currentTarget.files?.[0], 'introductionImage');
                event.currentTarget.value = '';
              }} />
          </label>
          {coupon.introductionImage && <div className="coupon-form-photo">
            <img className="asset-upload-preview" src={coupon.introductionImage} alt="介紹頁首圖預覽" />
            <button type="button" className="coupon-button" onClick={() => change({ introductionImage: '' })} disabled={Boolean(uploading)}>移除首圖</button>
          </div>}
          <div className="coupon-date-fields">
            <label className="coupon-field">領取後有效天數
              <input type="number" min={1} step={1} required value={coupon.validityDays ?? ''} onChange={event => change({ validityDays: event.currentTarget.value })} />
            </label>
            <label className="coupon-field">每人領取上限
              <input type="number" min={1} step={1} required value={coupon.perUserLimit ?? ''} onChange={event => change({ perUserLimit: event.currentTarget.value })} />
            </label>
          </div>
        </>}
        {uploading && <p className="coupon-type-text" role="status">圖片處理中…</p>}
      </section>

      <section className="coupon-fieldset">
        <h2>使用設定</h2>
        <label className="coupon-check">
          <input type="checkbox" checked={coupon.publicListing} onChange={event => change({ publicListing: event.currentTarget.checked })} />
          <span>刊登至 LY 服務（模擬）</span>
        </label>
        <label className="coupon-field">使用次數
          <select value={coupon.singleUse ? 'one' : 'many'} onChange={event => change({ singleUse: event.currentTarget.value === 'one' })}>
            <option value="one">一次</option>
            <option value="many">多次</option>
          </select>
        </label>
        <label className="coupon-field">優惠券序號（選填）
          <input value={coupon.code} onChange={event => change({ code: event.currentTarget.value })} />
        </label>
        <label className="coupon-field">使用條件（選填）
          <textarea rows={3} value={coupon.condition} onChange={event => change({ condition: event.currentTarget.value })} />
        </label>
        {coupon.type === '抽獎' && <>
          <label className="coupon-field">中獎機率 (%)
            <input type="number" min={1} max={100} step={1} required value={coupon.chance} onChange={event => change({ chance: event.currentTarget.value })} />
          </label>
          <label className="coupon-field">中獎人數上限（選填）
            <input type="number" min={1} max={999999} step={1} value={coupon.winnerLimit} onChange={event => change({ winnerLimit: event.currentTarget.value })} />
          </label>
        </>}
        {referral && <p className="coupon-type-text">介紹活動在本機模擬。已儲存的優惠券可在預覽中試領。</p>}
      </section>
    </div>}

    {screen === 'preview' && (preview ? <CouponPreview key={preview.id} coupon={preview} /> :
      <p className="coupon-feedback">找不到此優惠券。請返回列表。</p>)}
  </div>;

  return <section className={`coupon-manager coupon-manager--${mode}${mobile ? ' oa-mobile-screen asset-editor-screen' : ' workspace-content'}`}
    aria-label="優惠券教學">
    {mobile ? <div className="oa-mobile-header">
      <button type="button" aria-label="返回" onClick={back}><ChevronLeft size={24} /></button>
      <strong>{title}</strong><span />
    </div> : <header className="coupon-manager-header">
      {(screen !== 'list' || onBack) && <button type="button" className="coupon-button coupon-back" onClick={back}>
        <ChevronLeft aria-hidden="true" size={16} />{screen === 'list' ? '返回圖文選單' : '返回'}
      </button>}
      <h1>{title}</h1>
      <p>Linetech 本機教學</p>
    </header>}
    {body}
    {screen === 'list' && <footer className="asset-editor-footer coupon-flow-footer">
      <button type="button" className="coupon-button coupon-button--primary" onClick={() => navigate('type')}>
        {mobile ? '建立' : '建立優惠券'}
      </button>
    </footer>}
    {editing && <footer className="asset-editor-footer coupon-flow-footer">
      {validation && <span className="coupon-validation">{validation}</span>}
      <button type="button" className="coupon-button secondary" disabled={!coupon.name.trim() || Boolean(uploading)}
        onClick={() => save('draft')}>儲存草稿</button>
      <button type="button" className="coupon-button coupon-button--primary" disabled={Boolean(validation || uploading)}
        onClick={() => save('saved')}>儲存</button>
    </footer>}
  </section>;
}
