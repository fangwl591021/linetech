import { useState } from 'react';
import { Bell, BriefcaseBusiness, CreditCard, Settings, Smartphone } from 'lucide-react';
import { getCouponStatus, useAssets, usableCoupons } from './trainingAssets';
import { updateTraining, useTraining } from './trainingState';
import { broadcastMonthlyQuota, broadcastMonthlyUsed, readBroadcastRecords } from './broadcastState';
import { accountKey, announcementKey, chatKey, defaultAccount, defaultNotice, defaultResponse, initialAnnouncements, initialChats, noticeKey, practiceAccountId, responseKey, useFeatureState } from './featureLocalState';
import { BusinessProfilePage, FeatureHeader, FeatureNotice, FeatureRow, type BackProps } from './FeatureAdminPages';

const settingsSections = ['帳號設定', '權限管理', '回應設定', 'Messaging API', '帳務專區'] as const;
const roles = ['管理員', '操作人員', '操作人員（無法傳送訊息）', '操作人員（無法查看分析）'] as const;
type LocalRole = typeof roles[number];
const initialMembers: { id: string; name: string; role: LocalRole }[] = [];

export function SettingsPage({ onBack }: BackProps) {
  const [section, setSection] = useState<typeof settingsSections[number]>();
  const [account, saveAccount] = useFeatureState(accountKey, defaultAccount);
  const [accountDraft, setAccountDraft] = useState(account);
  const [response, saveResponse] = useFeatureState(responseKey, defaultResponse);
  const [endpoint, setEndpoint] = useState(response.endpoint);
  const [members, setMembers] = useFeatureState('members.v1', initialMembers);
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<LocalRole>('操作人員');
  const [notice, setNotice] = useState('');
  const training = useTraining();
  const report = (ok: boolean, text = '設定已儲存。') => setNotice(ok ? text : '本機儲存失敗，請重試。');
  function open(value?: typeof section) {
    setNotice('');
    if (value === '帳號設定') setAccountDraft(account);
    if (value === 'Messaging API') setEndpoint(response.endpoint);
    setSection(value);
  }
  function saveEndpoint() {
    const value = endpoint.trim();
    if (value) {
      try {
        const address = new URL(value);
        if (address.protocol !== 'https:' || address.username || address.password || address.hash) throw new Error();
      } catch {
        setNotice('Webhook 網址須使用有效的 HTTPS 網址。');
        return;
      }
    }
    report(saveResponse(current => ({ ...current, endpoint: value })));
  }

  if (section === '帳務專區') return <BillingPage onBack={() => open()} />;

  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title={section ?? '設定'} onBack={section ? () => open() : onBack} />
    <div className="official-feature-body">
      <FeatureNotice notice={notice} />
      {!section && settingsSections.map(name => <FeatureRow key={name} icon={<Settings />} label={name} onClick={() => open(name)} />)}
      {section === '帳號設定' && <form className="official-form-section" onSubmit={event => {
        event.preventDefault();
        if (accountDraft.name.trim()) report(saveAccount({ ...accountDraft, name: accountDraft.name.trim() }));
      }}>
        <p>{practiceAccountId}</p>
        <label>帳號名稱<input maxLength={60} value={accountDraft.name} onChange={event => setAccountDraft({ ...accountDraft, name: event.target.value })} /></label>
        <label>狀態消息<input maxLength={40} value={accountDraft.status} onChange={event => setAccountDraft({ ...accountDraft, status: event.target.value })} /></label>
        <button type="submit" className="official-add-outline" disabled={!accountDraft.name.trim()}>儲存帳號設定</button>
      </form>}
      {section === '權限管理' && <>
        <section className="official-form-section"><h3>帳號擁有者</h3><p>目前的本機練習帳號 · 管理員</p></section>
        {members.map(member => <section className="official-form-section" key={member.id}>
          <h3>{member.name}</h3>
          <label>權限<select value={member.role} onChange={event => {
            const role = event.target.value as LocalRole;
            report(setMembers(current => current.map(item => item.id === member.id ? { ...item, role } : item)));
          }}>{roles.map(role => <option key={role}>{role}</option>)}</select></label>
          <button type="button" className="official-add-outline" onClick={() => report(setMembers(current => current.filter(item => item.id !== member.id)), '已移除練習成員。')}>移除 {member.name}</button>
        </section>)}
        <form className="official-form-section" onSubmit={event => {
          event.preventDefault();
          if (!memberName.trim()) return;
          const entry = { id: crypto.randomUUID(), name: memberName.trim(), role: memberRole };
          const ok = setMembers(current => [...current, entry]);
          report(ok, '已新增本機練習成員。');
          if (ok) setMemberName('');
        }}>
          <label>成員暱稱<input maxLength={30} value={memberName} onChange={event => setMemberName(event.target.value)} /></label>
          <label>新增成員的權限<select value={memberRole} onChange={event => setMemberRole(event.target.value as LocalRole)}>
            {roles.map(role => <option key={role}>{role}</option>)}</select></label>
          <button type="submit" className="official-add-outline" disabled={!memberName.trim()}>新增練習成員</button>
          <a href="https://tw.linebiz.com/manual/line-official-account/20200515elearningadmin/" target="_blank" rel="noreferrer">LINE 官方權限管理說明</a>
        </form>
      </>}
      {section === '回應設定' && <section className="official-form-section">
        <label className="official-switch-row"><span>聊天</span><input type="checkbox" checked={response.chat}
          onChange={event => report(saveResponse({ ...response, chat: event.target.checked }))} /></label>
        <label className="official-switch-row"><span>加入好友的歡迎訊息</span><input type="checkbox" checked={training.welcomeEnabled}
          onChange={event => report(updateTraining({ welcomeEnabled: event.target.checked }))} /></label>
        <label className="official-switch-row"><span>自動回應訊息</span><input type="checkbox" checked={training.autoEnabled}
          onChange={event => report(updateTraining({ autoEnabled: event.target.checked }))} /></label>
        <label className="official-switch-row"><span>Webhook（模擬）</span><input type="checkbox" checked={response.webhook}
          onChange={event => report(saveResponse({ ...response, webhook: event.target.checked }))} /></label>
      </section>}
      {section === 'Messaging API' && <form className="official-form-section" onSubmit={event => { event.preventDefault(); saveEndpoint(); }}>
        <label>Webhook 網址<input type="url" maxLength={500} placeholder="https://example.org/line-webhook"
          value={endpoint} onChange={event => setEndpoint(event.target.value)} /></label>
        <label className="official-switch-row"><span>使用 Webhook（模擬）</span><input type="checkbox" checked={response.webhook}
          onChange={event => report(saveResponse({ ...response, webhook: event.target.checked }))} /></label>
        <button type="submit" className="official-add-outline">儲存 Webhook 網址</button>
        {response.webhook && response.endpoint && <section><h3>本機測試訊息</h3><p>收到好友訊息時，LINE 平台會將事件送到設定的 Webhook 網址。</p></section>}
        <a href="https://developers.line.biz/en/docs/messaging-api/receiving-messages/" target="_blank" rel="noreferrer">Webhook 事件與伺服器設定</a>
      </form>}
    </div>
  </div>;
}

const touchTypes = ['顯示基本檔案', '顯示優惠券一覽', '集點卡 發放點數', '開啟 LINE MINI App'] as const;
type TouchType = typeof touchTypes[number];
type TouchAction = { id: string; name: string; type: TouchType; value: string };
type TouchTag = { id: string; name: string; action: string };
const emptyTouch: { enabled: boolean; actions: TouchAction[]; tags: TouchTag[] } = { enabled: false, actions: [], tags: [] };

export function LineTouchPage({ onBack }: BackProps) {
  const [data, store] = useFeatureState('line-touch.v1', emptyTouch);
  const [accepted, setAccepted] = useState(false);
  const [panel, setPanel] = useState<'home' | 'actions' | 'tags'>('home');
  const [editing, setEditing] = useState<TouchAction>();
  const [tagName, setTagName] = useState('');
  const [tagAction, setTagAction] = useState('');
  const [previewId, setPreviewId] = useState<string>();
  const [notice, setNotice] = useState('');
  const [account] = useFeatureState(accountKey, defaultAccount);
  const assets = useAssets();
  const report = (ok: boolean, text: string) => setNotice(ok ? text : '本機儲存失敗，請重試。');
  const move = (next: typeof panel) => { setNotice(''); setEditing(undefined); setPreviewId(undefined); setPanel(next); };
  const title = panel === 'actions' ? '動作設定' : panel === 'tags' ? 'NFC 標籤' : 'LINE Touch';
  const preview = data.actions.find(action => action.id === previewId);
  const publicCoupons = assets.coupons.filter(coupon => coupon.publicListing && getCouponStatus(coupon) === '有效');
  function saveAction() {
    if (!editing) return;
    if (!editing.name.trim()) { setNotice('請輸入動作名稱。'); return; }
    if (editing.type === '開啟 LINE MINI App' && !/^https:\/\/miniapp\.line\.me\/[a-zA-Z0-9_-]+\/?$/.test(editing.value.trim())) {
      setNotice('請輸入 https://miniapp.line.me/ 開頭的 LINE MINI App 網址。');
      return;
    }
    if (editing.type === '集點卡 發放點數' && (!assets.reward?.published || !/^[1-9]\d?$/.test(editing.value))) {
      setNotice('請先公開練習集點卡，並輸入發放點數。');
      return;
    }
    const entry = { ...editing, name: editing.name.trim(), value: editing.value.trim() };
    const ok = store(current => ({ ...current, actions: [entry, ...current.actions.filter(action => action.id !== entry.id)] }));
    report(ok, 'LINE Touch 動作已儲存。');
    if (ok) setEditing(undefined);
  }
  function registerTag() {
    if (!tagName.trim() || !data.actions.some(action => action.id === tagAction)) return;
    const entry = { id: crypto.randomUUID(), name: tagName.trim(), action: tagAction };
    const ok = store(current => ({ ...current, tags: [...current.tags, entry] }));
    report(ok, '已登錄本機練習標籤。');
    if (ok) setTagName('');
  }
  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title={title} onBack={editing ? () => setEditing(undefined) : panel === 'home' ? onBack : () => move('home')} />
    <div className="official-feature-body">
      <FeatureNotice notice={notice} />
      {!data.enabled ? <div className="line-touch-start"><Smartphone size={47} />
        <strong>開始使用 LINE Touch</strong><p>正式啟用需要 LINE 官方帳號認證及管理員權限。</p>
        <a href="https://tw.linebiz.com/manual/line-touch/get-started-with-line-touch-app/" target="_blank" rel="noreferrer">查看 LINE Touch 啟用條件與條款</a>
        <label><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} /> 我已閱讀並同意 LINE Touch 使用條款</label>
        <button disabled={!accepted} onClick={() => report(store(current => ({ ...current, enabled: true })), '已啟用 LINE Touch 本機練習。')}>開始使用 LINE Touch</button>
      </div> : <>
        {panel === 'home' && <>
          <FeatureRow icon={<Settings />} label="動作設定" onClick={() => move('actions')} />
          <FeatureRow icon={<Smartphone />} label={'NFC 標籤（' + data.tags.length + '）'} onClick={() => move('tags')} />
        </>}
        {panel === 'actions' && (!editing ? <>
          {data.actions.map(action => <FeatureRow key={action.id} icon={<Settings />} label={action.name} onClick={() => setEditing(action)} />)}
          {!data.actions.length && <div className="official-empty-center">尚未建立動作</div>}
          <button type="button" className="official-add-outline" onClick={() => setEditing({ id: crypto.randomUUID(), name: '', type: touchTypes[0], value: '' })}>建立動作</button>
        </> : <section className="official-form-section">
          <label>動作名稱<input maxLength={30} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
          <label>動作類型<select disabled={data.actions.some(action => action.id === editing.id)} value={editing.type}
            onChange={event => setEditing({ ...editing, type: event.target.value as TouchType, value: '' })}>
            {touchTypes.map(type => <option key={type}>{type}</option>)}</select></label>
          {editing.type === '開啟 LINE MINI App' && <label>LINE MINI App 網址<input type="url" value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} /></label>}
          {editing.type === '集點卡 發放點數' && <label>發放點數<input type="number" min={1} max={99} value={editing.value} onChange={event => setEditing({ ...editing, value: event.target.value })} /></label>}
          <button type="button" className="official-add-outline" onClick={saveAction}>儲存動作</button>
          {data.actions.some(action => action.id === editing.id) && <button type="button" className="official-add-outline" onClick={() => {
            if (data.tags.some(tag => tag.action === editing.id)) { setNotice('請先解除這個動作所綁定的標籤。'); return; }
            if (store(current => ({ ...current, actions: current.actions.filter(action => action.id !== editing.id) }))) {
              setEditing(undefined);
              setNotice('已刪除動作。');
            } else setNotice('本機儲存失敗，請重試。');
          }}>刪除動作</button>}
        </section>)}
        {panel === 'tags' && <>
          <section className="official-form-section">
            <h3>登錄練習標籤</h3>
            <label>標籤名稱<input maxLength={30} value={tagName} onChange={event => setTagName(event.target.value)} /></label>
            <label>綁定動作<select value={tagAction} onChange={event => setTagAction(event.target.value)}>
              <option value="">選擇已儲存動作</option>{data.actions.map(action => <option key={action.id} value={action.id}>{action.name}</option>)}
            </select></label>
            <button type="button" className="official-add-outline" disabled={!tagName.trim() || !tagAction} onClick={registerTag}>登錄 NFC 標籤</button>
          </section>
          {data.tags.map(tag => <section className="official-form-section" key={tag.id}>
            <h3>{tag.name}</h3>
            <label>綁定動作<select value={tag.action} onChange={event => {
              const action = event.target.value;
              report(store(current => ({ ...current, tags: current.tags.map(existing => existing.id === tag.id ? { ...existing, action } : existing) })), '已更新綁定動作。');
            }}>{data.actions.map(action => <option key={action.id} value={action.id}>{action.name}</option>)}</select></label>
            <button type="button" className="official-add-outline" onClick={() => setPreviewId(tag.action)}>模擬感應 {tag.name}</button>
            <button type="button" className="official-add-outline" onClick={() => report(store(current => ({ ...current, tags: current.tags.filter(existing => existing.id !== tag.id) })), '已移除練習標籤。')}>移除標籤</button>
          </section>)}
          {preview && <section className="official-form-section" aria-label="感應結果">
            <h3>感應結果</h3><p>{preview.type} · {preview.name}</p>
            {preview.type === '顯示基本檔案' && <p>{account.name} · {practiceAccountId}</p>}
            {preview.type === '顯示優惠券一覽' && <p>{publicCoupons.map(coupon => coupon.name).join('、') || '目前沒有可刊登的有效優惠券'}</p>}
            {preview.type === '集點卡 發放點數' && <p>{assets.reward?.published ? '此動作設定發放 ' + preview.value + ' 點。' : '目前沒有公開集點卡。'}</p>}
            {preview.type === '開啟 LINE MINI App' && <p className="practice-pre-line">{preview.value}</p>}
          </section>}
        </>}
      </>}
    </div>
  </div>;
}

const billingTabs = ['總覽', '推廣方案', '專屬ID', '付款紀錄', '付款方式', '電子發票資訊'] as const;
const billingPlans = ['輕用量', '中用量', '高用量'] as const;
const paymentMethods = ['未設定', 'LINE Pay（練習）', '信用卡（練習）'] as const;
const defaultBilling = { plan: billingPlans[0] as typeof billingPlans[number], method: paymentMethods[0] as typeof paymentMethods[number], id: '', company: '', taxId: '' };

export function BillingPage({ onBack, onOpenAnalytics }: BackProps & { onOpenAnalytics?: () => void }) {
  const [billing, store] = useFeatureState('billing.v1', defaultBilling);
  const [tab, setTab] = useState<typeof billingTabs[number]>('總覽');
  const [uniqueId, setUniqueId] = useState('');
  const [company, setCompany] = useState(billing.company);
  const [taxId, setTaxId] = useState(billing.taxId);
  const [details, setDetails] = useState(false);
  const [notice, setNotice] = useState('');
  const used = broadcastMonthlyUsed(readBroadcastRecords(), new Date());
  const save = (change: Partial<typeof defaultBilling>, text: string) => setNotice(store(current => ({ ...current, ...change })) ? text : '本機儲存失敗，請重試。');
  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title="帳務專區" onBack={onBack} />
    <div className="official-horizontal-tabs">{billingTabs.map(name => <button key={name}
      className={name === tab ? 'active' : ''} aria-pressed={name === tab} onClick={() => { setTab(name); setNotice(''); }}>{name}</button>)}</div>
    <div className="official-feature-body">
      <FeatureNotice notice={notice} />
      {tab === '總覽' && <>
        <section className="billing-plan-card"><span>目前練習方案</span><strong>{billing.plan}</strong></section>
        <section className="billing-usage-card"><div><span>本月練習訊息用量</span><strong>{used} / {broadcastMonthlyQuota}</strong></div>
          <button type="button" onClick={onOpenAnalytics ?? (() => setDetails(show => !show))}>查看詳情</button></section>
        {details && <section className="official-form-section"><h3>本月練習訊息用量</h3><p>已使用 {used} 則，剩餘 {Math.max(0, broadcastMonthlyQuota - used)} 則。</p></section>}
      </>}
      {tab === '推廣方案' && <section className="official-form-section"><h3>切換本機練習方案</h3>
        {billingPlans.map(plan => <button className="official-add-outline" type="button" key={plan} disabled={plan === billing.plan}
          onClick={() => save({ plan }, '已切換練習方案。')}>{plan}{plan === billing.plan ? '（目前）' : ''}</button>)}</section>}
      {tab === '專屬ID' && <section className="official-form-section">
        <h3>帳號 ID</h3><p>{billing.id ? '@' + billing.id : practiceAccountId}</p>
        <label>練習專屬 ID<input maxLength={18} value={uniqueId} onChange={event => setUniqueId(event.target.value)} /></label>
        <button type="button" className="official-add-outline" onClick={() => {
          const id = uniqueId.trim();
          if (!/^[a-zA-Z0-9._-]{4,18}$/.test(id)) { setNotice('請輸入至少 4 個英數字元的練習 ID。'); return; }
          if (billing.method === '未設定') { setNotice('請先在付款方式選擇本機練習方式。'); return; }
          save({ id }, '已登錄練習 ID。');
        }}>登錄練習 ID</button>
      </section>}
      {tab === '付款紀錄' && <section className="official-form-section"><h3>付款紀錄</h3><p>此練習帳號尚無付款紀錄。</p></section>}
      {tab === '付款方式' && <section className="official-form-section">
        <label>練習付款方式<select value={billing.method} onChange={event => save({ method: event.target.value as typeof billing.method }, '已儲存練習付款方式。')}>
          {paymentMethods.map(method => <option key={method}>{method}</option>)}</select></label>
      </section>}
      {tab === '電子發票資訊' && <form className="official-form-section" onSubmit={event => {
        event.preventDefault();
        if (taxId && !/^\d{8}$/.test(taxId)) { setNotice('統一編號需為 8 位數。'); return; }
        save({ company: company.trim(), taxId }, '已儲存發票練習資料。');
      }}>
        <label>公司抬頭<input maxLength={60} value={company} onChange={event => setCompany(event.target.value)} /></label>
        <label>統一編號<input maxLength={8} inputMode="numeric" value={taxId} onChange={event => setTaxId(event.target.value)} /></label>
        <button type="submit" className="official-add-outline">儲存發票練習資料</button>
      </form>}
      <section className="official-form-section"><a href="https://tw.linebiz.com/manual/line-official-account/20240903finace/" target="_blank" rel="noreferrer">LINE 官方帳務手冊</a></section>
    </div>
  </div>;
}

export function ExtensionsPage({ onBack, onOpenFeature }: BackProps & { onOpenFeature?: (feature: 'businessProfile' | 'lineTouch') => void }) {
  const [selected, setSelected] = useState<'businessProfile' | 'lineTouch'>();
  const open = onOpenFeature ?? setSelected;
  if (selected === 'businessProfile') return <BusinessProfilePage onBack={() => setSelected(undefined)} />;
  if (selected === 'lineTouch') return <LineTouchPage onBack={() => setSelected(undefined)} />;
  return <div className="oa-mobile-screen official-feature-screen">
    <FeatureHeader title="擴充功能" onBack={onBack} />
    <div className="official-feature-body">
      <FeatureRow icon={<BriefcaseBusiness />} label="商業簡介相關服務" onClick={() => open('businessProfile')} />
      <FeatureRow icon={<Smartphone />} label="LINE Touch" onClick={() => open('lineTouch')} />
    </div>
  </div>;
}

export function NotificationsPage({ onBack }: BackProps) {
  const [settings, save] = useFeatureState(noticeKey, defaultNotice);
  const [panel, setPanel] = useState<'sound' | 'account'>();
  const [notice, setNotice] = useState('');
  const title = panel === 'sound' ? '通知音' : panel === 'account' ? '接收提醒的帳號' : '提醒';
  function change(patch: Partial<typeof defaultNotice>) {
    setNotice(save(current => ({ ...current, ...patch })) ? '已儲存通知偏好。' : '無法儲存通知偏好。');
  }
  return <div className="oa-mobile-screen official-feature-screen practice-admin">
    <FeatureHeader title={title} onBack={panel ? () => { setPanel(undefined); setNotice(''); } : onBack} />
    <div className="official-feature-body">
      <FeatureNotice notice={notice} />
      {!panel && <>
        <section className="official-form-section">
          <label className="official-switch-row"><span>允許 LINE 官方帳號應用程式通知</span><input type="checkbox" checked={settings.enabled} onChange={event => change({ enabled: event.target.checked })} /></label>
          <label className="official-switch-row"><span>聊天通知</span><input type="checkbox" checked={settings.chat} disabled={!settings.enabled} onChange={event => change({ chat: event.target.checked })} /></label>
          <label className="official-switch-row"><span>系統通知</span><input type="checkbox" checked={settings.system} disabled={!settings.enabled} onChange={event => change({ system: event.target.checked })} /></label>
        </section>
        <FeatureRow icon={<Bell />} label="通知音" onClick={() => { setPanel('sound'); setNotice(''); }} />
        <FeatureRow icon={<BriefcaseBusiness />} label="接收提醒的帳號" onClick={() => { setPanel('account'); setNotice(''); }} />
      </>}
      {panel === 'sound' && <section className="official-form-section"><label>練習通知音<select value={settings.sound}
        onChange={event => change({ sound: event.target.value })}><option>預設</option><option>短提示音</option><option>靜音</option></select></label></section>}
      {panel === 'account' && <section className="official-form-section"><label className="official-switch-row"><span>{practiceAccountId}</span>
        <input type="checkbox" checked={settings.account} onChange={event => change({ account: event.target.checked })} /></label></section>}
    </div>
  </div>;
}

const analyticsTabs = ['總覽', '好友', '訊息', '聊天', '優惠券', '集點卡'] as const;
type Metric = [label: string, value: number | string];

export function AnalyticsPage({ onBack }: BackProps) {
  const [tab, setTab] = useState<typeof analyticsTabs[number]>('總覽');
  const [threads] = useFeatureState(chatKey, initialChats);
  const [drafts] = useFeatureState(announcementKey, initialAnnouncements);
  const assets = useAssets();
  const chatMessages = threads.reduce((total, thread) => total + thread.messages.filter(entry => entry.author === 'staff').length, 0);
  const unread = threads.filter(thread => thread.unread).length;
  const labels = new Set(threads.flatMap(thread => thread.tags)).size;
  const selectableCoupons = usableCoupons(assets).length;
  const broadcasts = readBroadcastRecords();
  const cards: Record<typeof tab, Metric[]> = {
    總覽: [['練習聊天室', threads.length], ['已傳送聊天訊息', chatMessages], ['可使用優惠券', selectableCoupons], ['已公開集點卡', Number(Boolean(assets.reward?.published))]],
    好友: [['練習聯絡人', threads.length], ['已加上標籤的聯絡人', threads.filter(thread => thread.tags.length).length], ['已建立的標籤種類', labels]],
    訊息: [['已送出的群發', broadcasts.filter(record => record.status === '已傳送').length], ['已預約群發', broadcasts.filter(record => record.status === '已預約傳送').length], ['圖文訊息素材', assets.richMessages.length], ['多頁訊息素材', assets.multiPageMessages.length], ['最新資訊草稿', drafts.length]],
    聊天: [['聊天室', threads.length], ['未讀聊天室', unread], ['已傳送聊天訊息', chatMessages]],
    優惠券: [['已建立優惠券', assets.coupons.length], ['可使用優惠券', selectableCoupons]],
    集點卡: [['已公開集點卡', Number(Boolean(assets.reward?.published))], ['集滿所需點數', assets.reward?.goal ?? '尚未設定']]
  };
  return <div className="oa-mobile-screen official-feature-screen">
    <FeatureHeader title="分析" onBack={onBack} />
    <div className="official-horizontal-tabs">{analyticsTabs.map(name => <button key={name} aria-pressed={name === tab} className={name === tab ? 'active' : ''} onClick={() => setTab(name)}>{name}</button>)}</div>
    <div className="official-feature-body"><div className="analysis-card-grid">{cards[tab].map(([label, value]) => <section key={label}><span>{label}</span><strong>{value}</strong></section>)}</div>
      <section className="official-form-section"><CreditCard size={18} /><p>顯示這個瀏覽器的模擬器練習資料。</p></section>
    </div>
  </div>;
}
