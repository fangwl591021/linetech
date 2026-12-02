import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { RichMenuLanding } from './components/RichMenuLanding';
import { RichMenuEditor } from './components/RichMenuEditor';
import { PhoneSimulator } from './components/PhoneSimulator';
import { TemplateModal } from './components/TemplateModal';
import { CouponManager } from './components/CouponManager';
import type { CouponPracticeSession } from './components/CouponPreview';
import { defaultTemplate, templates } from './domain/templates';
import { resolveMenuTemplate } from './domain/menuGenerator';
import type { RichMenuDraft } from './domain/types';
import { useAssets, usableCoupons } from './mobile/trainingAssets';

const STORAGE_KEY = 'linetech.richmenu.v01';
const DesktopAutoReply = lazy(() => import('./components/DesktopAutoReply'));
const DesktopWelcome = lazy(() => import('./components/DesktopWelcome'));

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

export default function App({ onShareCoupon }: { onShareCoupon: (couponId: string) => void }) {
  const [module, setModule] = useState<'rich-menu'|'coupon'|'autoreply'|'welcome'>('rich-menu');
  const [page, setPage] = useState<'landing'|'editor'>('landing');
  const [draft, setDraft] = useState<RichMenuDraft>(() => loadDraft());
  const [templateOpen, setTemplateOpen] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] = useState(draft.templateId);
  const [teachingMode, setTeachingMode] = useState(true);
  const [messages, setMessages] = useState<string[]>([]);
  const [webView, setWebView] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(draft.initialDisplay === 'show');
  const [toast, setToast] = useState('');
  const [couponId, setCouponId] = useState<string | null>(null);
  const [couponSessions, setCouponSessions] = useState<Record<string, CouponPracticeSession>>({});
  const assets = useAssets();
  const coupons = usableCoupons(assets);
  const openedCoupon = assets.coupons.find(coupon => coupon.id === couponId && coupon.status === 'saved');

  const template = useMemo(() => resolveMenuTemplate(draft.templateId, draft.customTemplate), [draft.templateId, draft.customTemplate]);

  useEffect(() => {
    setMenuOpen(draft.initialDisplay === 'show');
  }, [draft.initialDisplay]);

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
    if (!action || action.type === 'none') {
      setNotice(`區域 ${areaId} 尚未設定動作`);
      return;
    }
    if (action.type === 'text') {
      if (!action.value.trim()) { setNotice(`區域 ${areaId} 的文字內容尚未填寫`); return; }
      setMessages(prev => [...prev, action.value]);
      return;
    }
    if (action.type === 'url') {
      if (!action.value.trim()) { setNotice(`區域 ${areaId} 的網址尚未填寫`); return; }
      setWebView(action.value);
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
      setNotice(`集點卡：${action.value || '尚未命名的集點卡'}（模擬）`);
    }
  };

  return (
    <div className="app-shell">
      <TopBar />
      <div className="body-shell">
        <Sidebar active={module} onNavigate={next => { setModule(next); setCouponId(null); }} />
        <main className="main-stage">
          <div className="oa-workspace">
            {module === 'autoreply' || module === 'welcome' ? <Suspense fallback={<p className="workspace-content" role="status">載入訊息設定…</p>}>
              {module === 'welcome' ? <DesktopWelcome /> : <DesktopAutoReply />}
            </Suspense> : module === 'coupon' ? <CouponManager
              mode="desktop"
              onBack={() => setModule('rich-menu')}
              onOpenRichMenu={() => { setPage('editor'); setModule('rich-menu'); }}
              onOpenBroadcast={onShareCoupon}
            /> : page === 'landing' ? (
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
                onOpenCoupons={() => { setModule('coupon'); setCouponId(null); }}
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
