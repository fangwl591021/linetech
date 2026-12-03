import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gift, Share2, Ticket } from 'lucide-react';
import {
  couponBenefitTypes,
  couponTimeZones,
  defaultCouponTimeZone,
  deleteTrainingCoupon,
  getCouponStatus,
  lotteryChanceMax,
  lotteryWinnerLimitMax,
  newTrainingCoupon,
  readCouponImage,
  referralLimitMax,
  saveTrainingCoupon,
  useAssets,
  validateCoupon,
  withCouponEditorDefaults,
  type Coupon,
} from '../mobile/trainingAssets';
import { CouponDesignPreview, CouponPreview } from './CouponPreview';
import '../coupons.css';

interface CouponManagerProps {
  mode: 'desktop' | 'mobile';
  initialCreate?: boolean;
  onBack?: () => void;
  onOpenRichMenu?: () => void;
  onOpenBroadcast?: (couponId: string) => void;
}

type Screen = 'list' | 'type' | 'change-type' | 'edit' | 'preview';
type PhotoField = 'image' | 'introductionImage';
type ReferralValidityMode = '7' | '30' | 'custom';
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

const couponNamePlaceholder = '例：LINE好友專屬優惠券';
const lotteryChances = Array.from({ length: lotteryChanceMax }, (_, index) => String(index + 1));
const referralLimits = Array.from({ length: referralLimitMax }, (_, index) => String(index + 1));
const winnerLimitDigits = String(lotteryWinnerLimitMax).length;

function referralValidityMode(days: string | undefined): ReferralValidityMode {
  if (days === undefined || days === '7') return '7';
  return days === '30' ? '30' : 'custom';
}

function CouponCount({ value, limit }: { value: string; limit: number }) {
  return <small className="coupon-field-count" aria-hidden="true">{value.length}/{limit}</small>;
}

export function CouponManager({ mode, initialCreate = false, onBack, onOpenRichMenu, onOpenBroadcast }: CouponManagerProps) {
  const { coupons } = useAssets();
  const [screen, setScreen] = useState<Screen>(initialCreate ? 'edit' : 'list');
  const [filter, setFilter] = useState<StatusFilter>('全部');
  const [coupon, setCoupon] = useState<Coupon>(newTrainingCoupon);
  const [validityMode, setValidityMode] = useState<ReferralValidityMode>('7');
  const [editingTitle, setEditingTitle] = useState('建立優惠券');
  const [editorBack, setEditorBack] = useState<'list' | 'type'>(initialCreate ? 'list' : 'type');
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
  const lottery = coupon.type === '抽獎';
  const unlimitedReferrals = coupon.unlimitedReferrals ?? !coupon.perUserLimit;
  const lotteryHasLimit = coupon.lotteryHasLimit ?? Boolean(coupon.winnerLimit);
  const validation = editing ? validateCoupon(coupon) : '';
  const list = coupons.filter(item => filter === '全部' || getCouponStatus(item) === filter);
  const createdCoupon = coupons.find(item => item.id === createdId);
  const referralSharing = createdCoupon?.type === '好友介紹';
  const createdCouponStatus = createdCoupon ? getCouponStatus(createdCoupon) : undefined;
  const shareable = createdCouponStatus === '有效' || createdCouponStatus === '即將生效';
  const openBroadcast = mobile || referralSharing ? onOpenBroadcast : undefined;
  const choosingCondition = screen === 'type' || screen === 'change-type';
  const title = screen === 'list' ? '優惠券' : choosingCondition ? '選擇領取條件' :
    screen === 'preview' ? '優惠券預覽' : editingTitle;
  const discount = coupon.benefitType === '折扣' || coupon.benefitType === '現金回饋';
  const reward = coupon.benefitType === '現金回饋';
  const codeVisible = coupon.showCode ?? Boolean(coupon.code);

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
    else if (screen === 'change-type') navigate('edit');
    else if (screen !== 'list') navigate('list');
    else onBack?.();
  }

  function start(type: Coupon['type']) {
    if (screen === 'change-type') {
      change({
        type,
        ...(type === '好友介紹' ? {
          validityDays: coupon.validityDays ?? '7',
          perUserLimit: coupon.perUserLimit ?? '1',
          unlimitedReferrals,
        } : {}),
      });
      navigate('edit');
      return;
    }
    navigate('edit');
    setCoupon(newTrainingCoupon(type));
    setValidityMode('7');
    setEditingTitle('建立優惠券');
    setEditorBack('type');
  }

  function editOrCopy(current: Coupon) {
    const isDraft = current.status === 'draft';
    navigate('edit');
    const editorCoupon = withCouponEditorDefaults(current.type === '好友介紹' ? {
      ...current,
      validityDays: current.validityDays ?? '7',
      perUserLimit: current.perUserLimit ?? '1',
      unlimitedReferrals: current.unlimitedReferrals ?? false,
    } : current);
    setCoupon(isDraft ? editorCoupon : { ...editorCoupon, id: newTrainingCoupon(current.type).id, status: 'draft' });
    setValidityMode(referralValidityMode(editorCoupon.validityDays));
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

  const saveButtons = <>
    <button type="button" className="coupon-button secondary" disabled={!coupon.name.trim() || Boolean(uploading)}
      onClick={() => save('draft')}>儲存草稿</button>
    <button type="button" className="coupon-button coupon-button--primary" disabled={Boolean(validation || uploading)}
      onClick={() => save('saved')}>儲存</button>
  </>;

  function amountField(field: 'discountAmount' | 'discountPercent' | 'originalPrice' | 'discountedPrice',
    label: string, placeholder: string, unit: string, disabled: boolean, limit = 7) {
    const value = coupon[field] ?? '';
    return <div className="coupon-counted-control">
      <input aria-label={label} inputMode="numeric" maxLength={limit} placeholder={placeholder} value={value} disabled={disabled}
        onChange={event => change({ [field]: event.currentTarget.value.replace(/[^0-9]/g, '') })} />
      <span className="coupon-unit">{unit}</span>
      <CouponCount value={value} limit={limit} />
    </div>;
  }

  function photoField(field: PhotoField, label: string, inputLabel: string) {
    const homepage = field === 'introductionImage';
    const guidanceId = `coupon-${field}-guidance`;

    return <>
      <label className="coupon-field">{label}
        <input aria-label={inputLabel} aria-describedby={guidanceId} type="file" accept="image/jpeg,image/png"
          required={homepage && !coupon.introductionImage} disabled={Boolean(uploading)}
          onChange={event => {
            void upload(event.currentTarget.files?.[0], field);
            event.currentTarget.value = '';
          }} />
      </label>
      <p className="coupon-type-text" id={guidanceId}>JPG、JPEG、PNG，最多 10 MB，建議 1 MB 以內。</p>
      {coupon[field] && <div className="coupon-form-photo">
        <img className="asset-upload-preview" src={coupon[field]} alt={homepage ? '介紹頁首圖預覽' : '優惠券圖片預覽'} />
        <button type="button" className="coupon-button" onClick={() => change({ [field]: '' })} disabled={Boolean(uploading)}>
          {homepage ? '移除首圖' : '移除主要圖片'}
        </button>
      </div>}
    </>;
  }

  const periodFields = <fieldset className="coupon-period">
    <legend>{referral ? '介紹期間' : '有效期間'}</legend>
    <div className="coupon-date-fields">
      <label className="coupon-field">開始日期
        <input aria-label={referral ? '介紹開始日期' : undefined} type="date" required value={coupon.start}
          onChange={event => change({ start: event.currentTarget.value })} />
      </label>
      <label className="coupon-field">開始時間
        <input type="time" required value={coupon.startTime ?? '00:00'} onChange={event => change({ startTime: event.currentTarget.value })} />
      </label>
      <label className="coupon-field">結束日期
        <input aria-label={referral ? '介紹結束日期' : undefined} type="date" required value={coupon.end}
          onChange={event => change({ end: event.currentTarget.value })} />
      </label>
      <label className="coupon-field">結束時間
        <input type="time" required value={coupon.endTime ?? '23:59'} onChange={event => change({ endTime: event.currentTarget.value })} />
      </label>
    </div>
    <label className="coupon-field coupon-time-zone">時區
      <select aria-label="時區" value={coupon.timeZone ?? defaultCouponTimeZone}
        onChange={event => change({ timeZone: event.currentTarget.value })}>
        {couponTimeZones.map(zone => <option value={zone.value} key={zone.value}>{zone.label}</option>)}
      </select>
    </label>
  </fieldset>;

  const body = <div className="asset-editor-body coupon-flow-body" ref={scrollRef}>
    {notice && <p className="coupon-feedback" role="status">{notice}</p>}
    {error && <p className="coupon-feedback coupon-feedback--error" role="alert">{error}</p>}

    {screen === 'list' && <>
      {createdCoupon && shareable && (onOpenRichMenu || openBroadcast) && <div className="coupon-practice-links">
        {onOpenRichMenu && <button type="button" className="coupon-button" onClick={onOpenRichMenu}>
          {referralSharing ? '設定圖文選單' : '前往圖文選單'}
        </button>}
        {openBroadcast && <button type="button" className="coupon-button" onClick={() => openBroadcast(createdCoupon.id)}>
          {referralSharing ? '以訊息傳送' : '前往群發訊息'}
        </button>}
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
              <small>{item.type}{item.benefitType ? ` · ${item.benefitType}` : ''}{item.start && item.end ? ` · ${item.start} ～ ${item.end}` : ''}</small>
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

    {choosingCondition && <div className="coupon-type-list">
      {couponTypes.map(({ name, description, icon: Icon }) => <button type="button" key={name} aria-label={name} onClick={() => start(name)}>
        <span className="coupon-tile-icon"><Icon aria-hidden="true" size={20} /></span>
        <div><strong>{name}</strong><span>{description}</span></div>
        <ChevronRight aria-hidden="true" size={18} />
      </button>)}
    </div>}

    {editing && <div className="coupon-form-grid">
      <div className="coupon-edit-form">
        <section className="coupon-fieldset">
          <h2>基本設定</h2>
          <div className="coupon-field">
            <span>領取條件</span>
            <div className="coupon-condition-choice">
              <strong>{coupon.type}</strong>
              <button type="button" className="coupon-button" onClick={() => navigate('change-type')}>變更</button>
            </div>
          </div>
          <label className="coupon-field">優惠券名稱
            <span className="coupon-counted-control">
              <input aria-label="優惠券名稱" maxLength={60} required
                placeholder={referral ? '例：好友介紹限定折扣券' : couponNamePlaceholder} value={coupon.name}
                onChange={event => change({ name: event.currentTarget.value })} />
              <CouponCount value={coupon.name} limit={60} />
            </span>
          </label>
          <p className="coupon-type-text">請勿輸入姓名等個人資訊。</p>
        </section>

        {referral && <section className="coupon-fieldset">
          <h2>介紹頁面設定</h2>
          {photoField('introductionImage', '首頁圖片（必填）', '首頁圖片')}
          {periodFields}
          <p className="coupon-type-text">好友可在介紹期間分享頁面。首次透過介紹頁面加入的新好友及其介紹者可領券。</p>
          <label className="coupon-field">注意事項
            <textarea aria-label="注意事項" rows={4} maxLength={500} value={coupon.introductionNotes ?? ''}
              onChange={event => change({ introductionNotes: event.currentTarget.value })} />
            <CouponCount value={coupon.introductionNotes ?? ''} limit={500} />
          </label>
          {uploading === 'introductionImage' && <p className="coupon-type-text" role="status">首頁圖片處理中…</p>}
        </section>}

        <section className="coupon-fieldset">
          <h2>優惠券設定</h2>
          {referral ? <fieldset className="coupon-radio-group">
            <legend>自領取日起的有效期間</legend>
            {(['7', '30', 'custom'] as const).map(value =>
              <label key={value}>
                <input type="radio" name="coupon-referral-validity" checked={validityMode === value}
                  onChange={() => {
                    setValidityMode(value);
                    if (value !== 'custom') change({ validityDays: value });
                  }} />
                {value === 'custom' ? '自訂' : `${value}天`}
              </label>)}
            {validityMode === 'custom' && <label className="coupon-field coupon-compact-field">自訂有效天數
              <span className="coupon-counted-control">
                <input aria-label="自訂有效天數" type="number" min={1} step={1} required
                  value={coupon.validityDays ?? ''} onChange={event => change({ validityDays: event.currentTarget.value })} />
                <span className="coupon-unit">天</span>
              </span>
            </label>}
            <p className="coupon-type-text">從領取隔日開始計算，至最後一天 23:59 止。</p>
          </fieldset> : periodFields}
          {photoField('image', referral ? '圖片（選填）' : '照片（選填）', '優惠券圖片')}
          <label className="coupon-field">使用說明
            <textarea aria-label="使用說明" rows={5} maxLength={500} value={coupon.details} onChange={event => change({ details: event.currentTarget.value })} />
            <CouponCount value={coupon.details} limit={500} />
          </label>
          {uploading === 'image' && <p className="coupon-type-text" role="status">優惠券圖片處理中…</p>}
        </section>

        {lottery && <section className="coupon-fieldset">
          <h2>進階設定</h2>
          <label className="coupon-field coupon-compact-field">中獎機率
            <select aria-label="中獎機率" value={coupon.chance} onChange={event => change({ chance: event.currentTarget.value })}>
              {!lotteryChances.includes(coupon.chance) && <option value={coupon.chance} disabled>
                {coupon.chance ? `${coupon.chance}%（請重新選擇）` : '請選擇'}
              </option>}
              {lotteryChances.map(chance => <option key={chance} value={chance}>{chance}%</option>)}
            </select>
          </label>
          <fieldset className="coupon-radio-group">
            <legend>中獎人數上限</legend>
            <label><input type="radio" name="coupon-winner-limit" checked={!lotteryHasLimit}
              onChange={() => change({ lotteryHasLimit: false })} />不限次數</label>
            <label><input type="radio" name="coupon-winner-limit" checked={lotteryHasLimit}
              onChange={() => change({ lotteryHasLimit: true })} />有上限</label>
            <div className="coupon-counted-control coupon-compact-field">
              <input aria-label="中獎人數上限（人）" inputMode="numeric" maxLength={winnerLimitDigits}
                required={lotteryHasLimit} value={coupon.winnerLimit} disabled={!lotteryHasLimit}
                onChange={event => change({ winnerLimit: event.currentTarget.value.replace(/[^0-9]/g, '') })} />
              <span className="coupon-unit">人</span>
              <CouponCount value={coupon.winnerLimit} limit={winnerLimitDigits} />
            </div>
          </fieldset>
        </section>}

        <section className="coupon-fieldset">
          <h2>使用設定</h2>
          {!referral && <fieldset className="coupon-radio-group">
            <legend>刊登至LY服務</legend>
            <label><input type="radio" name="coupon-listing" checked={!coupon.publicListing} onChange={() => change({ publicListing: false })} />不刊登</label>
            <label><input type="radio" name="coupon-listing" checked={coupon.publicListing} onChange={() => change({ publicListing: true })} />刊登</label>
            <p className="coupon-type-text">{coupon.type === '抽獎'
              ? '抽獎優惠券選擇刊登後，會列在基本檔案與優惠券一覽。'
              : '刊登可讓更多人找到優惠券。持有優惠券連結的用戶仍可開啟。'}此設定為教學模擬。</p>
          </fieldset>}
          {referral ? <fieldset className="coupon-radio-group">
            <legend>可領取數量</legend>
            <label><input type="radio" name="coupon-referral-limit" checked={unlimitedReferrals}
              onChange={() => change({ unlimitedReferrals: true })} />不限次數</label>
            <label><input type="radio" name="coupon-referral-limit" checked={!unlimitedReferrals}
              onChange={() => change({ unlimitedReferrals: false, perUserLimit: coupon.perUserLimit || '1' })} />有上限</label>
            <div className="coupon-counted-control coupon-compact-field">
              <select aria-label="可領取張數" value={coupon.perUserLimit || '1'} disabled={unlimitedReferrals}
                onChange={event => change({ perUserLimit: event.currentTarget.value })}>
                {coupon.perUserLimit && !referralLimits.includes(coupon.perUserLimit) &&
                  <option value={coupon.perUserLimit} disabled>{coupon.perUserLimit}（請重新選擇）</option>}
                {referralLimits.map(limit => <option key={limit} value={limit}>{limit}</option>)}
              </select>
              <span className="coupon-unit">張</span>
            </div>
            <p className="coupon-type-text">有限制時，每位介紹者最多可領取 1～{referralLimitMax} 張。</p>
          </fieldset> : <fieldset className="coupon-radio-group">
            <legend>可使用次數</legend>
            <label><input type="radio" name="coupon-usage" checked={coupon.singleUse} onChange={() => change({ singleUse: true })} />僅限1次</label>
            <label><input type="radio" name="coupon-usage" checked={!coupon.singleUse} onChange={() => change({ singleUse: false })} />不限次數</label>
          </fieldset>}
          <fieldset className="coupon-radio-group">
            <legend>優惠券序號</legend>
            <label><input type="radio" name="coupon-serial" checked={!codeVisible} onChange={() => change({ showCode: false })} />隱藏</label>
            <label><input type="radio" name="coupon-serial" checked={codeVisible} onChange={() => change({ showCode: true })} />顯示</label>
            {codeVisible && <label className="coupon-field coupon-serial-input">序號
              <input type="text" value={coupon.code} onChange={event => change({ code: event.currentTarget.value })} />
            </label>}
          </fieldset>
          <label className="coupon-field">優惠券類型
            <select aria-label="優惠券類型" value={coupon.benefitType ?? '折扣'}
              onChange={event => {
                const benefitType = event.currentTarget.value as Coupon['benefitType'];
                change({
                  benefitType,
                  ...(benefitType === '現金回饋' && coupon.discountMode === 'strikethrough' ? { discountMode: 'amount' } : {}),
                });
              }}>
              {couponBenefitTypes.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          {discount && <fieldset className="coupon-radio-group coupon-discount">
            <legend>{reward ? '回饋方式' : '折扣方式'}</legend>
            <div className="coupon-discount-row">
              <label><input type="radio" name="coupon-discount" checked={coupon.discountMode === 'amount'} onChange={() => change({ discountMode: 'amount' })} />{reward ? '元回饋' : '元折抵'}</label>
              {amountField('discountAmount', reward ? '回饋金額' : '折抵金額', '100', '元', coupon.discountMode !== 'amount')}
            </div>
            <div className="coupon-discount-row">
              <label><input type="radio" name="coupon-discount" checked={coupon.discountMode === 'percent'} onChange={() => change({ discountMode: 'percent' })} />{reward ? '%回饋' : '%折抵'}</label>
              {amountField('discountPercent', reward ? '回饋百分比' : '折抵百分比', '10', '%', coupon.discountMode !== 'percent', 2)}
            </div>
            {!reward && <>
              <label><input type="radio" name="coupon-discount" checked={coupon.discountMode === 'strikethrough'} onChange={() => change({ discountMode: 'strikethrough' })} />刪除線</label>
              <div className="coupon-discount-row"><span>折扣前</span>{amountField('originalPrice', '折扣前', '1,200', '元', coupon.discountMode !== 'strikethrough')}</div>
              <div className="coupon-discount-row"><span>折扣後</span>{amountField('discountedPrice', '折扣後', '1,000', '元', coupon.discountMode !== 'strikethrough')}</div>
            </>}
            <label><input type="radio" name="coupon-discount" checked={coupon.discountMode === 'none'} onChange={() => change({ discountMode: 'none' })} />不設定</label>
          </fieldset>}
          <label className="coupon-field">使用條件
            <span className="coupon-counted-control">
              <input aria-label="使用條件" maxLength={30} placeholder="例：消費滿 450 元可使用" value={coupon.condition} onChange={event => change({ condition: event.currentTarget.value })} />
              <CouponCount value={coupon.condition} limit={30} />
            </span>
          </label>
        </section>
      </div>
      <aside className="coupon-design-preview" aria-label="即時顧客預覽">
        <details open>
          <summary>即時預覽</summary>
          <CouponDesignPreview coupon={referral ? { ...coupon, singleUse: true } : coupon} />
        </details>
      </aside>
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
    {editing && !mobile && <div className="coupon-top-actions" role="group" aria-label="表單上方的儲存操作">{saveButtons}</div>}
    {body}
    {screen === 'list' && <footer className="asset-editor-footer coupon-flow-footer">
      <button type="button" className="coupon-button coupon-button--primary" onClick={() => navigate('type')}>
        {mobile ? '建立' : '建立優惠券'}
      </button>
    </footer>}
    {editing && <footer className="asset-editor-footer coupon-flow-footer">
      {validation && <span className="coupon-validation">{validation}</span>}
      {saveButtons}
    </footer>}
  </section>;
}
