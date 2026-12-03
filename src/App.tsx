import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { RichMenuLanding } from './components/RichMenuLanding';
import { RichMenuEditor } from './components/RichMenuEditor';
import { PhoneSimulator, practiceTextExchange, type PhonePracticeMessage } from './components/PhoneSimulator';
import { TemplateModal } from './components/TemplateModal';
import { CouponManager } from './components/CouponManager';
import type { CouponPracticeSession } from './components/CouponPreview';
import { defaultTemplate, templates } from './domain/templates';
import { isSafeMenuUri, resolveMenuTemplate } from './domain/menuGenerator';
import type { RichMenuDraft } from './domain/types';
import { isTopPage, type DesktopEntry, type DesktopModule, type DesktopTopPage } from './domain/desktopModules';
import { useAssets, usableCoupons } from './mobile/trainingAssets';
import { useTraining } from './mobile/trainingState';
import { LessonLauncher } from './lessons/LessonLauncher';

const STORAGE_KEY = 'linetech.richmenu.v01';
const DesktopAutoReply = lazy(() => import('./components/DesktopAutoReply'));
const DesktopWelcome = lazy(() => import('./components/DesktopWelcome'));
const DesktopWorkspace = lazy(() => import('./components/DesktopWorkspace'));
const DesktopHome = lazy(() => import('./components/DesktopHome').then(mod => ({ default: mod.DesktopHome })));

function localDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function createInitialDraft(): RichMenuDraft {
  return {
    title: '',
    startDate: localDate(0),
    startTime: '00:00',
    endDate: localDate(6),
    endTime: '23:59',
    templateId: defaultTemplate.id,
    imageDataUrl: '',
    imageName: '',
    actions: Object.fromEntries(defaultTemplate.areas.map(a => [a.id, { id: a.id, type: 'none', value: '' }])),
    chatBarTextMode: 'menu',
    chatBarText: '',
    initialDisplay: 'show',
    showFrame: true
  };
}

function loadDraft(): RichMenuDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const draft: RichMenuDraft = raw ? { ...createInitialDraft(), ...JSON.parse(raw) } : createInitialDraft();
    const template = resolveMenuTemplate(draft.templateId, draft.customTemplate);
    if (template) {
      draft.templateId = template.id;
      draft.customTemplate = undefined;
    }
    return draft;
  } catch {
    return createInitialDraft();
  }
}

export default function App({ onShareCoupon, initialModule }: { onShareCoupon: (couponId: string) => void; initialModule?: DesktopModule }) {
  const [module, setModule] = useState<DesktopModule>(initialModule ?? 'dashboard');
  const [entry, setEntry] = useState<DesktopEntry>();
  const [page, setPage] = useState<'landing'|'editor'>('landing');
  const [draft, setDraft] = useState<RichMenuDraft>(() => loadDraft());
  const [templateOpen, setTemplateOpen] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] = useState(draft.templateId);
  const [teachingMode, setTeachingMode] = useState(true);
  const [messages, setMessages] = useState<PhonePracticeMessage[]>([]);
  const [webView, setWebView] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(draft.initialDisplay === 'show');
  const [toast, setToast] = useState('');
  const [couponId, setCouponId] = useState<string | null>(null);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [couponSessions, setCouponSessions] = useState<Record<string, CouponPracticeSession>>({});
  const assets = useAssets();
  const training = useTraining();
  const coupons = usableCoupons(assets);
  const openedCoupon = assets.coupons.find(coupon => coupon.id === couponId && coupon.status === 'saved');

  function navigate(next: DesktopModule, nextEntry?: DesktopEntry) {
    setModule(next);
    setEntry(nextEntry);
    if (next === 'rich-menu' && nextEntry === 'create') setPage('editor');
    setCouponId(null);
    setRewardOpen(false);
    window.scrollTo(0, 0);
  }

  function navigateTop(next: DesktopTopPage) {
    if (next === 'home') {
      setPage('landing');
      navigate('dashboard');
    } else {
      navigate(next);
    }
  }

  const template = useMemo(() => resolveMenuTemplate(draft.templateId, draft.customTemplate), [draft.templateId, draft.customTemplate]);

  useEffect(() => {
    setMenuOpen(draft.initialDisplay === 'show');
  }, [draft.initialDisplay]);

  useEffect(() => {
    if (initialModule) {
      setModule(initialModule);
      setEntry(undefined);
      setCouponId(null);
    }
  }, [initialModule]);

  function sendPracticeText(value: string) {
    setNotice(null);
    setMessages(previous => [...previous, ...practiceTextExchange(value, training)]);
  }

  const save = (asDraft = false) => {
    const invalidCoupon = !asDraft && template?.areas.find(area => {
      const action = draft.actions[area.id];
      if (action?.type !== 'coupon') return false;
      if (!action.couponId) return !action.value.trim();
      return !action.label?.trim() || !coupons.some(coupon => coupon.id === action.couponId);
    });
    if (invalidCoupon) {
      setToast(`請為區域 ${invalidCoupon.id} 選擇可用的優惠券並填寫動作標籤。`);
      window.setTimeout(() => setToast(''), 3500);
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      setToast('已儲存於本機瀏覽器');
      window.setTimeout(() => setToast(''), 2200);
    } catch {
      setToast('儲存失敗：圖片可能過大，請更換較小圖片');
      window.setTimeout(() => setToast(''), 3500);
    }
  };

  const applyTemplate = () => {
    const next = templates.find(t => t.id === pendingTemplateId);
    setTemplateOpen(false);
    if (!next || next.id === template?.id) return;
    const nextActions = Object.fromEntries(next.areas.map(a => [a.id, draft.actions[a.id] ?? { id: a.id, type: 'none', value: '' }]));
    setDraft({ ...draft, templateId: next.id, customTemplate: undefined, generatorDesign: undefined, actions: nextActions, imageDataUrl: '', imageName: '' });
  };

  const simulateAction = (areaId: string) => {
    const action = draft.actions[areaId];
    setNotice(null);
    setWebView(null);
    setCouponId(null);
    setRewardOpen(false);
    if (!action || action.type === 'none') {
      setNotice(`區域 ${areaId} 尚未設定動作`);
      return;
    }
    if (action.type === 'text') {
      if (!action.value.trim()) { setNotice(`區域 ${areaId} 的文字內容尚未填寫`); return; }
      sendPracticeText(action.value);
      return;
    }
    if (action.type === 'url') {
      if (!action.value.trim()) { setNotice(`區域 ${areaId} 的網址尚未填寫`); return; }
      if (!isSafeMenuUri(action.value.trim())) { setNotice('請設定有效的網址或電話連結。'); return; }
      setWebView(action.value.trim());
      return;
    }
    if (action.type === 'coupon') {
      if (action.couponId) {
        if (assets.coupons.some(coupon => coupon.id === action.couponId && coupon.status === 'saved')) {
          setCouponId(action.couponId);
        } else {
          setNotice('找不到已建立的優惠券');
        }
      } else {
        setNotice(action.value ? `優惠券：${action.value}（舊稿模擬）` : '請先選擇已建立的優惠券');
      }
      return;
    }
    if (action.type === 'reward') {
      if (action.value === 'reward' && assets.reward?.published) {
        setRewardOpen(true);
        return;
      }
      setNotice(`集點卡：${action.value || '尚未命名的集點卡'}（模擬）`);
    }
  };

  return (
    <div className="app-shell">
      <TopBar page={isTopPage(module) ? module : 'home'} onNavigate={navigateTop}
        lesson={<LessonLauncher current={module} mode="desktop" onPractice={page => navigate(page)} />} />
      <div className="body-shell">
        <Sidebar active={module} onNavigate={navigate} />
        <main className="main-stage">
          <div className="oa-workspace">
            {module === 'dashboard' ? <Suspense fallback={<p className="workspace-content" role="status">載入主頁…</p>}>
              <DesktopHome onNavigate={navigate} />
            </Suspense> : module === 'autoreply' || module === 'welcome' ? <Suspense fallback={<p className="workspace-content" role="status">載入訊息設定…</p>}>
              {module === 'welcome' ? <DesktopWelcome /> : <DesktopAutoReply />}
            </Suspense> : module === 'coupon' ? <CouponManager
              key={entry ?? 'list'}
              mode="desktop"
              initialCreate={entry === 'create'}
              onBack={() => navigate('rich-menu')}
              onOpenRichMenu={() => navigate('rich-menu', 'create')}
              onOpenBroadcast={onShareCoupon}
            /> : module !== 'rich-menu' ? (
              <Suspense fallback={<p className="workspace-content" role="status">載入教學功能…</p>}>
                <DesktopWorkspace key={module + ':' + (entry ?? 'list')} kind={module} onNavigate={navigate}
                  initialCreate={entry === 'create'} onBack={() => navigateTop('home')} />
              </Suspense>
            ) : page === 'landing' ? (
              <RichMenuLanding onCreate={() => setPage('editor')} />
            ) : (
              <RichMenuEditor
                draft={draft}
                template={template ?? defaultTemplate}
                needsOfficialLayout={!template}
                onChange={setDraft}
                onOpenTemplate={() => { setPendingTemplateId(draft.templateId); setTemplateOpen(true); }}
                onSave={save}
                onBack={() => setPage('landing')}
                coupons={coupons}
                reward={assets.reward}
                onOpenCoupons={() => navigate('coupon')}
                onOpenRewards={() => navigate('stampcard')}
              />
            )}
          </div>
          {module === 'rich-menu' && <PhoneSimulator
            draft={draft}
            template={template}
            teachingMode={teachingMode}
            onToggleTeaching={() => setTeachingMode(v => !v)}
            onAreaClick={simulateAction}
            messages={messages}
            onSendMessage={sendPracticeText}
            onOpenCoupon={setCouponId}
            rewardOpen={rewardOpen}
            onCloseReward={() => setRewardOpen(false)}
            webView={webView}
            notice={notice}
            onCloseWebView={() => setWebView(null)}
            onToggleMenu={() => setMenuOpen(v => !v)}
            menuOpen={menuOpen}
            coupon={openedCoupon}
            couponSession={openedCoupon ? couponSessions[openedCoupon.id] : undefined}
            onCouponSessionChange={session => {
              if (openedCoupon) setCouponSessions(previous => ({ ...previous, [openedCoupon.id]:session }));
            }}
            onCloseCoupon={() => setCouponId(null)}
          />}
        </main>
      </div>
      <TemplateModal
        open={templateOpen}
        templates={templates}
        selectedId={pendingTemplateId}
        onSelect={setPendingTemplateId}
        onCancel={() => setTemplateOpen(false)}
        onApply={applyTemplate}
      />
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
