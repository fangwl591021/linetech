import { useMemo, useRef, useState } from 'react';
import { Download, Expand, List } from 'lucide-react';
import type { ActionType, RichMenuAction, RichMenuDraft, RichMenuTemplate } from '../domain/types';
import type { Coupon, RewardCard } from '../mobile/trainingAssets';
import { readRichMenuImage, templates } from '../domain/templates';
import { DesktopPresetLibrary } from './DesktopPresetLibrary';
import type { DesktopPresetResult } from './DesktopPresetLibrary';
import { MenuGenerator } from './MenuGenerator';
import { mergeGeneratedActions, prepareGeneratorDesign, type MenuGeneratorResult } from '../domain/menuGenerator';
import { downloadRichMenuImage } from '../domain/richMenuDownload';

interface Props {
  draft: RichMenuDraft;
  template: RichMenuTemplate;
  needsOfficialLayout: boolean;
  onChange: (draft: RichMenuDraft) => void;
  onOpenTemplate: () => void;
  onSave: (asDraft?: boolean) => void;
  onBack: () => void;
  coupons: Coupon[];
  reward: RewardCard | null;
  onOpenCoupons: () => void;
  onOpenRewards: () => void;
}

const actionLabels: Record<ActionType, string> = {
  none: '不設定',
  text: '文字',
  url: '網址',
  coupon: '優惠券',
  reward: '集點卡'
};

export function RichMenuEditor({ draft, template, needsOfficialLayout, onChange, onOpenTemplate, onSave, onBack, coupons, reward, onOpenCoupons, onOpenRewards }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const latestDraft = useRef(draft);
  const uploadVersion = useRef(0);
  latestDraft.current = draft;
  const [imageError, setImageError] = useState('');
  const [expanded, setExpanded] = useState<string>(template.areas[0]?.id ?? 'A');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [imageMenuOpen, setImageMenuOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<{ image: string; text: string; error?: boolean }>();
  const preparedGeneratorDesign = useMemo(() => generatorOpen ? prepareGeneratorDesign(
    draft.generatorDesign, draft.actions,
    draft.chatBarTextMode === 'custom' ? draft.chatBarText : '選單', draft.initialDisplay
  ) : undefined, [generatorOpen, draft.generatorDesign, draft.actions, draft.chatBarTextMode, draft.chatBarText, draft.initialDisplay]);

  const patch = <K extends keyof RichMenuDraft>(key: K, value: RichMenuDraft[K]) => onChange({ ...draft, [key]: value });

  const setAction = (id: string, type: ActionType, value = '', extras?: Pick<RichMenuAction,'couponId'|'label'>) => {
    onChange({
      ...draft,
      actions: {
        ...draft.actions,
        [id]: { id, type, value, ...extras }
      }
    });
  };

  const chooseImage = async (file?: File) => {
    if (!file || needsOfficialLayout) return;
    const request = ++uploadVersion.current;
    setImageError('');
    const isCurrent = () => request === uploadVersion.current &&
      latestDraft.current.templateId === draft.templateId && latestDraft.current.imageDataUrl === draft.imageDataUrl;
    try {
      const imageDataUrl = await readRichMenuImage(file, template.size);
      if (isCurrent()) onChange({ ...latestDraft.current, imageDataUrl, imageName: file.name, generatorDesign: undefined });
    } catch (error) {
      if (isCurrent()) setImageError(error instanceof Error ? error.message : '圖片無法讀取。');
    }
  };

  const applyPreset = (result: DesktopPresetResult) => {
    const nextTemplate = templates.find(item => item.id === result.preset.templateId) ?? template;
    const nextActions = Object.fromEntries(
      nextTemplate.areas.map(area => [
        area.id,
        draft.actions[area.id] ?? { id:area.id, type:'none' as const, value:'' }
      ])
    );
    setImageError('');
    setExpanded(nextTemplate.areas[0]?.id ?? 'A');
    onChange({
      ...draft,
      templateId: nextTemplate.id,
      customTemplate: undefined,
      generatorDesign: undefined,
      imageDataUrl: result.imageDataUrl,
      imageName: `Linetech 自訂範本｜${result.brandName}`,
      actions: nextActions
    });
    setLibraryOpen(false);
  };

  const applyGeneratedMenu = (result: MenuGeneratorResult) => {
    onChange({
      ...draft,
      templateId: result.template.id,
      customTemplate: undefined,
      generatorDesign: result.design,
      imageDataUrl: result.imageDataUrl,
      imageName: result.imageName,
      actions: mergeGeneratedActions(result, draft.actions, preparedGeneratorDesign),
      chatBarTextMode: 'custom',
      chatBarText: result.chatBarText,
      initialDisplay: result.initialDisplay
    });
    setImageError('');
    setExpanded(result.template.areas[0]?.id ?? 'A');
    setGeneratorOpen(false);
  };

  async function downloadImage() {
    if (downloading || needsOfficialLayout || !draft.imageDataUrl) return;
    const image = draft.imageDataUrl;
    setDownloading(true);
    setDownloadFeedback(undefined);
    try {
      const { bytes, filename } = await downloadRichMenuImage({
        imageDataUrl: image,
        filename: draft.title.trim() || draft.imageName,
        size: template.size,
      });
      setDownloadFeedback({ image, text: `已開始下載 ${filename}（${bytes.toLocaleString('zh-TW')} 位元組）` });
    } catch (error) {
      setDownloadFeedback({ image, text: error instanceof Error ? error.message : '圖片下載失敗，請再試一次。', error: true });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="workspace-content editor-page">
      <div className="page-title rich-title-row">
        <div><h1>圖文選單</h1><p>可建立或編輯用戶可用的選單，於聊天室中提供多種功能及各類資訊讓好友進行查詢。</p></div>
        <div className="rich-title-actions">
          {!needsOfficialLayout && draft.imageDataUrl && <button type="button" className="btn secondary rich-download-button"
            disabled={downloading} aria-busy={downloading} onClick={() => void downloadImage()}>
            <Download size={16} aria-hidden="true" />{downloading ? '正在準備圖片…' : '下載選單圖片'}
          </button>}
          <button className="btn primary" onClick={() => onSave()}>儲存</button>
        </div>
      </div>
      <div className="editor-toolbar">
        <button className="btn secondary" onClick={() => onSave(true)}>儲存草稿</button>
        {downloadFeedback?.image === draft.imageDataUrl && <span className={`rich-download-feedback${downloadFeedback.error ? ' has-error' : ''}`}
          role={downloadFeedback.error ? 'alert' : 'status'}>{downloadFeedback.text}</span>}
      </div>

      <section className="form-section">
        <h2>基本設定</h2>
        <div className="form-grid basic-grid">
          <label><span>標題</span><div className="input-with-count"><input maxLength={30} value={draft.title} onChange={e => patch('title', e.target.value)} placeholder="輸入標題"/><small>{draft.title.length}/30</small></div><em>標題為方便後台管理用，不會向用戶顯示。</em></label>
          <label><span>使用期間</span><div className="date-range"><input type="date" value={draft.startDate} onChange={e => patch('startDate', e.target.value)}/><input type="time" value={draft.startTime} onChange={e => patch('startTime', e.target.value)}/><b>～</b><input type="date" value={draft.endDate} onChange={e => patch('endDate', e.target.value)}/><input type="time" value={draft.endTime} onChange={e => patch('endTime', e.target.value)}/><button className="btn tiny" onClick={() => onChange({...draft,startDate:'',startTime:'',endDate:'',endTime:''})}>清除</button></div></label>
        </div>
      </section>

      <section className="form-section content-section">
        <div className="section-head"><h2>內容設定</h2><a className="btn secondary small" href="https://tw.linebiz.com/manual/line-official-account/oa-manager-richmenu/" target="_blank" rel="noreferrer">◉ 設計規範</a></div>
        <div className="content-layout">
          <div className="official-preview-wrap">
            <div className="preview-label">預覽 ⓘ</div>
            <div className="official-preview">
              <div className="preview-sky"><div className="preview-account"><span className="account-badge">K</span><span>Hello!</span></div></div>
              <div className="preview-menu" style={{ aspectRatio: template.aspectRatio }}>
                {!needsOfficialLayout && draft.imageDataUrl ? <img src={draft.imageDataUrl} alt="預覽"/> : <div className="preview-empty">請選擇版型並上傳背景圖片。</div>}
                {!needsOfficialLayout && template.areas.map(a => <div className="preview-area" key={a.id} style={{left:`${a.x*100}%`,top:`${a.y*100}%`,width:`${a.width*100}%`,height:`${a.height*100}%`}}>{draft.showFrame && <b>{a.id}</b>}</div>)}
              </div>
              <div className="preview-chatbar">▦ <span>{draft.chatBarTextMode === 'custom' && draft.chatBarText ? draft.chatBarText : '選單⌄'}</span></div>
            </div>
            <label className="switch-line"><span>顯示版型框線</span><input type="checkbox" checked={draft.showFrame} onChange={e=>patch('showFrame',e.target.checked)}/><i /></label>
          </div>

          <div className="settings-column">
            <div className="setting-row"><span>版型</span><button className="btn outline-green" onClick={onOpenTemplate}>{needsOfficialLayout ? '選擇' : '變更'}</button></div>
            <div className="setting-row image-setting-row">
              <span>圖片</span>
              <div className="image-setting-control">
                <button className="btn outline-green" onClick={() => setImageMenuOpen(v => !v)}>設定</button>
                {imageMenuOpen && (
                  <div className="image-setting-menu">
                    <button disabled={needsOfficialLayout} onClick={() => { setImageMenuOpen(false); fileRef.current?.click(); }}>上傳背景圖片</button>
                    <button onClick={() => { setImageMenuOpen(false); setImageError('「為每個區塊個別建立圖片」已納入新版官方流程；此教學模擬器將在下一階段補上完整編輯器。'); }}>為每個區塊個別建立圖片</button>
                    <button className="linetech-option" onClick={() => { setImageMenuOpen(false); setLibraryOpen(true); }}>Linetech 原創範本庫</button>
                  </div>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={e => {
                void chooseImage(e.currentTarget.files?.[0]);
                e.currentTarget.value = '';
              }}/>
              {!needsOfficialLayout && draft.imageName && <small className="file-name">{draft.imageName}</small>}
            </div>
            <div className="official-flow-note">目前官方網頁版流程：圖片「設定」可上傳背景圖，或「為每個區塊個別建立圖片」。Linetech 圖庫為額外教學擴充。</div>
            <div className="linetech-desktop-extension"><button className="btn linetech-library-btn" onClick={() => {setImageMenuOpen(false);setLibraryOpen(true);}}>Linetech 原創範本庫</button><button className="btn linetech-library-btn menu-generator-launch" onClick={() => {setImageMenuOpen(false);setGeneratorOpen(true);}}>選單生成器</button><div>教學擴充・編輯圖片、文字與點擊動作後直接套用</div></div>
            {needsOfficialLayout && <div className="error-box" role="status">
              這份草稿使用舊版自訂熱區。{draft.generatorDesign
                ? '請開啟「選單生成器」，重新套用官方版型後再預覽。'
                : '請選擇官方版型，再上傳與版型相符的圖片。'}
            </div>}
            {imageError && <div className="error-box" role="alert">{imageError}</div>}
            <div className="action-head"><span>動作</span><div>
              <button type="button" className="icon-btn" aria-label="收合所有動作" onClick={() => setExpanded('')}><List size={17}/></button>
              <button type="button" className="icon-btn" aria-label="展開所有動作" onClick={() => setExpanded('*')}><Expand size={17}/></button>
            </div></div>
            <div className="action-list">
              {!needsOfficialLayout && template.areas.map(area => {
                const action:RichMenuAction = draft.actions[area.id] ?? { id:area.id, type:'none', value:'' };
                const isOpen = expanded === area.id || expanded === '*';
                return <div className="action-card" key={area.id}>
                  <button type="button" className="action-card-head" aria-expanded={isOpen}
                    onClick={() => setExpanded(expanded === '*' || !isOpen ? area.id : '')}><span>⌄</span><b>{area.id}</b></button>
                  {isOpen && <div className="action-card-body">
                    <label><span>類型</span><select aria-label="類型" value={action.type} onChange={event => {
                      const type = event.target.value as ActionType;
                      setAction(area.id, type, type === 'reward' && reward?.published ? 'reward' : '');
                    }}>
                      <option value="none">選擇</option><option value="coupon">優惠券</option><option value="url">網址</option><option value="text">文字</option><option value="reward">集點卡</option>
                    </select></label>
                    {action.type === 'coupon' ? <>
                      <label><span>選擇優惠券</span>
                        <select aria-label="選擇優惠券" value={action.couponId ?? ''} onChange={event => {
                          const selected = coupons.find(coupon => coupon.id === event.target.value);
                          setAction(area.id, 'coupon', selected?.name ?? '', {
                            couponId:selected?.id,
                            label:action.label ?? selected?.name.slice(0, 20) ?? ''
                          });
                        }}>
                          <option value="">請選擇已建立的優惠券</option>
                          {action.couponId && !coupons.some(coupon => coupon.id === action.couponId) &&
                            <option value={action.couponId} disabled>{action.value || '原優惠券'}（目前無法選用）</option>}
                          {coupons.map(coupon => <option key={coupon.id} value={coupon.id}>{coupon.name}</option>)}
                        </select>
                      </label>
                      <label><span>動作標籤</span><input maxLength={20} value={action.label ?? ''}
                        onChange={event => setAction(area.id, 'coupon', action.value, {
                          couponId:action.couponId, label:event.target.value
                        })} /></label>
                      {!action.couponId && action.value && <p>舊草稿的優惠券名稱：{action.value}</p>}
                      <button type="button" className="btn secondary small" onClick={onOpenCoupons}>前往優惠券管理</button>
                    </> : action.type === 'reward' ? <>
                      <label><span>選擇集點卡</span><select value={action.value === 'reward' ? 'reward' : ''}
                        onChange={event => setAction(area.id, 'reward', event.target.value)}>
                        <option value="">請選擇已公開的集點卡</option>
                        {(reward?.published || action.value === 'reward') && <option value="reward" disabled={!reward?.published}>集點卡{reward?.published ? '（集滿 ' + reward.goal + ' 點）' : '（目前無法選用）'}</option>}
                      </select></label>
                      {action.value && action.value !== 'reward' && <p>舊草稿的集點卡名稱：{action.value}</p>}
                      <button type="button" className="btn secondary small" onClick={onOpenRewards}>前往集點卡管理</button>
                    </> : action.type !== 'none' && <label><span>{actionLabels[action.type]}</span><input value={action.value} onChange={e=>setAction(area.id,action.type,e.target.value)} placeholder={placeholderFor(action.type)} /></label>}
                  </div>}
                </div>;
              })}
            </div>

            <div className="display-settings">
              <h3>設定選單列</h3>
              <div className="radio-line"><span>選單列顯示文字 ⓘ</span><label><input type="radio" checked={draft.chatBarTextMode === 'menu'} onChange={()=>patch('chatBarTextMode','menu')}/> 選單</label><label><input type="radio" checked={draft.chatBarTextMode === 'custom'} onChange={()=>patch('chatBarTextMode','custom')}/> 自訂文字</label>{draft.chatBarTextMode === 'custom' && <input maxLength={14} value={draft.chatBarText} onChange={e=>patch('chatBarText',e.target.value)} placeholder="輸入自訂文字"/>}</div>
              <div className="radio-line"><span>預設顯示方式 ⓘ</span><label><input type="radio" checked={draft.initialDisplay === 'show'} onChange={()=>patch('initialDisplay','show')}/> 顯示</label><label><input type="radio" checked={draft.initialDisplay === 'hide'} onChange={()=>patch('initialDisplay','hide')}/> 隱藏</label></div>
            </div>
          </div>
        </div>
      </section>

      <div className="bottom-actions"><button className="btn secondary" onClick={() => onSave(true)}>儲存草稿</button><button className="btn primary" onClick={() => onSave()}>儲存</button></div>
      <button className="back-list" onClick={onBack}>‹ 返回一覽</button>

      {libraryOpen&&<DesktopPresetLibrary open={true} onClose={() => setLibraryOpen(false)} onApply={applyPreset} />}
      {generatorOpen&&<MenuGenerator design={preparedGeneratorDesign} onClose={() => setGeneratorOpen(false)} onApply={applyGeneratedMenu} />}
    </section>
  );
}

function placeholderFor(type: ActionType) {
  if (type === 'url') return 'https://example.com';
  if (type === 'text') return '輸入點擊後傳送的文字';
  if (type === 'reward') return '輸入模擬集點卡名稱';
  return '';
}
