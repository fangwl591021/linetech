import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BriefcaseBusiness, ChevronLeft, ChevronRight, CircleHelp, Image, MessageCircle, Plus, Search } from 'lucide-react';
import { readImage, usableCoupons, useAssets } from './trainingAssets';
import {
  accountKey, announcementKey, chatKey, defaultAccount, initialAnnouncements, initialChats, practiceAccountId,
  defaultResponse, responseKey, useFeatureState, type Conversation, type NotificationDraft,
} from './featureLocalState';
import './feature-admin-pages.css';

export type BackProps = { onBack: () => void };

export function FeatureHeader({ title, onBack, right }: BackProps & { title: string; right?: ReactNode }) {
  return <div className="oa-mobile-header feature-official-header">
    <button className="mobile-back" aria-label="返回" onClick={onBack}><ChevronLeft size={28} /></button>
    <strong>{title}</strong>
    <div className="feature-header-right">{right}</div>
  </div>;
}

export function FeatureNotice({ notice }: { notice: string }) {
  return notice ? <p className="practice-feature-notice" role="status">{notice}</p> : null;
}

export function FeatureRow({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return <button type="button" className="official-list-button" onClick={onClick}>
    {icon}<span>{label}</span><ChevronRight aria-hidden="true" />
  </button>;
}

const profilesKey = 'business-profile.v1';
const profileButtons = ['聊天', '撥打電話', '查看位置', '官方網站'] as const;
const profileExtras = ['商家介紹', '優惠券', '集點卡'] as const;

type ProfileButton = typeof profileButtons[number];
type ProfileExtra = typeof profileExtras[number];

interface BusinessProfile {
  name: string;
  phone: string;
  address: string;
  website: string;
  cover: string;
  color: string;
  description: string;
  showFollowers: boolean;
  buttons: ProfileButton[];
  extras: ProfileExtra[];
}

const profileInitial: BusinessProfile = {
  name: '', phone: '', address: '', website: '', cover: '', color: '#e7f6ed', description: '',
  showFollowers: true, buttons: ['聊天'], extras: [],
};
const defaultProfileVersions: { draft?: BusinessProfile; published?: BusinessProfile } = {};

function validWebUrl(value: string) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validateProfile(profile: BusinessProfile) {
  if (!profile.name.trim()) return '請輸入商業名稱。';
  if (profile.buttons.includes('撥打電話') && !/^[+\d][\d ()-]{4,29}$/.test(profile.phone.trim())) {
    return '使用「撥打電話」按鈕時，請在基本資訊填入有效的電話號碼。';
  }
  if (profile.buttons.includes('查看位置') && !profile.address.trim()) return '使用「查看位置」按鈕時，請填寫地址。';
  if (profile.buttons.includes('官方網站') && !validWebUrl(profile.website.trim())) return '請填入有效的 http 或 https 網址。';
  return '';
}

export function BusinessProfilePage({ onBack }: BackProps) {
  const [versions, saveVersions] = useFeatureState(profilesKey, defaultProfileVersions);
  const [account] = useFeatureState(accountKey, defaultAccount);
  const assets = useAssets();
  const [profile, setProfile] = useState<BusinessProfile>(() => versions.draft ?? versions.published ?? { ...profileInitial, name: account.name });
  const [section, setSection] = useState<'overview' | 'buttons' | 'appearance' | 'extras' | 'preview'>('overview');
  const [viewPublished, setViewPublished] = useState(false);
  const [previewButton, setPreviewButton] = useState<ProfileButton>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const patch = (next: Partial<BusinessProfile>) => setProfile(current => ({ ...current, ...next }));
  const preview = viewPublished && versions.published ? versions.published : profile;
  const sameAsPublished = Boolean(versions.published && JSON.stringify(profile) === JSON.stringify(versions.published));
  const titles = { overview: '商業簡介', buttons: '按鈕設定', appearance: '封面與背景', extras: '新增擴充', preview: '商業簡介預覽' };
  const coupons = usableCoupons(assets);

  function save(publish: boolean) {
    const error = publish ? validateProfile(profile) : profile.name.trim() ? '' : '請輸入商業名稱。';
    if (error) {
      setNotice(error);
      return;
    }
    const saved = { ...profile, name: profile.name.trim(), phone: profile.phone.trim(), address: profile.address.trim(), website: profile.website.trim() };
    if (!saveVersions(current => publish ? { draft: saved, published: saved } : { ...current, draft: saved })) {
      setNotice('本機儲存失敗，請縮小封面圖片後再試。');
      return;
    }
    setProfile(saved);
    setNotice(publish ? '商業簡介已在模擬器中公開。' : '已儲存商業簡介草稿。');
  }

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      patch({ cover: await readImage(file, 1_000_000) });
      setNotice('');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '無法讀取圖片。');
    } finally {
      setBusy(false);
    }
  }

  function open(next: typeof section) {
    setNotice('');
    setViewPublished(false);
    setPreviewButton(undefined);
    setSection(next);
  }

  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title={titles[section]} onBack={section === 'overview' ? onBack : () => open('overview')}
      right={section === 'overview' && <button type="button" className="feature-text-link" onClick={() => open('preview')}>預覽</button>} />
    <div className="official-feature-body">
      <FeatureNotice notice={notice} />
      {section === 'overview' && <>
        <section className="business-profile-summary">
          <div className="mobile-account-avatar">K</div>
          <div><strong>{profile.name || account.name}</strong><span>{practiceAccountId}</span></div>
          <b>{sameAsPublished ? '已發布' : '草稿'}</b>
        </section>
        <section className="official-form-section">
          <h3>基本資訊</h3>
          <label>商業名稱<input maxLength={60} value={profile.name} onChange={event => patch({ name: event.target.value })} /></label>
          <label>電話<input type="tel" maxLength={30} value={profile.phone} onChange={event => patch({ phone: event.target.value })} /></label>
          <label>地址<input maxLength={120} value={profile.address} onChange={event => patch({ address: event.target.value })} /></label>
          <label>官方網站<input type="url" maxLength={500} value={profile.website} onChange={event => patch({ website: event.target.value })} /></label>
        </section>
        <FeatureRow icon={<BriefcaseBusiness />} label="按鈕設定（最多 3 個）" onClick={() => open('buttons')} />
        <FeatureRow icon={<Image />} label="封面照片 / 背景顏色" onClick={() => open('appearance')} />
        <FeatureRow icon={<Plus />} label="新增擴充" onClick={() => open('extras')} />
      </>}
      {section === 'buttons' && <section className="official-form-section">
        <h3>顧客端按鈕（{profile.buttons.length}/3）</h3>
        {profileButtons.map(button => <label className="official-switch-row" key={button}>
          <span>{button}</span><input type="checkbox" checked={profile.buttons.includes(button)}
            disabled={!profile.buttons.includes(button) && profile.buttons.length >= 3}
            onChange={event => patch({ buttons: event.target.checked ? [...profile.buttons, button] : profile.buttons.filter(value => value !== button) })} />
        </label>)}
      </section>}
      {section === 'appearance' && <section className="official-form-section">
        <label>背景顏色<input type="color" value={profile.color} onChange={event => patch({ color: event.target.value })} /></label>
        <label>封面照片<input type="file" accept="image/jpeg,image/png" disabled={busy} onChange={event => void upload(event.target.files?.[0])} /></label>
        {profile.cover && <><img className="practice-profile-cover" src={profile.cover} alt="商業簡介封面" />
          <button type="button" className="official-add-outline" onClick={() => patch({ cover: '' })}>移除封面</button></>}
        <label className="official-switch-row"><span>顯示好友人數</span>
          <input type="checkbox" checked={profile.showFollowers} onChange={event => patch({ showFollowers: event.target.checked })} />
        </label>
      </section>}
      {section === 'extras' && <section className="official-form-section">
        <h3>顯示在顧客端的內容</h3>
        {profileExtras.map(extra => <label className="official-switch-row" key={extra}>
          <span>{extra}</span><input type="checkbox" checked={profile.extras.includes(extra)}
            onChange={event => patch({ extras: event.target.checked ? [...profile.extras, extra] : profile.extras.filter(value => value !== extra) })} />
        </label>)}
        {profile.extras.includes('商家介紹') && <label>商家介紹
          <textarea maxLength={500} value={profile.description} onChange={event => patch({ description: event.target.value })} />
        </label>}
      </section>}
      {section === 'preview' && <>
        {versions.published && <div className="official-horizontal-tabs">
          <button className={!viewPublished ? 'active' : ''} aria-pressed={!viewPublished}
            onClick={() => { setViewPublished(false); setPreviewButton(undefined); }}>目前編輯</button>
          <button className={viewPublished ? 'active' : ''} aria-pressed={viewPublished}
            onClick={() => { setViewPublished(true); setPreviewButton(undefined); }}>公開版本</button>
        </div>}
        <section className="practice-profile-preview" aria-label="顧客端商業簡介" style={{ backgroundColor: preview.color }}>
          {preview.cover && <img className="practice-profile-cover" src={preview.cover} alt="商業簡介封面" />}
          <strong>{preview.name}</strong>
          <span>{practiceAccountId}{preview.showFollowers ? ' ・好友 12 人（示範）' : ''}</span>
          <div className="practice-inline-list">{preview.buttons.map(button => <button type="button" key={button}
            aria-pressed={previewButton === button} onClick={() => setPreviewButton(button)}>{button}</button>)}</div>
        </section>
        {previewButton && <FeatureNotice notice={
          previewButton === '聊天' ? '聊天按鈕會開啟此官方帳號的聊天室。'
            : previewButton === '撥打電話' ? ('撥打電話 · ' + (preview.phone || '尚未設定電話'))
              : previewButton === '查看位置' ? ('查看位置 · ' + (preview.address || '尚未設定地址'))
                : ('官方網站 · ' + (preview.website || '尚未設定網站'))
        } />}
        <section className="official-form-section">
          <h3>基本資訊</h3>{preview.phone && <p>{preview.phone}</p>}{preview.address && <p>{preview.address}</p>}{preview.website && <p>{preview.website}</p>}
          {preview.extras.includes('商家介紹') && <p>{preview.description || '尚未填寫商家介紹'}</p>}
          {preview.extras.includes('優惠券') && <p>優惠券：{coupons.map(coupon => coupon.name).join('、') || '目前沒有可使用的優惠券'}</p>}
          {preview.extras.includes('集點卡') && <p>{assets.reward?.published ? '集滿 ' + assets.reward.goal + ' 點' : '目前沒有可使用的集點卡'}</p>}
        </section>
      </>}
    </div>
    {section === 'overview' && <div className="official-bottom-save two">
      <button className="secondary" disabled={busy} onClick={() => save(false)}>儲存</button>
      <button disabled={busy} onClick={() => save(true)}>公開</button>
    </div>}
  </div>;
}

export function LatestInfoPage({ onBack }: BackProps) {
  const [items, saveItems] = useFeatureState(announcementKey, initialAnnouncements);
  const [draft, setDraft] = useState<NotificationDraft | null>(null);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(false);
  const editing = Boolean(draft && items.some(item => item.id === draft.id));

  function open(item?: NotificationDraft) {
    setNotice('');
    setPreview(false);
    setDraft(item ?? { id: crypto.randomUUID(), title: '', body: '', updatedAt: '' });
  }

  function save() {
    if (!draft?.title.trim() || !draft.body.trim()) return;
    const saved = { ...draft, title: draft.title.trim(), body: draft.body.trim(), updatedAt: new Date().toISOString() };
    if (saveItems(current => [saved, ...current.filter(item => item.id !== saved.id)])) {
      setDraft(null);
      setNotice('最新資訊草稿已儲存。');
    } else setNotice('本機儲存失敗，請清理部分草稿後再試。');
  }

  function remove() {
    if (!draft) return;
    if (saveItems(current => current.filter(item => item.id !== draft.id))) {
      setDraft(null);
      setNotice('已刪除最新資訊草稿。');
    } else setNotice('本機儲存失敗，請重試。');
  }

  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title={!draft ? '最新資訊' : preview ? '最新資訊預覽' : editing ? '編輯最新資訊' : '建立最新資訊'}
      onBack={!draft ? onBack : preview ? () => setPreview(false) : () => setDraft(null)}
      right={draft && !preview && <button type="button" className="feature-text-link" onClick={() => setPreview(true)}>預覽</button>} />
    <div className="official-feature-body">
      <FeatureNotice notice={notice} />
      {!draft && (items.length ? items.map(item => <FeatureRow key={item.id} icon={<MessageCircle />} label={item.title} onClick={() => open(item)} />)
        : <div className="official-empty-center">尚無最新資訊</div>)}
      {draft && (preview ? <article className="official-form-section">
        <h3>{draft.title || '未設定標題'}</h3><p className="practice-pre-line">{draft.body}</p>
      </article> : <section className="official-form-section">
        <label>標題<input maxLength={80} value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} /></label>
        <label>內容<textarea maxLength={2000} value={draft.body} onChange={event => setDraft({ ...draft, body: event.target.value })} /></label>
        {editing && <button type="button" className="official-add-outline" onClick={remove}>刪除草稿</button>}
      </section>)}
    </div>
    {!preview && <div className="official-bottom-save">{draft
      ? <button disabled={!draft.title.trim() || !draft.body.trim()} onClick={save}>儲存</button>
      : <button onClick={() => open()}>建立</button>}</div>}
  </div>;
}

export function ChatPage({ onBack }: BackProps) {
  const [threads, saveThreads] = useFeatureState(chatKey, initialChats);
  const [response] = useFeatureState(responseKey, defaultResponse);
  const [selected, setSelected] = useState<string>();
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [text, setText] = useState('');
  const [tag, setTag] = useState('');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const thread = threads.find(item => item.id === selected);
  const transcript = useRef<HTMLDivElement>(null);
  const messageCount = thread?.messages.length;
  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messageCount, selected]);
  const needle = search.trim().toLocaleLowerCase();
  const visible = threads.filter(item => (!unreadOnly || item.unread) && [item.name, ...item.tags, ...item.messages.map(message => message.text)]
    .some(value => value.toLocaleLowerCase().includes(needle)));

  function update(id: string, revise: (entry: Conversation) => Conversation) {
    const saved = saveThreads(current => current.map(item => item.id === id ? revise(item) : item));
    setNotice(saved ? '' : '無法儲存聊天資料，請重試。');
    return saved;
  }

  function open(item: Conversation) {
    setSelected(item.id);
    setText('');
    setTag('');
    setToolsOpen(false);
    setNotice('');
    if (item.unread) update(item.id, current => ({ ...current, unread: false }));
  }

  if (thread) return <div className="oa-mobile-screen official-feature-screen practice-chat">
    <FeatureHeader title={thread.name} onBack={() => setSelected(undefined)}
      right={<button type="button" className="feature-text-link" aria-expanded={toolsOpen} onClick={() => setToolsOpen(show => !show)}>管理</button>} />
    {toolsOpen && <section className="official-form-section practice-chat-tools">
      <label className="official-switch-row"><span>標示為未讀</span><input type="checkbox" checked={thread.unread}
        onChange={event => update(thread.id, current => ({ ...current, unread: event.target.checked }))} /></label>
      <form className="practice-inline-form" onSubmit={event => {
        event.preventDefault();
        const name = tag.trim();
        if (name && !thread.tags.includes(name) && update(thread.id, current => ({ ...current, tags: [...current.tags, name] }))) setTag('');
      }}>
        <input aria-label="新增聊天標籤" placeholder="輸入標籤" maxLength={20} value={tag} onChange={event => setTag(event.target.value)} />
        <button type="submit" disabled={!tag.trim() || thread.tags.includes(tag.trim())}>新增標籤</button>
      </form>
      <div className="practice-inline-list">{thread.tags.map(name => <button type="button" key={name} aria-label={'移除標籤 ' + name}
        onClick={() => update(thread.id, current => ({ ...current, tags: current.tags.filter(value => value !== name) }))}>{name} ×</button>)}</div>
    </section>}
    <FeatureNotice notice={notice || (!response.chat ? '目前已在回應設定關閉聊天。' : '')} />
    <div ref={transcript} className="chat-thread-latest" role="log" aria-label="聊天記錄">
      {thread.messages.map((message, index) => <div key={index} className={message.author === 'friend' ? 'incoming' : 'outgoing'}>{message.text}</div>)}
    </div>
    <form className="chat-input-latest" onSubmit={event => {
      event.preventDefault();
      const message = text.trim();
      if (response.chat && message && update(thread.id, current => ({ ...current, messages: [...current.messages, { author: 'staff', text: message }] }))) setText('');
    }}>
      <input aria-label="輸入訊息" value={text} onChange={event => setText(event.target.value)} maxLength={1000} placeholder="輸入訊息" disabled={!response.chat} />
      <button type="submit" aria-label="傳送訊息" disabled={!response.chat || !text.trim()}><MessageCircle size={18} /></button>
    </form>
  </div>;

  return <div className="oa-mobile-screen official-feature-screen practice-chat">
    <FeatureHeader title="聊天" onBack={onBack} />
    <div className="chat-list-latest">
      <div className="help-search"><Search size={18} /><input aria-label="搜尋聊天" value={search}
        onChange={event => setSearch(event.target.value)} placeholder="搜尋聊天" /></div>
      <label className="practice-chat-filter"><input type="checkbox" checked={unreadOnly} onChange={event => setUnreadOnly(event.target.checked)} />只顯示未讀</label>
      {visible.map(item => <button key={item.id} onClick={() => open(item)}>
        <div className="chat-avatar">{item.name[0]}</div>
        <div><strong>{item.name}</strong><span>{item.messages.at(-1)?.text}</span>{item.tags.length > 0 && <span>{item.tags.join('、')}</span>}</div>
        {item.unread && <small>未讀</small>}
      </button>)}
      {!visible.length && <div className="official-empty-center">沒有符合條件的聊天</div>}
    </div>
  </div>;
}

const helpTopics = [
  ['帳號設定', '在設定中管理帳號名稱、狀態消息與管理權限。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager/'],
  ['群發訊息', '建立訊息內容後，可選擇受眾並指定傳送時間。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-sendmsg/'],
  ['歡迎訊息', '啟用之後，好友首次加入或解除封鎖時可收到歡迎內容。', 'https://tw.linebiz.com/manual/line-official-account/20200514welcomemessage/'],
  ['聊天與自動回應', '用關鍵字或指定時間設定自動回應，並預覽回應內容。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-autoreply/'],
  ['圖文訊息', '選擇版型，搭配圖片和點擊動作，再於訊息中選用。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-richmessage/'],
  ['圖文選單', '設定版型、圖片、熱區動作和使用期間。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-richmenu/'],
  ['優惠券', '設定領取條件和優惠內容，再用顧客預覽練習領券或核銷。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-coupon/'],
  ['集點卡', '設定集點門檻、滿點禮和有效期限。', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-stampcard/'],
  ['LINE Touch', '啟用後可以建立動作，由手機 App 完成 NFC 標籤登錄。', 'https://tw.linebiz.com/manual/line-touch/get-started-with-line-touch-app/'],
  ['帳務專區', '管理使用方案、帳單和付費設定。', 'https://tw.linebiz.com/manual/line-official-account/20240903finace/'],
] as const;

export function HelpPage({ onBack }: BackProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<typeof helpTopics[number]>();
  const visible = helpTopics.filter(entry => entry.join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title={selected ? selected[0] : 'Help'} onBack={selected ? () => setSelected(undefined) : onBack} />
    <div className="official-feature-body">
      {selected ? <section className="official-form-section">
        <p>{selected[1]}</p><a href={selected[2]} target="_blank" rel="noreferrer">查看 LINE 官方操作說明</a>
      </section> : <>
        <div className="help-search"><Search size={18} /><input aria-label="搜尋說明" value={search}
          onChange={event => setSearch(event.target.value)} placeholder="搜尋說明" /></div>
        {visible.map(entry => <FeatureRow key={entry[0]} icon={<CircleHelp />} label={entry[0]} onClick={() => setSelected(entry)} />)}
        {!visible.length && <div className="official-empty-center">找不到符合的說明</div>}
      </>}
    </div>
  </div>;
}
