import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  audienceStatus, audienceTypes, branchValues, campaignStatuses, campaignZones, createStep,
  dateAtZone, eligibleAudience, friendChannels, matchesTrackingRule, newCampaign, readCampaignPractice,
  saveCampaignPractice, simulateCampaign, tagEvents, trackingKinds, validateCampaign,
  type AudienceType, type CampaignBranch, type CampaignPractice, type CampaignStatus, type CampaignStep,
  type CampaignZone, type PracticeAudience, type PracticeCampaign, type PracticeRecipient,
  type TrackingEvent, type TrackingKind, type TrackingRule,
} from '../domain/campaignPractice';
import './desktop-campaign-practice.css';

type Props = { kind: 'step-message' | 'audience' | 'line-tag' };
const manuals: Record<Props['kind'], string> = {
  'step-message': 'https://tw.linebiz.com/manual/line-official-account/oa-step-message/',
  audience: 'https://tw.linebiz.com/manual/line-official-account/oa-mange-daududience/',
  'line-tag': 'https://tw.linebiz.com/manual/line-official-account/oa-manager-linetag/',
};
type PracticeProps = {
  data: CampaignPractice;
  update: (mutate: (current: CampaignPractice) => CampaignPractice, message: string) => boolean;
};

const branchLabels = { audience: '受眾', region: '地區', gender: '性別', age: '年齡', os: '作業系統' } as const;

const demoSources: Record<Exclude<AudienceType, 'uid' | 'web'>, [string, number][]> = {
  'chat-label': [['門市會員', 18], ['新品關注', 7]],
  channel: [['行動條碼', 64], ['LINE 搜尋', 51], ['好友分享', 24]],
  click: [['週末特惠 · 商品詳情', 56], ['會員新禮 · 活動說明', 16]],
  exposure: [['週末特惠', 88], ['會員新禮', 53]],
  'menu-click': [['品牌選單 · 線上訂位', 52], ['品牌選單 · 門市資訊', 23]],
  'menu-exposure': [['品牌選單', 126], ['節日限定選單', 68]],
};

export function DesktopCampaignPractice({ kind }: Props) {
  const [data, setData] = useState(readCampaignPractice);
  const [feedback, setFeedback] = useState<{ kind: Props['kind']; text: string; error: boolean } | null>(null);
  useEffect(() => {
    const reload = () => setData(readCampaignPractice());
    window.addEventListener('storage', reload);
    return () => window.removeEventListener('storage', reload);
  }, []);

  const update: PracticeProps['update'] = (mutate, message) => {
    try {
      setData(saveCampaignPractice(mutate));
      setFeedback({ kind, text: message, error: false });
      return true;
    } catch {
      setFeedback({ kind, text: '無法儲存本機練習資料，請檢查瀏覽器儲存空間。', error: true });
      return false;
    }
  };

  const current = feedback?.kind === kind && <p className="campaign-feedback" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>;
  return <div className="workspace-content campaign-practice">
    {kind === 'step-message' ? <Campaigns data={data} update={update}/> :
      kind === 'audience' ? <Audiences data={data} update={update}/> : <Tracking data={data} update={update}/>}
    {current}
    <a className="campaign-manual" href={manuals[kind]} target="_blank" rel="noreferrer">LINE 官方操作手冊</a>
  </div>;
}

function PracticeHeader({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <header className="campaign-heading">
    <div><h1>{title}</h1><p>{detail}</p></div>
    {action}
  </header>;
}

function AudienceChoices({ audiences, selected, onChange }: {
  audiences: PracticeAudience[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const options = audiences.filter(audience => eligibleAudience(audience) || selected.includes(audience.id));
  const deleted = selected.filter(id => !audiences.some(audience => audience.id === id));
  if (!options.length && !deleted.length) return <p className="campaign-muted">請先在「受眾」建立可用的練習受眾。</p>;
  return <div className="campaign-audience-choices" aria-label="可用受眾">
    {options.map(audience => <label key={audience.id}>
      <input type="checkbox" checked={selected.includes(audience.id)}
        disabled={!selected.includes(audience.id) && (!eligibleAudience(audience) || selected.length >= 10)}
        onChange={event => onChange(event.currentTarget.checked ? [...selected, audience.id] : selected.filter(id => id !== audience.id))}/>
      {audience.name}{!eligibleAudience(audience) && '（目前不可用）'}
    </label>)}
    {deleted.map((id, index) => <label key={id}>
      <input type="checkbox" checked onChange={() => onChange(selected.filter(entry => entry !== id))}/>
      已刪除的受眾{deleted.length > 1 && ' ' + (index + 1)}
    </label>)}
  </div>;
}

function Campaigns({ data, update }: PracticeProps) {
  const [draft, setDraft] = useState<PracticeCampaign | null>(null);
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [practicing, setPracticing] = useState<PracticeCampaign | null>(null);
  const visible = data.campaigns.filter(item => item.name.toLowerCase().includes(filter.toLowerCase().trim()) &&
    (!status || status === item.status));

  const open = (campaign: PracticeCampaign) => { setError(''); setDraft(campaign); };
  const persist = (campaign: PracticeCampaign, nextStatus: CampaignStatus) => {
    const problem = validateCampaign(campaign, data.audiences, nextStatus === 'active');
    if (problem) { setError(problem); return; }
    const next = { ...campaign, name: campaign.name.trim(), status: nextStatus };
    if (update(current => ({
      ...current, campaigns: current.campaigns.some(item => item.id === next.id)
        ? current.campaigns.map(item => item.id === next.id ? next : item)
        : [...current.campaigns, next],
    }), nextStatus === 'active' ? '已啟用情境' : '已儲存情境')) {
      setError('');
      setDraft(null);
    }
  };
  if (practicing) return <CampaignSimulation key={practicing.id} campaign={practicing}
    audiences={data.audiences} onClose={() => setPracticing(null)}/>;
  if (draft) return <CampaignEditor campaign={draft} audiences={data.audiences} error={error} onChange={setDraft}
    onCancel={() => { setError(''); setDraft(null); }} onSave={status => persist(draft, status)}
    onSimulate={() => {
      const problem = validateCampaign(draft, data.audiences, true);
      if (problem) setError(problem);
      else { setError(''); setPracticing(draft); }
    }}/>;

  return <>
    <PracticeHeader title="漸進式訊息" detail="設定觸發條件、間隔天數和訊息內容，再試算練習好友收到的順序。"
      action={<button className="btn primary" disabled={data.campaigns.length >= 20} onClick={() => open(newCampaign())}>建立情境</button>}/>
    <div className="campaign-toolbar">
      <label>搜尋情境<input type="search" value={filter} onChange={event => setFilter(event.currentTarget.value)}/></label>
      <label>狀態<select value={status} onChange={event => setStatus(event.currentTarget.value)}>
        <option value="">全部狀態</option>
        {Object.entries(campaignStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <span>{data.campaigns.length} / 20 則</span>
    </div>
    {error && <p role="alert" className="campaign-error">{error}</p>}
    {visible.length ? <div className="campaign-list">
      {visible.map(item => <article key={item.id}>
        <div>
          <h2>{item.name}</h2>
          <p>{campaignStatuses[item.status]} · {item.trigger === 'friend' ? '加入好友' : '受眾'} · {item.zone}</p>
          {(item.startAt || item.endAt) && <p>有效期間 {item.startAt.replace('T', ' ') || '不限'} ～ {item.endAt.replace('T', ' ') || '不限'}</p>}
        </div>
        <div className="campaign-actions">
          {item.status !== 'archived' && <button className="btn" onClick={() => open(item)}>編輯</button>}
          {item.status !== 'archived' && <button className="btn" onClick={() => persist(item, item.status === 'active' ? 'stopped' : 'active')}>
            {item.status === 'active' ? '停用' : '啟用'}
          </button>}
          <button className="btn" onClick={() => {
            const problem = validateCampaign(item, data.audiences, true);
            if (problem) setError(problem);
            else { setError(''); setPracticing(item); }
          }}>模擬</button>
          <button className="btn" disabled={data.campaigns.length >= 20} onClick={() => open({
            ...item, id: crypto.randomUUID(), name: (item.name.slice(0, 45) + '（副本）'), status: 'draft',
          })}>複製</button>
          {item.status !== 'archived' && <button className="btn" onClick={() => {
            if (window.confirm('封存後將無法編輯或重新啟用。確定封存？')) persist(item, 'archived');
          }}>封存</button>}
          <button className="btn" onClick={() => {
            if (window.confirm('確定要刪除這則漸進式訊息？')) update(current => ({
              ...current, campaigns: current.campaigns.filter(entry => entry.id !== item.id),
            }), '已刪除情境');
          }}>刪除</button>
        </div>
      </article>)}
    </div> : <p className="campaign-empty">{data.campaigns.length ? '找不到符合的情境。' : '尚未建立漸進式訊息。'}</p>}
  </>;
}

function CampaignEditor({ campaign, audiences, error, onChange, onCancel, onSave, onSimulate }: {
  campaign: PracticeCampaign; audiences: PracticeAudience[]; error: string;
  onChange: (value: PracticeCampaign) => void; onCancel: () => void;
  onSave: (status: CampaignStatus) => void; onSimulate: () => void;
}) {
  const patch = (change: Partial<PracticeCampaign>) => onChange({ ...campaign, ...change });
  const branch = campaign.branch;
  const updateBranch = (change: Partial<CampaignBranch>) => {
    if (branch) patch({ branch: { ...branch, ...change } });
  };
  return <>
    <PracticeHeader title="編輯漸進式訊息" detail="練習流程儲存在這個瀏覽器。"
      action={<button className="btn" onClick={onCancel}>回到情境列表</button>}/>
    <div className="campaign-columns">
      <section className="campaign-panel">
        <h2>情境設定</h2>
        <label>情境名稱<input maxLength={50} value={campaign.name} onChange={event => patch({ name: event.currentTarget.value })}/></label>
        <label>時區<select value={campaign.zone} onChange={event => patch({ zone: event.currentTarget.value as CampaignZone })}>
          {Object.entries(campaignZones).map(([zone, offset]) => <option value={zone} key={zone}>{zone} · UTC{offset}</option>)}
        </select></label>
        <div className="campaign-pair">
          <label>有效期間開始<input type="datetime-local" value={campaign.startAt} onChange={event => patch({ startAt: event.currentTarget.value })}/></label>
          <label>有效期間結束<input type="datetime-local" value={campaign.endAt} onChange={event => patch({ endAt: event.currentTarget.value })}/></label>
        </div>
      </section>
      <section className="campaign-panel">
        <h2>觸發條件</h2>
        <label>觸發方式<select value={campaign.trigger} onChange={event => patch({ trigger: event.currentTarget.value as PracticeCampaign['trigger'] })}>
          <option value="friend">加入好友</option><option value="audience">受眾</option>
        </select></label>
        {campaign.trigger === 'friend'
          ? <label>加入管道<select value={campaign.channel} onChange={event => patch({ channel: event.currentTarget.value })}>
            <option value="">不限</option>{friendChannels.map(channel => <option key={channel}>{channel}</option>)}
          </select></label>
          : <AudienceChoices audiences={audiences} selected={campaign.audienceIds} onChange={audienceIds => patch({ audienceIds })}/>}
      </section>
    </div>
    <StepList title="傳送步驟" steps={campaign.steps} onChange={steps => patch({ steps })}/>
    {!branch ? <button className="btn" onClick={() => patch({
      branch: { label: '', kind: 'region', values: [], matched: [], other: [] },
    })}>新增分歧條件</button> : <section className="campaign-panel">
      <div className="campaign-section-heading">
        <h2>分歧條件</h2>
        <button className="btn" onClick={() => patch({ branch: undefined })}>移除分歧</button>
      </div>
      <div className="campaign-pair">
        <label>分歧名稱<input maxLength={50} value={branch.label} onChange={event => updateBranch({ label: event.currentTarget.value })}/></label>
        <label>分歧類型<select value={branch.kind} onChange={event => updateBranch({ kind: event.currentTarget.value as CampaignBranch['kind'], values: [] })}>
          {Object.entries(branchLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </div>
      {branch.kind === 'audience'
        ? <AudienceChoices audiences={audiences} selected={branch.values} onChange={values => updateBranch({ values })}/>
        : <label>符合的條件<select value={branch.values[0] ?? ''} onChange={event => updateBranch({ values: event.currentTarget.value ? [event.currentTarget.value] : [] })}>
          <option value="">請選擇</option>{branchValues[branch.kind].map(value => <option key={value}>{value}</option>)}
        </select></label>}
      <div className="campaign-columns">
        <StepList title="符合條件" steps={branch.matched} onChange={matched => updateBranch({ matched })}/>
        <StepList title="其他分歧" steps={branch.other} onChange={other => updateBranch({ other })}/>
      </div>
    </section>}
    {error && <p role="alert" className="campaign-error">{error}</p>}
    <div className="campaign-actions campaign-footer">
      <button className="btn" onClick={onSimulate}>預覽模擬</button>
      <button className="btn" onClick={() => onSave(campaign.status === 'stopped' ? 'stopped' : 'draft')}>儲存草稿</button>
      <button className="btn primary" onClick={() => onSave('active')}>啟用情境</button>
    </div>
  </>;
}

function StepList({ title, steps, onChange }: { title: string; steps: CampaignStep[]; onChange: (steps: CampaignStep[]) => void }) {
  const patch = (id: string, value: Partial<CampaignStep>) => onChange(steps.map(step => step.id === id ? { ...step, ...value } : step));
  const move = (from: number, to: number) => {
    const ordered = [...steps];
    [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
    onChange(ordered);
  };
  return <section className="campaign-panel campaign-steps">
    <div className="campaign-section-heading"><h2>{title}</h2>
      <button className="btn" disabled={steps.length >= 10} onClick={() => onChange([...steps, createStep()])}>新增步驟</button>
    </div>
    {steps.map((step, index) => <fieldset key={step.id}>
      <legend>步驟 {index + 1}</legend>
      <div className="campaign-step-fields">
        <label>步驟名稱<input maxLength={50} value={step.title} onChange={event => patch(step.id, { title: event.currentTarget.value })}/></label>
        <label>間隔天數<input type="number" min={1} max={30} value={step.waitDays || ''}
          onChange={event => patch(step.id, { waitDays: event.currentTarget.valueAsNumber })}/></label>
        <label>指定發送時間<input type="time" value={step.sendHour} onChange={event => {
          const sendHour = event.currentTarget.value;
          patch(step.id, { sendHour, ...(sendHour ? {} : { sendUntil: '' }) });
        }}/></label>
        <label>發送時段結束<input type="time" disabled={!step.sendHour} value={step.sendUntil ?? ''}
          onChange={event => patch(step.id, { sendUntil: event.currentTarget.value })}/></label>
      </div>
      <label>訊息文字<textarea rows={3} maxLength={500} value={step.message} onChange={event => patch(step.id, { message: event.currentTarget.value })}/></label>
      <div className="campaign-actions">
        {steps.length > 1 && <>
          <button className="btn" disabled={index === 0} onClick={() => move(index, index - 1)}>上移</button>
          <button className="btn" disabled={index === steps.length - 1} onClick={() => move(index, index + 1)}>下移</button>
        </>}
        <button className="campaign-text-button" aria-label={title + '移除步驟 ' + (index + 1)} onClick={() => onChange(steps.filter(entry => entry.id !== step.id))}>移除步驟</button>
      </div>
    </fieldset>)}
    {!steps.length && <p className="campaign-muted">這一段沒有訊息。</p>}
  </section>;
}

function CampaignSimulation({ campaign, audiences, onClose }: {
  campaign: PracticeCampaign; audiences: PracticeAudience[]; onClose: () => void;
}) {
  const [recipient, setRecipient] = useState<PracticeRecipient>({
    triggerAt: dateAtZone(new Date(), campaign.zone), channel: campaign.channel || friendChannels[0],
    audiences: [], attributes: { region: '北部', gender: '女性', age: '25–34 歲', os: 'iOS' },
  });
  const [result, setResult] = useState<ReturnType<typeof simulateCampaign> | null>(null);
  const patch = (change: Partial<PracticeRecipient>) => {
    setRecipient(current => ({ ...current, ...change }));
    setResult(null);
  };
  const branch = campaign.branch?.kind;
  return <>
    <PracticeHeader title="模擬漸進式訊息" detail={campaign.name + ' · ' + campaign.zone}
      action={<button className="btn" onClick={onClose}>返回情境</button>}/>
    <form className="campaign-panel" onSubmit={event => { event.preventDefault(); setResult(simulateCampaign(campaign, recipient)); }}>
      <div className="campaign-pair">
        <label>觸發時間<input type="datetime-local" required value={recipient.triggerAt}
          onChange={event => patch({ triggerAt: event.currentTarget.value })}/></label>
        {campaign.trigger === 'friend' && <label>練習好友加入管道<select value={recipient.channel}
          onChange={event => patch({ channel: event.currentTarget.value })}>
          {friendChannels.map(channel => <option key={channel}>{channel}</option>)}
        </select></label>}
      </div>
      {(campaign.trigger === 'audience' || branch === 'audience') && <AudienceChoices audiences={audiences}
        selected={recipient.audiences} onChange={audiences => patch({ audiences })}/>}
      {branch && branch !== 'audience' && <label>練習好友{branchLabels[branch]}<select value={recipient.attributes[branch]}
        onChange={event => patch({ attributes: { ...recipient.attributes, [branch]: event.currentTarget.value } })}>
        {branchValues[branch].map(value => <option key={value}>{value}</option>)}
      </select></label>}
      <button className="btn primary">試算發送順序</button>
    </form>
    {result && <section className="campaign-panel" aria-label="模擬結果">
      <h2>{result.note}</h2>
      <ol className="campaign-results">
        {result.deliveries.map(delivery => <li key={delivery.id}>
          <strong>{delivery.title}</strong><time dateTime={delivery.at}>{delivery.at.replace('T', ' ')}</time><p>{delivery.message}</p>
        </li>)}
      </ol>
    </section>}
  </>;
}

function Audiences({ data, update }: PracticeProps) {
  const [draft, setDraft] = useState<PracticeAudience | null>(null);
  const [filter, setFilter] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const visible = data.audiences.map(audience => ({
    ...audience,
    count: audience.type === 'web' ? data.trackingRules.filter(rule => rule.id === audience.source)
      .reduce((count, rule) => count + tagEvents(data, rule).length, 0) : audience.count,
  })).filter(item => item.name.toLowerCase().includes(filter.trim().toLowerCase()) &&
    (!type || item.type === type) && (!status || audienceStatus(item) === status));
  const editing = draft && data.audiences.some(audience => audience.id === draft.id);
  if (draft) return <AudienceEditor draft={draft} editing={Boolean(editing)} trackingRules={data.trackingRules}
    onCancel={() => setDraft(null)} onSave={next => {
      if (update(current => ({
        ...current, audiences: editing ? current.audiences.map(audience => audience.id === next.id ? next : audience) : [...current.audiences, next],
      }), '已儲存受眾')) setDraft(null);
    }}/>;
  return <>
    <PracticeHeader title="受眾" detail="選擇練習資料來源，建立分眾條件供漸進式訊息使用。"
      action={<button className="btn primary" onClick={() => setDraft({
        id: crypto.randomUUID(), name: '', type: 'chat-label', source: '', count: 0, expires: '',
      })}>建立受眾</button>}/>
    <div className="campaign-toolbar">
      <label>搜尋受眾<input type="search" value={filter} onChange={event => setFilter(event.currentTarget.value)}/></label>
      <label>受眾類型<select value={type} onChange={event => setType(event.currentTarget.value)}>
        <option value="">全部類型</option>
        {Object.entries(audienceTypes).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select></label>
      <label>受眾狀態<select value={status} onChange={event => setStatus(event.currentTarget.value)}>
        <option value="">全部狀態</option><option>可用</option><option>準備中</option><option>過期</option>
      </select></label>
    </div>
    {visible.length ? <div className="campaign-list">{visible.map(item => <article key={item.id}>
      <div><h2>{item.name}</h2><p>{audienceTypes[item.type]} · {audienceStatus(item)} · {item.count} {item.type === 'web' ? '次練習事件' : '位練習對象'}
        {item.expires && ' · 到期日 ' + item.expires}</p></div>
      <div className="campaign-actions">
        <button className="btn" onClick={() => setDraft(item)}>編輯</button>
        <button className="btn" onClick={() => {
          if (!window.confirm('確定要刪除這個受眾？使用此受眾的情境將停用。')) return;
          update(current => ({
            ...current,
            audiences: current.audiences.filter(audience => audience.id !== item.id),
            campaigns: current.campaigns.map(campaign => {
              const references = (campaign.trigger === 'audience' && campaign.audienceIds.includes(item.id)) ||
                (campaign.branch?.kind === 'audience' && campaign.branch.values.includes(item.id));
              return campaign.status === 'active' && references ? { ...campaign, status: 'stopped' } : campaign;
            }),
          }), '已刪除受眾');
        }}>刪除</button>
      </div>
    </article>)}</div> : <p className="campaign-empty">{data.audiences.length ? '找不到符合的受眾。' : '尚未建立受眾。'}</p>}
  </>;
}

const uidFormat = /^U[0-9a-f]{32}$/i;

function AudienceEditor({ draft, editing, trackingRules, onCancel, onSave }: {
  draft: PracticeAudience; editing: boolean; trackingRules: TrackingRule[];
  onCancel: () => void; onSave: (draft: PracticeAudience) => void;
}) {
  const [item, setItem] = useState(draft);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const patch = (value: Partial<PracticeAudience>) => setItem(current => ({ ...current, ...value }));
  const locked = editing || reading;
  const type = item.type;
  const loadUids = async (files: File[]) => {
    if (!files.length) return;
    setReading(true);
    setError('');
    patch({ count: 0, source: '' });
    try {
      if (files.length > 5 || files.some(file => !/\.(csv|txt)$/i.test(file.name))) {
        throw new Error('請選擇最多 5 個 TXT 或 CSV 檔。');
      }
      if (files.reduce((total, file) => total + file.size, 0) > 64_000_000) throw new Error('練習檔案總大小不得超過 64 MB。');
      const ids = new Set<string>();
      for (const file of files) {
        for (const line of (await file.text()).split(/[,\r\n]+/)) {
          const id = line.trim().replace(/^"|"$/g, '').toLowerCase();
          if (!id) continue;
          if (!uidFormat.test(id)) throw new Error('檔案內含格式不正確的識別碼。');
          if (ids.has(id)) throw new Error('檔案內有重複的識別碼。');
          ids.add(id);
          if (ids.size > 1_500_000) throw new Error('最多可處理 150 萬筆識別碼。');
        }
      }
      if (!ids.size) throw new Error('檔案沒有可用的識別碼。');
      patch({ count: ids.size, source: '本機練習檔案' });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '無法讀取練習檔案。');
    } finally {
      setReading(false);
    }
  };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item.name.trim()) return setError('請輸入受眾名稱。');
    if (!item.source) return setError('請選擇受眾資料來源。');
    onSave({ ...item, name: item.name.trim() });
  };
  return <>
    <PracticeHeader title={editing ? '編輯受眾' : '建立受眾'} detail="資料來源為本機練習情境。儲存後可修改受眾名稱。"
      action={<button className="btn" onClick={onCancel}>回到受眾列表</button>}/>
    <form className="campaign-panel" onSubmit={save}>
      <label>受眾名稱<input maxLength={50} value={item.name} onChange={event => patch({ name: event.currentTarget.value })}/></label>
      <div className="campaign-pair">
        <label>受眾類型<select value={type} disabled={locked} onChange={event => patch({
          type: event.currentTarget.value as AudienceType, source: '', count: 0,
        })}>{Object.entries(audienceTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>練習到期日<input type="date" value={item.expires} disabled={locked} onChange={event => patch({ expires: event.currentTarget.value })}/></label>
      </div>
      {type === 'uid' ? <div className="campaign-subsection">
        <p>請使用練習 UID，檔案只在瀏覽器讀取並保存筆數。</p>
        {!editing && <label>上傳練習 UID 檔案<input type="file" multiple disabled={reading} accept=".csv,.txt"
          onChange={event => void loadUids(Array.from(event.currentTarget.files ?? []))}/></label>}
        {item.count > 0 && <p role="status">已讀取 {item.count} 筆不重複的識別碼。</p>}
      </div> : type === 'web' ? <>
        <label>LINE Tag 轉換<select disabled={locked} value={item.source} onChange={event => patch({ source: event.currentTarget.value })}>
          <option value="">請選擇</option>
          {trackingRules.map(rule => <option key={rule.id} value={rule.id}>{rule.name}</option>)}
          {item.source && !trackingRules.some(rule => rule.id === item.source) && <option value={item.source}>已刪除的轉換規則</option>}
        </select></label>
        {!trackingRules.length && <p className="campaign-muted">請先在「追蹤（LINE Tag）」設定轉換規則。</p>}
      </> : <label>練習資料來源<select value={item.source} disabled={locked} onChange={event => {
        const source = event.currentTarget.value;
        patch({ source, count: demoSources[type].find(([name]) => name === source)?.[1] ?? 0 });
      }}><option value="">請選擇</option>
        {demoSources[type].map(([name, count]) => <option key={name} value={name}>{name}（{count} 人）</option>)}
      </select></label>}
      {error && <p role="alert" className="campaign-error">{error}</p>}
      <div className="campaign-actions"><button className="btn primary" disabled={reading}>儲存受眾</button></div>
    </form>
  </>;
}

function Tracking({ data, update }: PracticeProps) {
  const [draft, setDraft] = useState<TrackingRule | null>(null);
  const [kind, setKind] = useState<TrackingKind>('page');
  const [url, setUrl] = useState('https://example.com/checkout');
  const [eventName, setEventName] = useState('');
  const [error, setError] = useState('');
  const editing = draft && data.trackingRules.some(rule => rule.id === draft.id);
  if (draft) return <TrackingEditor draft={draft} editing={Boolean(editing)} onCancel={() => setDraft(null)} onSave={rule => {
    if (update(current => ({
      ...current,
      trackingRules: editing ? current.trackingRules.map(existing => existing.id === rule.id ? rule : existing) : [...current.trackingRules, rule],
    }), '已儲存轉換規則')) setDraft(null);
  }}/>;
  const capture = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    let parsed: URL;
    try {
      parsed = new URL(url.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:' || parsed.username || parsed.password) throw new Error();
    } catch {
      return setError('請輸入以 https:// 或 http:// 開頭的網址。');
    }
    if (kind === 'custom' && !eventName.trim()) return setError('請輸入事件名稱。');
    const packet: TrackingEvent = { id: crypto.randomUUID(), ruleIds: [], kind, url: parsed.href, event: eventName.trim(), at: new Date().toISOString() };
    const matched = data.trackingRules.filter(rule => matchesTrackingRule(rule, packet));
    packet.ruleIds = matched.map(rule => rule.id);
    update(current => {
      if (!current.trackingEnabled) return current;
      return { ...current, trackingEvents: [packet, ...current.trackingEvents].slice(0, 300) };
    }, matched.length ? '已符合 ' + matched.length + ' 條轉換規則' : '已記錄測試事件，沒有符合的轉換規則');
  };
  return <>
    <PracticeHeader title="追蹤（LINE Tag）" detail="設定轉換條件並輸入練習事件，查看符合的規則與最後觸發時間。"
      action={<label className="campaign-switch">啟用本機追蹤<input type="checkbox" checked={data.trackingEnabled}
        onChange={event => {
          const trackingEnabled = event.currentTarget.checked;
          update(current => ({ ...current, trackingEnabled }), trackingEnabled ? '已啟用本機追蹤' : '已停用本機追蹤');
        }}/></label>}/>
    <div className="campaign-columns">
      <section className="campaign-panel">
        <div className="campaign-section-heading"><h2>轉換規則</h2><button className="btn" onClick={() => setDraft({
          id: crypto.randomUUID(), name: '', description: '', kind: 'page', value: '', days: 30,
        })}>建立轉換</button></div>
        {data.trackingRules.length ? <div className="campaign-list campaign-rule-list">
          {data.trackingRules.map(rule => {
            const matches = tagEvents(data, rule);
            return <article key={rule.id}>
              <div><h3>{rule.name}</h3><p>{trackingKinds[rule.kind]} · {rule.days} 天 · {matches.length} 次</p>
                {matches[0] && <p>最後追蹤 {dateAtZone(new Date(matches[0].at)).replace('T', ' ')}（台灣時間）</p>}</div>
              <div className="campaign-actions">
                <button className="btn" onClick={() => setDraft(rule)}>編輯</button>
                <button className="btn" onClick={() => {
                  if (window.confirm('確定要刪除這條轉換規則？')) update(current => ({
                    ...current, trackingRules: current.trackingRules.filter(entry => entry.id !== rule.id),
                  }), '已刪除轉換規則');
                }}>刪除</button>
              </div>
            </article>;
          })}
        </div> : <p className="campaign-muted">尚未建立轉換規則。</p>}
      </section>
      <form className="campaign-panel" onSubmit={capture}>
        <h2>模擬事件</h2>
        <label>事件類型<select value={kind} onChange={event => setKind(event.currentTarget.value as TrackingKind)}>
          {Object.entries(trackingKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>事件網址<input type="url" required value={url} onChange={event => setUrl(event.currentTarget.value)}/></label>
        {kind === 'custom' && <label>事件名稱<input maxLength={100} value={eventName} required onChange={event => setEventName(event.currentTarget.value)}/></label>}
        {error && <p role="alert" className="campaign-error">{error}</p>}
        <button className="btn primary" disabled={!data.trackingEnabled}>記錄測試事件</button>
      </form>
    </div>
    <section className="campaign-panel">
      <h2>最近測試事件</h2>
      {data.trackingEvents.length ? <ol className="campaign-results">{data.trackingEvents.slice(0, 10).map(item => <li key={item.id}>
        <strong>{trackingKinds[item.kind]}{item.kind === 'custom' && ' · ' + item.event}</strong>
        <time dateTime={item.at}>{dateAtZone(new Date(item.at)).replace('T', ' ')}</time>
        <p>{item.url} · 符合 {item.ruleIds.length} 條規則</p>
      </li>)}</ol> : <p className="campaign-muted">尚無測試事件。</p>}
    </section>
  </>;
}

function TrackingEditor({ draft, editing, onCancel, onSave }: {
  draft: TrackingRule; editing: boolean; onCancel: () => void; onSave: (rule: TrackingRule) => void;
}) {
  const [rule, setRule] = useState(draft);
  const [error, setError] = useState('');
  const patch = (change: Partial<TrackingRule>) => setRule(current => ({ ...current, ...change }));
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = rule.name.trim();
    const value = rule.value.trim();
    if (!name || rule.kind === 'custom' && !value || !Number.isInteger(rule.days) || rule.days < 1 || rule.days > 180) {
      return setError('請填寫轉換名稱、必要的事件條件及 1 至 180 天的有效期間。');
    }
    onSave({ ...rule, name, value });
  };
  return <>
    <PracticeHeader title={editing ? '編輯轉換' : '建立轉換'} detail="儲存後可調整名稱及說明。"
      action={<button className="btn" onClick={onCancel}>回到追蹤設定</button>}/>
    <form className="campaign-panel" onSubmit={save}>
      <label>轉換名稱<input maxLength={50} value={rule.name} onChange={event => patch({ name: event.currentTarget.value })}/></label>
      <label>說明<textarea maxLength={200} value={rule.description} onChange={event => patch({ description: event.currentTarget.value })}/></label>
      <div className="campaign-pair">
        <label>轉換類型<select value={rule.kind} disabled={editing} onChange={event => patch({
          kind: event.currentTarget.value as TrackingKind, value: '',
        })}>{Object.entries(trackingKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>有效期間（天）<input type="number" min={1} max={180} required disabled={editing} value={rule.days || ''}
          onChange={event => patch({ days: event.currentTarget.valueAsNumber })}/></label>
      </div>
      <label>{rule.kind === 'custom' ? '要符合的事件名稱' : '網址包含'}<input disabled={editing} value={rule.value} maxLength={150}
        placeholder={rule.kind === 'custom' ? '例如 AddToCart' : '留空套用至該類型的所有測試事件'}
        onChange={event => patch({ value: event.currentTarget.value })}/></label>
      {error && <p role="alert" className="campaign-error">{error}</p>}
      <div className="campaign-actions"><button className="btn primary">儲存轉換</button></div>
    </form>
  </>;
}
