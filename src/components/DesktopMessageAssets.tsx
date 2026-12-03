import { useState } from 'react';
import { isSafeMenuUri } from '../domain/menuGenerator';
import {
  couponDate, defaultCouponTimeZone, multiPageActionTypes, readImage, updateAssets, useAssets, usableCoupons,
  type AdvancedVideoAsset, type MultiPageAsset, type SurveyAsset,
} from '../mobile/trainingAssets';
import { AdvancedVideoPreview, MultiPagePreview, readSurveyResponses, SurveyPreview } from './MessageAssetPreview';

type AssetKind = 'multipage' | 'survey' | 'advanced-video';
const titles: Record<AssetKind, string> = { multipage: '多頁訊息', survey: '問卷調查', 'advanced-video': '進階影片訊息' };
const manuals: Record<AssetKind, string> = {
  multipage: 'https://tw.linebiz.com/manual/line-official-account/20200515elearning05/',
  survey: 'https://tw.linebiz.com/faq/oa-operation/oa-operation24/',
  'advanced-video': 'https://tw.linebiz.com/manual/line-official-account/oa-manager-videomsg/',
};
const newPage = (): MultiPageAsset['pages'][number] => ({
  title: '', description: '', image: '', actionLabel: '', actionType: '文字', actionValue: '',
});
const newQuestion = (): SurveyAsset['questions'][number] => ({ id: crypto.randomUUID(), prompt: '', choices: ['', ''] });
const today = () => couponDate(new Date(), defaultCouponTimeZone);

export function DesktopMessageAssets({ kind, initialCreate = false }: { kind: AssetKind; initialCreate?: boolean }) {
  const assets = useAssets();
  const [selected, setSelected] = useState<string | null>(initialCreate ? '' : null);
  const [notice, setNotice] = useState('');
  const records = kind === 'multipage' ? assets.multiPageMessages : kind === 'survey' ? assets.surveys : assets.advancedVideos;
  const survey = assets.surveys.find(record => record.id === selected);
  const responses = survey ? readSurveyResponses()[survey.id] ?? [] : [];

  function saved(success: boolean) {
    if (!success) return false;
    setSelected(null);
    setNotice('已儲存，可在支援的訊息編輯器中選用。');
    return true;
  }

  return <section className="desktop-practice-content">
    <header className="desktop-practice-heading"><h1>{titles[kind]}</h1>
      <a href={manuals[kind]} target="_blank" rel="noreferrer">官方操作手冊</a>
    </header>
    {notice && <p role="status">{notice}</p>}
    {selected === null ? <>
      <div className="desktop-practice-actions"><button className="btn primary" type="button"
        onClick={() => { setNotice(''); setSelected(''); }}>建立{titles[kind]}</button></div>
      <section className="desktop-practice-card" aria-label={titles[kind] + '清單'}>
        {!records.length && <p>尚未建立{titles[kind]}。</p>}
        {records.map(record => <div className="desktop-practice-record" key={record.id}>
          <strong>{record.name}</strong><button className="btn" type="button"
            onClick={() => { setNotice(''); setSelected(record.id); }}>{kind === 'survey' ? '查看問卷' : '編輯'}</button>
        </div>)}
      </section>
    </> : <>
      <button className="btn desktop-practice-back" type="button" onClick={() => setSelected(null)}>返回清單</button>
      {kind === 'multipage' && <MultiPageEditor initial={assets.multiPageMessages.find(record => record.id === selected)}
        onSave={record => saved(updateAssets({ multiPageMessages: [...assets.multiPageMessages.filter(item => item.id !== record.id), record] }))} />}
      {kind === 'survey' && (survey ? <section className="desktop-practice-card">
        <p>問卷期間 {survey.start} 至 {survey.end} · 收到 {responses.length} 份練習答案</p>
        <SurveyPreview key={survey.id} asset={survey} preview />
        {responses.length > 0 && <button className="btn" type="button" onClick={() => downloadSurveyResults(survey, responses)}>下載練習答案 CSV</button>}
      </section> : <SurveyEditor onSave={record => saved(updateAssets({ surveys: [...assets.surveys, record] }))} />)}
      {kind === 'advanced-video' && <VideoEditor initial={assets.advancedVideos.find(record => record.id === selected)}
        onSave={record => saved(updateAssets({ advancedVideos: [...assets.advancedVideos.filter(item => item.id !== record.id), record] }))} />}
    </>}
  </section>;
}

function downloadSurveyResults(survey: SurveyAsset, responses: Record<string, string>[]) {
  const table = [survey.questions.map(question => question.prompt),
    ...responses.map(row => survey.questions.map(question => row[question.id] ?? ''))];
  const csvCell = (value: string) => '"' + (/^\s*[=+@-]/.test(value) ? "'" + value : value).replaceAll('"', '""') + '"';
  const url = URL.createObjectURL(new Blob(['\uFEFF', table.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '問卷練習答案.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function EditorFooter({ valid, error, label = '儲存' }: { valid: boolean; error: string; label?: string }) {
  return <footer className="desktop-practice-actions">
    {error && <p role="alert">{error}</p>}
    <button className="btn primary" type="submit" disabled={!valid}>{label}</button>
  </footer>;
}

function MultiPageEditor({ initial, onSave }: { initial?: MultiPageAsset; onSave: (asset: MultiPageAsset) => boolean }) {
  const assets = useAssets();
  const coupons = usableCoupons(assets);
  const [draft, setDraft] = useState<MultiPageAsset>(() => initial ?? { id: crypto.randomUUID(), name: '', format: '商品服務', pages: [newPage()] });
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  function updatePage(index: number, patch: Partial<MultiPageAsset['pages'][number]>) {
    setDraft(previous => ({ ...previous, pages: previous.pages.map((page, at) => index === at ? { ...page, ...patch } : page) }));
  }
  async function upload(index: number, file?: File) {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      updatePage(index, { image: await readImage(file, 2 * 1024 * 1024) });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : '圖片讀取失敗。');
    } finally {
      setUploading(false);
    }
  }
  const hasActionTarget = (page: MultiPageAsset['pages'][number]) => {
    if (!page.actionLabel.trim() && !page.actionValue.trim()) return true;
    if (!page.actionLabel.trim()) return false;
    switch (page.actionType) {
      case '網址': return isSafeMenuUri(page.actionValue.trim());
      case '優惠券': return coupons.some(coupon => coupon.id === page.actionValue);
      case '問卷調查': return assets.surveys.some(survey => survey.id === page.actionValue);
      case '集點卡': return Boolean(assets.reward?.published);
      case '文字': return Boolean(page.actionValue.trim());
    }
  };
  const valid = Boolean(draft.name.trim()) && draft.pages.every(page => page.title.trim() && page.image && hasActionTarget(page));

  return <form className="desktop-practice-form" onSubmit={event => {
    event.preventDefault();
    if (valid && !uploading && !onSave({ ...draft, name: draft.name.trim() })) setError('本機儲存空間不足。請減少圖片容量後再試。');
  }}>
    <section className="desktop-practice-card">
      <label>多頁訊息名稱<input required maxLength={60} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <label>頁面類型<select value={draft.format} onChange={event => setDraft({ ...draft, format: event.target.value as MultiPageAsset['format'] })}>
        {['商品服務', '地點', '人物', '影像'].map(value => <option key={value}>{value}</option>)}
      </select></label>
    </section>
    {draft.pages.map((page, index) => <fieldset className="desktop-practice-card" key={index}>
      <legend>頁面 {index + 1}</legend>
      <label>頁面標題<input required maxLength={20} value={page.title} onChange={event => updatePage(index, { title: event.target.value })} /></label>
      <label>頁面說明<textarea maxLength={60} value={page.description} onChange={event => updatePage(index, { description: event.target.value })} /></label>
      <label>頁面圖片（教學檔案最多 2 MB）<input type="file" accept="image/jpeg,image/png" disabled={uploading}
        onChange={event => void upload(index, event.target.files?.[0])} /></label>
      {page.image && <img className="desktop-asset-thumb" src={page.image} alt={'頁面 ' + (index + 1) + ' 圖片'} />}
      <label>動作標籤<input maxLength={15} value={page.actionLabel} onChange={event => updatePage(index, { actionLabel: event.target.value })} /></label>
      <label>動作類型<select value={page.actionType} onChange={event => updatePage(index, {
        actionType: event.target.value as MultiPageAsset['pages'][number]['actionType'], actionValue: '',
      })}>{multiPageActionTypes.map(type => <option key={type}>{type}</option>)}</select></label>
      {page.actionType === '集點卡' ? <p>{assets.reward?.published ? '將開啟已公開的集點卡。' : '請先建立並公開集點卡。'}</p>
        : page.actionType === '優惠券' || page.actionType === '問卷調查' ?
          <label>選擇{page.actionType}<select value={page.actionValue} onChange={event => updatePage(index, { actionValue: event.target.value })}>
            <option value="">請選擇</option>{(page.actionType === '優惠券' ? coupons : assets.surveys).map(record => <option key={record.id} value={record.id}>{record.name}</option>)}
          </select></label> : <label>{page.actionType === '文字' ? '傳送文字' : '開啟網址'}
            <input value={page.actionValue} maxLength={300} onChange={event => updatePage(index, { actionValue: event.target.value })} /></label>}
      {draft.pages.length > 1 && <button className="btn" type="button" disabled={uploading}
        onClick={() => setDraft({ ...draft, pages: draft.pages.filter((_, at) => at !== index) })}>移除頁面 {index + 1}</button>}
    </fieldset>)}
    <div className="desktop-practice-actions">
      <button className="btn" type="button" disabled={draft.pages.length >= 9 || uploading}
        onClick={() => setDraft({ ...draft, pages: [...draft.pages, newPage()] })}>新增頁面</button>
      <button className="btn" type="button" aria-expanded={preview} onClick={() => setPreview(value => !value)}>顧客預覽</button>
    </div>
    {preview && <section className="desktop-practice-card"><MultiPagePreview asset={draft} /></section>}
    <EditorFooter valid={valid && !uploading} error={error} />
  </form>;
}

function SurveyEditor({ onSave }: { onSave: (asset: SurveyAsset) => boolean }) {
  const coupons = usableCoupons(useAssets());
  const [draft, setDraft] = useState<SurveyAsset>(() => ({
    id: crypto.randomUUID(), name: '', description: '', start: today(), end: today(),
    friendsOnly: true, questions: [newQuestion()],
  }));
  const [error, setError] = useState('');
  const valid = Boolean(draft.name.trim() && draft.start && draft.end >= draft.start &&
    draft.questions.every(question => question.prompt.trim() && question.choices.every(choice => choice.trim()) &&
      new Set(question.choices.map(choice => choice.trim())).size === question.choices.length));
  function updateQuestion(id: string, patch: Partial<SurveyAsset['questions'][number]>) {
    setDraft(previous => ({ ...previous, questions: previous.questions.map(question => question.id === id ? { ...question, ...patch } : question) }));
  }
  return <form className="desktop-practice-form" onSubmit={event => {
    event.preventDefault();
    if (valid && !onSave({ ...draft, name: draft.name.trim(), questions: draft.questions.map(question => ({
      ...question, prompt: question.prompt.trim(), choices: question.choices.map(choice => choice.trim()),
    })) })) setError('問卷無法儲存，請稍後重試。');
  }}>
    <section className="desktop-practice-card">
      <label>問卷名稱<input required maxLength={60} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <label>問卷說明<textarea maxLength={500} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
      <div className="desktop-practice-fields">
        <label>開始日期<input type="date" required value={draft.start} onChange={event => setDraft({ ...draft, start: event.target.value })} /></label>
        <label>結束日期<input type="date" required min={draft.start} value={draft.end} onChange={event => setDraft({ ...draft, end: event.target.value })} /></label>
      </div>
      <label>填寫對象<select value={draft.friendsOnly ? 'friends' : 'all'}
        onChange={event => setDraft({ ...draft, friendsOnly: event.target.value === 'friends' })}>
        <option value="friends">限好友</option><option value="all">所有人</option></select></label>
      <label>填答優惠券<select value={draft.couponId ?? ''} onChange={event => setDraft({ ...draft, couponId: event.target.value })}>
        <option value="">不設定</option>{coupons.map(coupon => <option value={coupon.id} key={coupon.id}>{coupon.name}</option>)}
      </select></label>
    </section>
    {draft.questions.map((question, index) => <fieldset className="desktop-practice-card" key={question.id}>
      <legend>問題 {index + 1}</legend>
      <label>單選問題<input required maxLength={100} value={question.prompt} onChange={event => updateQuestion(question.id, { prompt: event.target.value })} /></label>
      {question.choices.map((choice, option) => <label key={option}>選項 {option + 1}<input required maxLength={60} value={choice}
        onChange={event => updateQuestion(question.id, { choices: question.choices.map((item, at) => at === option ? event.target.value : item) })} /></label>)}
      <div className="desktop-practice-actions">
        <button className="btn" type="button" disabled={question.choices.length >= 6}
          onClick={() => updateQuestion(question.id, { choices: [...question.choices, ''] })}>新增選項</button>
        <button className="btn" type="button" disabled={question.choices.length <= 2}
          onClick={() => updateQuestion(question.id, { choices: question.choices.slice(0, -1) })}>移除最後一個選項</button>
        {draft.questions.length > 1 && <button className="btn" type="button"
          onClick={() => setDraft({ ...draft, questions: draft.questions.filter(item => item.id !== question.id) })}>移除這個問題</button>}
      </div>
    </fieldset>)}
    <button className="btn" type="button" disabled={draft.questions.length >= 10}
      onClick={() => setDraft({ ...draft, questions: [...draft.questions, newQuestion()] })}>新增問題</button>
    <EditorFooter valid={valid} error={error} label="儲存並啟用問卷" />
  </form>;
}

function VideoEditor({ initial, onSave }: { initial?: AdvancedVideoAsset; onSave: (asset: AdvancedVideoAsset) => boolean }) {
  const [draft, setDraft] = useState<AdvancedVideoAsset>(() => initial ?? { id: crypto.randomUUID(), name: '', source: '', label: '', url: '' });
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const valid = Boolean(draft.name.trim() && draft.source && ((!draft.label && !draft.url) ||
    (draft.label.trim() && isSafeMenuUri(draft.url.trim()))));
  function upload(file?: File) {
    if (!file) return;
    setError('');
    if (file.type !== 'video/mp4' || file.size > 2 * 1024 * 1024) { setError('請選擇 2 MB 以內的 MP4 教學影片。'); return; }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = () => { setDraft(previous => ({ ...previous, source: String(reader.result) })); setUploading(false); };
    reader.onerror = () => { setError('無法讀取影片。'); setUploading(false); };
    reader.readAsDataURL(file);
  }
  return <form className="desktop-practice-form" onSubmit={event => {
    event.preventDefault();
    if (valid && !uploading && !onSave({ ...draft, name: draft.name.trim(), label: draft.label.trim(), url: draft.url.trim() })) {
      setError('本機儲存空間不足，請使用較小的影片。');
    }
  }}>
    <section className="desktop-practice-card">
      <label>影片標題<input required maxLength={60} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <label>上傳 MP4（教學檔案最多 2 MB）<input type="file" accept="video/mp4" disabled={uploading}
        onChange={event => upload(event.target.files?.[0])} /></label>
      <label>連結按鈕文字<input maxLength={20} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} /></label>
      <label>連結網址<input value={draft.url} onChange={event => setDraft({ ...draft, url: event.target.value })} /></label>
    </section>
    {draft.source && <section className="desktop-practice-card"><AdvancedVideoPreview asset={draft} /></section>}
    <EditorFooter valid={valid && !uploading} error={error} />
  </form>;
}
