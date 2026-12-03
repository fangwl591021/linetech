import { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Database,
  Grid2X2,
  Home,
  Image as ImageIcon,
  Info,
  Menu,
  MessageCircle,
  MousePointer2,
  Puzzle,
  RadioTower,
  Settings,
  Ticket,
  UserPlus,
  X
} from 'lucide-react';
import { readRichMenuImage, templates } from '../domain/templates';
import type { RichMenuTemplate } from '../domain/types';
import { mergeGeneratedActions, prepareGeneratorDesign, resolveMenuTemplate, type MenuGeneratorResult } from '../domain/menuGenerator';
import { MenuGenerator } from '../components/MenuGenerator';
import { presetIndustries, richMenuPresets } from './presets';
import { PresetEditor } from './PresetEditor';
import type { PresetEditorResult } from './PresetEditor';
import { MobileBroadcastSimulator } from './MobileBroadcastSimulator';
import { MobileFeaturePage } from './MobileFeaturePage';
import type { FeatureKey } from './MobileFeaturePage';
import {FriendGrowthPage, FriendGrowthPractice, type FriendTool} from './FriendGrowthPage';
import { MobileMenuStep, CustomerPractice, emptyMenu } from './MobileMenuPractice';
import { MobileMenuDownload } from './MobileMenuDownload';
import type { MobileMenuConfig } from './MobileMenuPractice';
import { MobileMenuList, MenuStatusBar, readMenuRecords, writeMenuRecords, menuState, type MenuRecord } from './MobileMenuList';
import { useAssets, usableCoupons } from './trainingAssets';
import { readWelcomeMessages, useTraining } from './trainingState';
import { LessonLauncher } from '../lessons/LessonLauncher';
import type { DesktopModule } from '../domain/desktopModules';

type MobilePage = 'home' | 'menu-list' | 'step1' | 'step2' | 'step3' | 'broadcast' | 'feature';
type SizeTab = 'compact' | 'large';

const homeItems = [
  { label: '群發訊息', icon: RadioTower, key: 'broadcast' },
  { label: '加入好友\n的歡迎訊息', icon: MessageCircle, key: 'welcome' },
  { label: '自動回應\n訊息', icon: MousePointer2, key: 'autoreply' },
  { label: '圖文訊息', icon: MessageCircle, key: 'richmessage' },
  { label: '多頁訊息', icon: ImageIcon, key: 'multipage' },
  { label: '優惠券', icon: Ticket, key: 'coupon' },
  { label: '集點卡', icon: CreditCard, key: 'stampcard' },
  { label: '增加好友人數', icon: UserPlus, key: 'addfriend' },
  { label: '商業簡介', icon: BriefcaseBusiness, key: 'businessProfile' },
  { label: '圖文選單', icon: Grid2X2, key: 'rich-menu' },
  { label: 'LINE Touch', icon: MousePointer2, key: 'lineTouch' },
  { label: '帳務專區', icon: Database, key: 'billing' },
  { label: '最新資訊', icon: Info, key: 'latest' },
  { label: '設定', icon: Settings, key: 'settings' },
  { label: 'Help', icon: CircleHelp, key: 'help' },
  { label: '擴充功能', icon: Puzzle, key: 'extensions' }
] as const;

const mobileLessonModules = new Set<DesktopModule>([
  'dashboard', 'chat', 'analytics', 'notifications', ...homeItems.map(item => item.key),
]);

function TemplateThumb({ template, selected, onClick }: { template: RichMenuTemplate; selected: boolean; onClick: () => void }) {
  return (
    <button className={`mobile-template-thumb ${selected ? 'selected' : ''}`} onClick={onClick}>
      <div className="mobile-template-canvas" style={{ aspectRatio: template.aspectRatio }}>
        {template.areas.map(area => (
          <span
            key={area.id}
            style={{ left: `${area.x * 100}%`, top: `${area.y * 100}%`, width: `${area.width * 100}%`, height: `${area.height * 100}%` }}
          />
        ))}
      </div>
      <small>{template.label.replace(/^.*・/, '')}</small>
    </button>
  );
}

function MobileHeader({ title, onBack, onMenu }: { title: string; onBack?: () => void; onMenu?: () => void }) {
  return (
    <div className="oa-mobile-header">
      {onBack ? <button className="mobile-back" aria-label="返回" onClick={onBack}><ChevronLeft size={28} /></button> : <button className="mobile-menu" aria-label="主選單" onClick={onMenu}><Menu size={24} /></button>}
      <strong>{title}</strong>
      <span className="mobile-header-spacer" />
    </div>
  );
}

interface MobileRichMenuSimulatorProps {
  initialBroadcastCouponId?: string;
  onExitInitialBroadcast?: () => void;
  onOpenDesktopMultiPage?: () => void;
}

export function MobileRichMenuSimulator({ initialBroadcastCouponId, onExitInitialBroadcast, onOpenDesktopMultiPage }: MobileRichMenuSimulatorProps) {
  const [page, setPage] = useState<MobilePage>(initialBroadcastCouponId ? 'broadcast' : 'home');
  const [broadcastCouponId, setBroadcastCouponId] = useState(initialBroadcastCouponId);
  const assets=useAssets();
  const training=useTraining();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [presetOpen, setPresetOpen] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [presetIndustry, setPresetIndustry] = useState('全部');
  const [pendingPresetId, setPendingPresetId] = useState<string | null>(null);
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [sizeTab, setSizeTab] = useState<SizeTab>('compact');
  const [menuRecords,setMenuRecords]=useState(readMenuRecords);
  const [menuTab,setMenuTab]=useState<'scheduled'|'pending'>('scheduled');
  const [editMenuId,setEditMenuId]=useState<string|null>(null);
  const [menuHelp,setMenuHelp]=useState(false);
  const [menuStatus,setMenuStatus]=useState('');
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [customTemplate, setCustomTemplate] = useState<RichMenuTemplate | undefined>();
  const [generatorDesign, setGeneratorDesign] = useState<unknown>();
  const [menuConfig,setMenuConfig]=useState<MobileMenuConfig>(()=>({...emptyMenu,actions:{}}));
  const [menuError,setMenuError]=useState('');
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [menuLabels, setMenuLabels] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [activeFeature, setActiveFeature] = useState<FeatureKey>('welcome');
  const [friendTool,setFriendTool]=useState<FriendTool|null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadVersion = useRef(0);
  const preparedGeneratorDesign = useMemo(() => generatorOpen ? prepareGeneratorDesign(
    generatorDesign, menuConfig.actions, menuConfig.barText, menuConfig.show ? 'show' : 'hide'
  ) : undefined, [generatorOpen, generatorDesign, menuConfig.actions, menuConfig.barText, menuConfig.show]);

  const banners = [
    ['官方帳號訊息費折抵方案', 'LINE 商家俱樂部會員獨享'],
    ['LINE Official Account', '最新功能與服務公告'],
    ['LINE Touch', 'NFC 輕觸即開啟服務']
  ] as const;

  const openFeature = (key: string, _label?: string) => {
    setDrawerOpen(false);
    setFriendTool(null);
    if (key === 'rich-menu') {
      setMenuTab('scheduled');setMenuHelp(false);setMenuError('');setMenuStatus('');
      setPage('menu-list');
      return;
    }
    if (key === 'broadcast') {
      setBroadcastCouponId(undefined);
      setPage('broadcast');
      return;
    }
    setActiveFeature(key as FeatureKey);
    setPage('feature');
  };

  function openCouponBroadcast(couponId: string) {
    setBroadcastCouponId(couponId);
    setPage('broadcast');
  }

  function leaveBroadcast() {
    if (broadcastCouponId === initialBroadcastCouponId && onExitInitialBroadcast) {
      onExitInitialBroadcast();
      return;
    }
    setPage(broadcastCouponId ? 'feature' : 'home');
    setBroadcastCouponId(undefined);
  }

  const selectedTemplate = useMemo(
    () => resolveMenuTemplate(templateId, customTemplate),
    [templateId, customTemplate]
  );

  const selectedPreset = useMemo(
    () => richMenuPresets.find(item => item.id === pendingPresetId) ?? null,
    [pendingPresetId]
  );

  const editingPreset = useMemo(
    () => richMenuPresets.find(item => item.id === editingPresetId) ?? null,
    [editingPresetId]
  );

  const visiblePresets = useMemo(
    () => richMenuPresets.filter(item => presetIndustry === '全部' || item.industry === presetIndustry),
    [presetIndustry]
  );

  const pickerTemplates = templates.filter(t => t.size === sizeTab);
  const canUpload = Boolean(selectedTemplate);
  const canNext = Boolean(selectedTemplate && imageDataUrl);
  const currentMenu=menuRecords.find(record=>menuState(record)==='current');
  const isMenuEditor=['step1','step2','step3'].includes(page);
  const isCouponLesson = page === 'feature' && activeFeature === 'coupon';
  const currentLesson = page === 'feature' ? activeFeature : page === 'broadcast' ? 'broadcast' : page === 'home' ? 'dashboard' : 'rich-menu';
  const shownTemplate=isMenuEditor?selectedTemplate:resolveMenuTemplate(currentMenu?.templateId,currentMenu?.customTemplate);
  const shownImage = shownTemplate ? (isMenuEditor ? imageDataUrl : currentMenu?.imageDataUrl ?? '') : '';
  const shownConfig=isMenuEditor?menuConfig:currentMenu?.config??emptyMenu;
  const needsOfficialLayout = Boolean(templateId && !selectedTemplate);

  const closeMenuOverlays=()=>{uploadVersion.current++;setPickerOpen(false);setPresetOpen(false);setGeneratorOpen(false);setEditingPresetId(null);setPendingPresetId(null);setPendingTemplateId(null);};
  const createMenu=()=>{closeMenuOverlays();setEditMenuId(null);setTemplateId(null);setCustomTemplate(undefined);setGeneratorDesign(undefined);setImageDataUrl('');setImageName('');setMenuLabels([]);setMenuConfig({...emptyMenu,actions:{}});setDone(false);setMenuError('');setMenuStatus('');setPage('step1');};
  const editMenu=(record:MenuRecord)=>{closeMenuOverlays();setEditMenuId(record.id);setTemplateId(record.templateId);setCustomTemplate(record.customTemplate);setGeneratorDesign(record.generatorDesign);setImageDataUrl(record.imageDataUrl);setImageName(record.imageName);setMenuLabels(record.labels??[]);setMenuConfig({...record.config,actions:{...record.config.actions}});setDone(false);setMenuError('');setMenuStatus('');setPage('step1');};
  const persistMenu=(draft:boolean)=>{
    if(!selectedTemplate||!imageDataUrl)return;
    const record:MenuRecord={id:editMenuId??(Date.now()+'-'+Math.random().toString(36).slice(2)),draft,templateId:selectedTemplate.id,customTemplate,generatorDesign,imageDataUrl,imageName,labels:menuLabels,config:menuConfig};
    const next=[record,...menuRecords.filter(x=>x.id!==record.id)];
    if(!writeMenuRecords(next)){setMenuError('本機儲存失敗，請縮小圖片或清理空間');return;}
    setMenuRecords(next);setEditMenuId(record.id);setDone(!draft);setMenuError('');setMenuStatus(draft?'本機草稿已儲存，可於待設定重新開啟。':'圖文選單已儲存於本機，未發布至 LINE。');
    setMenuTab(menuState(record)==='pending'?'pending':'scheduled');closeMenuOverlays();setPage('menu-list');
  };

  const openPicker = () => {
    setPendingTemplateId(selectedTemplate?.id ?? null);
    setSizeTab(selectedTemplate?.size ?? 'compact');
    setPickerOpen(true);
  };

  const applyTemplate = () => {
    if (!pendingTemplateId) return;
    if(selectedTemplate?.id!==pendingTemplateId){
      uploadVersion.current++;
      setMenuConfig(v=>({...v,actions:{}}));
      setTemplateId(pendingTemplateId);
      setCustomTemplate(undefined);
      setGeneratorDesign(undefined);
      setImageDataUrl('');
      setImageName('');
      setMenuLabels([]);
      setDone(false);
    }
    setMenuError('');
    setPickerOpen(false);
  };

  const onUpload = async (file?: File) => {
    if (!file || !selectedTemplate) return;
    const request = ++uploadVersion.current;
    setMenuError('');
    try {
      const url = await readRichMenuImage(file, selectedTemplate.size);
      if (request !== uploadVersion.current) return;
      setImageDataUrl(url);
      setImageName(file.name);
      setGeneratorDesign(undefined);
      setMenuLabels([]);
      setDone(false);
    } catch (error) {
      if (request === uploadVersion.current) setMenuError(error instanceof Error ? error.message : '圖片無法讀取。');
    }
  };

  const openPresetLibrary = () => {
    setPendingPresetId(null);
    setEditingPresetId(null);
    setPresetIndustry('全部');
    setPresetOpen(true);
  };

  const openPresetEditor = () => {
    if (!selectedPreset) return;
    setEditingPresetId(selectedPreset.id);
  };

  const applyEditedPreset = (result: PresetEditorResult) => {
    if (!editingPreset) return;
    uploadVersion.current++;
    setTemplateId(editingPreset.templateId);
    setCustomTemplate(undefined);
    setGeneratorDesign(undefined);
    setMenuConfig(v=>({...v,actions:{}}));
    setImageDataUrl(result.imageDataUrl);
    setImageName(`Linetech 自訂範本｜${result.brandName}`);
    setMenuLabels(result.labels);
    setDone(false);
    setMenuError('');
    setEditingPresetId(null);
    setPresetOpen(false);
    setPendingPresetId(null);
  };

  const applyGeneratedMenu = (result: MenuGeneratorResult) => {
    uploadVersion.current++;
    setTemplateId(result.template.id);
    setCustomTemplate(undefined);
    setGeneratorDesign(result.design);
    setImageDataUrl(result.imageDataUrl);
    setImageName(result.imageName);
    setMenuLabels(result.labels);
    setMenuConfig(current=>{
      const mergedActions = mergeGeneratedActions(result, current.actions, preparedGeneratorDesign);
      return {
        ...current,
        barText:result.chatBarText,
        show:result.initialDisplay==='show',
        actions:Object.fromEntries(result.template.areas.map((area,index)=>[
          area.id,
          {...mergedActions[area.id],label:mergedActions[area.id].label??result.labels[index]??`功能 ${area.id}`}
        ]))
      };
    });
    setDone(false);
    setMenuError('');
    setGeneratorOpen(false);
  };

  const reset = () => {
    uploadVersion.current++;
    setPage('home');
    setBroadcastCouponId(undefined);
    setMenuConfig({...emptyMenu,actions:{}});setMenuError('');setMenuStatus('');setMenuHelp(false);setEditMenuId(null);
    setPickerOpen(false);
    setPresetOpen(false);
    setGeneratorOpen(false);
    setPresetIndustry('全部');
    setPendingPresetId(null);
    setEditingPresetId(null);
    setTemplateId(null);
    setCustomTemplate(undefined);
    setGeneratorDesign(undefined);
    setPendingTemplateId(null);
    setImageDataUrl('');
    setImageName('');
    setMenuLabels([]);
    setDone(false);
    setDrawerOpen(false);
    setBannerIndex(0);
  };

  return (
    <div className="mobile-training-stage">
      <div className="mobile-training-head">
        <div>
          <strong>手機版 LINEOA建置模擬器</strong>
          <span>LINE OA Training ・ Build 2026.11.25-RC7.3</span>
        </div>
        <div className="mobile-lesson-controls">
          <LessonLauncher current={currentLesson} mode="mobile" available={mobileLessonModules}
            onPractice={module => module === 'dashboard' ? setPage('home') : openFeature(module)} />
          <button onClick={reset}>重新開始</button>
        </div>
      </div>

      <div className="mobile-training-layout">
        <section className={"oa-mobile-device"+(page==="feature"&&activeFeature==="addfriend"?" friend-device":['menu-list','step1','step2','step3'].includes(page)?" menu-device":"")} aria-label="LINE Official Account 手機版模擬器">
          {page === 'home' && (
            <div className="oa-mobile-screen mobile-home-screen">
              <MobileHeader title="主頁" onMenu={() => setDrawerOpen(true)} />
              <div className="mobile-home-scroll">
              <button className="mobile-account-card mobile-account-button" onClick={() => openFeature('businessProfile', '商業簡介')}>
                <div className="mobile-account-avatar">K</div>
                <div className="mobile-account-copy"><strong>康立全球智能系統</strong><span>@k-linkintelligent</span></div>
                <ChevronRight className="mobile-row-chevron" />
              </button>
              <button className="mobile-stat-row mobile-stat-button" onClick={() => openFeature('addfriend', '增加好友人數')}><span>目標好友數</span><strong>12</strong><ChevronRight /></button>
              <button className="mobile-stat-row mobile-stat-button" onClick={() => openFeature('billing', '帳務專區')}><span>免費訊息則數</span><strong>9 <small>/ 200</small></strong><ChevronRight /></button>
              <button className="mobile-broadcast-btn" onClick={() => openFeature('broadcast', '群發訊息')}>傳送群發訊息</button>
              <button className="mobile-progress-row mobile-progress-button" onClick={() => openFeature('addfriend', '增加好友人數')}>
                <div className="mobile-progress-ring">◎</div>
                <div><strong>接著有效率地增加好友人數吧！</strong><span>還剩4個步驟</span></div>
                <ChevronRight />
              </button>
              <div className="mobile-home-grid">
                {homeItems.map(item => {
                  const Icon = item.icon;
                  return (
                    <button key={item.label} onClick={() => openFeature(item.key, item.label.replace('\n',''))}>
                      <Icon size={34} strokeWidth={2.2} />
                      <span>{item.label.split('\n').map((line, i) => <span key={`${line}-${i}`}>{line}</span>)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mobile-home-banner">
                <button className="banner-arrow" onClick={() => setBannerIndex(i => (i + banners.length - 1) % banners.length)}>‹</button>
                <button className="banner-copy" onClick={() => openFeature(bannerIndex === 2 ? 'lineTouch' : 'latest', bannerIndex === 2 ? 'LINE Touch' : '最新資訊')}>
                  <strong>{banners[bannerIndex][0]}</strong>
                  <span>{banners[bannerIndex][1]}</span>
                </button>
                <div className="banner-people">👩🏻‍💼💬👩🏻‍💼</div>
                <button className="banner-arrow" onClick={() => setBannerIndex(i => (i + 1) % banners.length)}>›</button>
              </div>
              </div>
              <div className="mobile-bottom-tabs current-four">
                <button className="active" aria-label="主頁" onClick={() => setPage('home')}><Home /></button>
                <button className="badge-tab" aria-label="聊天" onClick={() => openFeature('chat', '聊天')}><MessageCircle /><b aria-hidden="true">99+</b></button>
                <button aria-label="分析" onClick={() => openFeature('analytics', '分析')}><BarChart3 /></button>
                <button aria-label="通知" onClick={() => openFeature('notifications', '通知')}><Bell /></button>
              </div>
              {drawerOpen && (
                <div className="mobile-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
                  <div className="mobile-side-drawer" onClick={e => e.stopPropagation()}>
                    <div className="drawer-account"><div className="mobile-account-avatar">K</div><div><strong>康立全球智能系統</strong><span>@k-linkintelligent</span></div></div>
                    <button onClick={() => openFeature('businessProfile','商業簡介')}>商業簡介</button>
                    <button onClick={() => openFeature('settings','設定')}>設定</button>
                    <button onClick={() => openFeature('billing','帳務專區')}>帳務專區</button>
                    <button onClick={() => openFeature('help','Help')}>Help</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {page === 'broadcast' && (
            <MobileBroadcastSimulator initialCouponId={broadcastCouponId} onBack={leaveBroadcast} />
          )}

          {page === 'feature' && (
            activeFeature==='addfriend'?<FriendGrowthPage tool={friendTool} onSelect={setFriendTool} onBack={()=>{setFriendTool(null);setPage('home');}}/>:<MobileFeaturePage
              feature={activeFeature}
              onBack={() => setPage('home')}
              onOpenRichMenu={() => openFeature('rich-menu')}
              onOpenBroadcast={openCouponBroadcast}
              onOpenDesktopMultiPage={onOpenDesktopMultiPage}
              onOpenFeature={feature => openFeature(feature)}
            />
          )}

          {page==='menu-list'&&<MobileMenuList records={menuRecords} tab={menuTab} onTab={setMenuTab} onCreate={createMenu} onEdit={editMenu} onBack={()=>setPage('home')} onHelp={()=>setMenuHelp(v=>!v)}/>}

          {page === 'step1' && (
            <div className="oa-mobile-screen mobile-simple-page menu-step1-screen">
              <MenuStatusBar/>
              <div className="oa-mobile-header menu-tw-header"><button aria-label="返回" className="mobile-back" onClick={()=>{closeMenuOverlays();setPage('menu-list');}}><ChevronLeft size={28}/></button><strong>內容設定（1/3）</strong><span/></div>
              <div className="menu-step1-body">
              <div className="mobile-step1-preview">
                {!selectedTemplate ? (
                  <span>請選擇版型並上傳背景圖片。</span>
                ) : (
                  <div className="mobile-selected-preview" style={{ aspectRatio: selectedTemplate.aspectRatio }}>
                    {imageDataUrl && <img src={imageDataUrl} alt="圖文選單背景" />}
                    {selectedTemplate.areas.map(area => (
                      <span
                        className="mobile-area-label"
                        key={area.id}
                        style={{ left: `${area.x * 100}%`, top: `${area.y * 100}%`, width: `${area.width * 100}%`, height: `${area.height * 100}%` }}
                      >{area.id}</span>
                    ))}
                    {!imageDataUrl && <em>請選擇版型並上傳背景圖片。</em>}
                  </div>
                )}
              </div>
              <div className="mobile-step1-controls">
                <button className="mobile-outline-green" onClick={openPicker}>選擇版型</button>
                <button className="mobile-outline-green" disabled={!canUpload} onClick={() => fileRef.current?.click()}>上傳圖片</button>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={e => {
                  void onUpload(e.currentTarget.files?.[0]);
                  e.currentTarget.value = '';
                }} />
                <ul>
                  <li>檔案格式：JPG、JPEG、PNG</li>
                  <li>檔案容量：1 MB 以內</li>
                  <li>圖片尺寸（大）：2500px × 1686px</li>
                  <li>圖片尺寸（小）：2500px × 843px</li>
                </ul>
                <button className="mobile-preset-btn" disabled={!canUpload} onClick={openPresetLibrary}>選擇預設圖片</button>
                {selectedTemplate && imageDataUrl && <MobileMenuDownload imageDataUrl={imageDataUrl}
                  filename={menuConfig.title.trim() || imageName} size={selectedTemplate.size} />}
                {menuError&&<p role="alert" className="menu-practice-error">{menuError}</p>}
              </div>
              </div>
              <div className="mobile-next-area">
                <button disabled={!canNext} onClick={() => {setDone(false);setPage('step2');}}>下一步</button>
              </div>
            </div>
          )}

          {(page==='step2'||page==='step3')&&selectedTemplate&&<MobileMenuStep step={page==='step2'?2:3} template={selectedTemplate} image={imageDataUrl} imageName={imageName} config={menuConfig} onChange={v=>{setMenuConfig(v);setDone(false);}} onBack={()=>setPage(page==='step3'?'step2':'step1')} done={done} onNext={()=>{if(page==='step2'){setPage('step3');return;}persistMenu(false);}}/>}
          {pickerOpen && (
            <div className="mobile-picker-overlay">
              <div className="mobile-picker-sheet">
                <div className="mobile-picker-head"><strong>選擇版型</strong><button onClick={() => setPickerOpen(false)}><X size={25} /></button></div>
                <div className="mobile-picker-tabs">
                  <button className={sizeTab === 'compact' ? 'active' : ''} onClick={() => { setSizeTab('compact'); setPendingTemplateId(null); }}>小</button>
                  <button className={sizeTab === 'large' ? 'active' : ''} onClick={() => { setSizeTab('large'); setPendingTemplateId(null); }}>大</button>
                </div>
                <p>{sizeTab === 'compact' ? '適合顯示版面較小或項目較少的圖文選單。' : '適合顯示版面較大或項目較多的圖文選單。'}</p>
                <div className="mobile-template-grid">
                  {pickerTemplates.map(template => (
                    <TemplateThumb key={template.id} template={template} selected={pendingTemplateId === template.id} onClick={() => setPendingTemplateId(template.id)} />
                  ))}
                </div>
                <div className="mobile-picker-actions">
                  <button className="select" disabled={!pendingTemplateId} onClick={applyTemplate}>選擇</button>
                  <button className="cancel" onClick={() => setPickerOpen(false)}>取消</button>
                </div>
              </div>
            </div>
          )}

          {presetOpen && (
            <div className="mobile-picker-overlay linetech-library-overlay">
              <div className="linetech-library-sheet">
                <div className="linetech-library-head">
                  <div><strong>Linetech 範本庫</strong><span>原創 LINE Rich Menu 圖庫</span></div>
                  <button onClick={() => setPresetOpen(false)}><X size={25} /></button>
                </div>
                <div className="linetech-library-banner">此區為 Linetech 教學擴充功能，非 LINE 官方內建圖庫。範本為原創可編輯設計。</div>
                <div className="linetech-library-filters">
                  {presetIndustries.map(industry => (
                    <button key={industry} className={presetIndustry === industry ? 'active' : ''} onClick={() => { setPresetIndustry(industry); setPendingPresetId(null); }}>{industry}</button>
                  ))}
                </div>
                <div className="linetech-preset-grid">
                  {visiblePresets.map(preset => (
                    <button key={preset.id} className={`linetech-preset-card ${pendingPresetId === preset.id ? 'selected' : ''}`} onClick={() => setPendingPresetId(preset.id)}>
                      <div className="linetech-preset-image" style={{ aspectRatio: preset.size === 'large' ? 2500 / 1686 : 2500 / 843 }}>
                        <img src={preset.imageDataUrl} alt={preset.name} />
                      </div>
                      <div className="linetech-preset-copy">
                        <strong>{preset.name}</strong>
                        <span>{preset.industry}・{preset.purpose}</span>
                        <small>{preset.style}｜{preset.size === 'large' ? '大版型' : '小版型'}</small>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="linetech-library-actions">
                  <button className="apply" disabled={!selectedPreset} onClick={openPresetEditor}>編輯並套用</button>
                  <button className="cancel" onClick={() => setPresetOpen(false)}>取消</button>
                </div>
              </div>
            </div>
          )}

          {editingPreset && (
            <PresetEditor
              key={editingPreset.id}
              preset={editingPreset}
              onBack={() => setEditingPresetId(null)}
              onApply={applyEditedPreset}
            />
          )}
        </section>

        <aside className="mobile-teaching-panel" aria-label="教學輔助區" tabIndex={0}>
          <span className="teacher-only">教學輔助區・非 LINE 官方畫面</span>
          {isCouponLesson ? <><h2>優惠券｜操作與測試</h2>
            <p>先建立優惠券，再到圖文選單或群發訊息選用。列表中的「預覽」可練習顧客領券及核銷。</p>
            <a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-coupon/" target="_blank" rel="noreferrer">LINE 官方優惠券手冊</a>
          </> :page==='feature'&&activeFeature==='addfriend'?<FriendGrowthPractice tool={friendTool} onSelect={setFriendTool} onCoupon={()=>openFeature('coupon')}/>:page==='feature'&&activeFeature==='autoreply'?<><h2>自動回應訊息｜操作與測試</h2><p>建立回應後，可指定生效日期或每日時段，並依序加入最多五則訊息。啟用後可在顧客聊天室測試。</p><div className="mobile-teaching-note"><strong>目前回應設定</strong><span>全域自動回應：{training.autoEnabled?'開啟':'關閉'}・已啟用規則：{training.rules.filter(r=>r.enabled).length} 筆</span>{training.rules.filter(r=>r.enabled).map(r=><span key={r.id}>{r.title||r.keyword||'自動回應'}：{(r.keywords??(r.keyword?[r.keyword]:[])).join('、')||'未登錄關鍵字'}</span>)}</div><a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-autoreply/" target="_blank" rel="noreferrer">LINE 官方操作手冊</a><details className="auto-reference"><summary>畫面依據與驗證範圍</summary><p>列表、建立、指定日期或時間與訊息類型選單依台灣 iOS 實機畫面調整。訊息內容可在本機預覽與練習。</p><a href="https://www.lycbiz.com/jp/manual/OfficialAccountManager/Auto-response-messages/" target="_blank" rel="noreferrer">日本官方手冊</a><a href="https://tw.linebiz.com/skill/courses/oafeature/line-oa-auto-reply/" target="_blank" rel="noreferrer">台灣官方課程</a></details></>:page==='feature'&&activeFeature==='welcome'?<><h2>加入好友的歡迎訊息｜測試</h2><p>儲存並啟用後，可在顧客聊天室模擬首次加入或解除封鎖。</p></>:page==='menu-list'||page==='step1'||page==='step2'||page==='step3'?<><h2>手機版圖文選單｜操作與測試</h2><p>管理列表及內容設定（1/3）依 2026.11.25 台灣 iOS 實機截圖重製；後續設定頁仍為教學模擬。</p>
            <ol className="menu-training-steps">
              <li className="done"><b>1</b><div><strong>主頁</strong><span>點選「圖文選單」</span></div></li>
              <li className={page==='menu-list'?'active':'done'}><b>2</b><div><strong>圖文選單管理</strong><span>目前顯示的選單、已預約、待設定；點「建立」</span></div></li>
              <li className={selectedTemplate?'done':page==='step1'?'active':''}><b>3</b><div><strong>選擇版型</strong><span>小 5 種／大 7 種；亦可套用原創範本</span></div></li>
              <li className={imageDataUrl?'done':page==='step1'&&selectedTemplate?'active':''}><b>4</b><div><strong>建立圖片</strong><span>上傳圖片或編輯原創範本</span></div></li>
              <li className={page==='step2'?'active':page==='step3'?'done':''}><b>5</b><div><strong>設定熱區動作</strong><span>內容設定（2/3）</span></div></li>
              <li className={done?'done':page==='step3'?'active':''}><b>6</b><div><strong>完成基本設定</strong><span>內容設定（3/3）與本機儲存</span></div></li>
            </ol>
            {page==='menu-list'&&menuHelp&&<div className="mobile-teaching-note"><strong>目前顯示的選單</strong><span>本機教學依儲存的使用期間判斷目前顯示、已預約或待設定；待設定包含本機草稿及已過期選單。此分類為教學實作，非實機資料驗證。</span></div>}
            {page==='menu-list'&&menuStatus&&<p role="status">{menuStatus}</p>}
            {page==='step1'&&<div className="mobile-teaching-note"><strong>Linetech 原創範本・教學擴充</strong><span>可修改品牌、三種配色及每格文字，套用時同步帶入對應版型。「選擇預設圖片」在選版型後可使用，教學版以原創圖庫替代官方圖庫。實機列出 2500px 尺寸；教學版仍兼容既有 1200px、800px 尺寸。</span><button className="menu-library-shortcut" onClick={openPresetLibrary}>Linetech 原創範本庫</button></div>}
            {page==='step1'&&<div className="mobile-teaching-note"><strong>選單生成器・教學擴充</strong><span>使用 LINE OA 官方版型編輯圖片與動作，套用後會在對應位置顯示。</span><button className="menu-generator-shortcut" onClick={()=>setGeneratorOpen(true)}>選單生成器</button></div>}
            {page==='step1' && needsOfficialLayout && <p className="menu-practice-error" role="status">
              這份草稿使用舊版自訂熱區。{generatorDesign
                ? '請開啟「選單生成器」，重新套用官方版型後再預覽。'
                : '請選擇官方版型，再上傳與版型相符的圖片。'}
            </p>}
            {isMenuEditor&&canNext&&imageName&&<div className="mobile-teaching-note"><div className="mobile-file-status">已選擇：{imageName}</div>{menuLabels.length>0&&<div className="linetech-label-summary">選單文字：{menuLabels.join('・')}</div>}<button className="menu-library-shortcut" onClick={()=>persistMenu(true)}>儲存本機教學草稿</button></div>}</>:<><h2>教學控制台</h2>
          <p>首頁與群發入口依最新實機截圖；圖文選單後續步驟依官方規則建立，畫面仍待新版 App 核對。</p></>}
          {menuError&&<p role="alert" className="menu-practice-error">{menuError}</p>}
          {!isCouponLesson&&!(page==='feature'&&activeFeature==='addfriend')&&<CustomerPractice template={page==='feature'&&['autoreply','welcome'].includes(activeFeature)?null:shownTemplate} image={shownImage} config={shownConfig} context={page==='feature'&&activeFeature==='autoreply'?'reply':page==='feature'&&activeFeature==='welcome'?'welcome':page==='menu-list'||page==='step1'||page==='step2'||page==='step3'?'menu':'general'}/>}
          {page==='home'&&<><div className="mobile-teaching-note"><strong>跨功能練習</strong><span>先在歡迎訊息或自動回應儲存內容，再模擬加入好友或輸入關鍵字。圖文選單的文字動作也會觸發相同回應規則。</span></div>
          <div className="mobile-teaching-note"><strong>實作練習・素材與回應設定</strong><span>完成條件以已儲存的本機資料判斷，不以點過按鈕計算；此區非 LINE 官方功能。</span>
            <div className="training-checkpoints">
              <button onClick={()=>openFeature('welcome')}>{training.welcomeEnabled&&readWelcomeMessages(training).some(message=>message.value.trim())?'✓':'○'} 歡迎訊息已設定</button>
              <button onClick={()=>openFeature('autoreply')}>{training.autoEnabled&&training.rules.some(r=>r.enabled&&r.mode==='關鍵字'&&r.keyword.trim()&&r.reply.trim())?'✓':'○'} 建立關鍵字自動回應</button>
              <button onClick={()=>openFeature('coupon')}>{usableCoupons(assets).length?'✓':'○'} 建立可選用優惠券</button>
              <button onClick={()=>openFeature('richmessage')}>{assets.richMessages.length?'✓':'○'} 建立圖文訊息</button>
              <button onClick={()=>openFeature('stampcard')}>{assets.reward?.published?'✓':'○'} 公開模擬集點卡</button>
            </div>
          </div>
          <div className="mobile-teaching-note"><strong>官方操作資料・畫面核對</strong><span>首頁及群發入口依實機圖；圖文選單後續、優惠券、圖文訊息與集點卡依官方功能規則模擬，最新手機子頁仍待核對。</span><a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-sendmsg/" target="_blank" rel="noreferrer">訊息發送手冊</a><a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-richmenu/" target="_blank" rel="noreferrer">圖文選單手冊</a><a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-richmessage/" target="_blank" rel="noreferrer">圖文訊息版型</a><a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-coupon/" target="_blank" rel="noreferrer">優惠券手冊</a><a href="https://tw.linebiz.com/manual/line-official-account/oa-manager-stampcard/" target="_blank" rel="noreferrer">集點卡手冊</a></div></>}
        </aside>
      </div>
      {generatorOpen&&<MenuGenerator design={preparedGeneratorDesign} onClose={()=>setGeneratorOpen(false)} onApply={applyGeneratedMenu}/>}
    </div>
  );
}
