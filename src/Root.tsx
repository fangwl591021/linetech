import { useEffect, useState } from 'react';
import App from './App';
import { MobileRichMenuSimulator } from './mobile/MobileRichMenuSimulator';

type TeachingMode = 'desktop' | 'mobile';

const MODE_KEY = 'linetech.teaching.mode';

function loadMode(): TeachingMode {
  const saved = localStorage.getItem(MODE_KEY);
  if (saved === 'mobile' || saved === 'desktop') return saved;
  return window.matchMedia('(max-width: 720px) and (pointer: coarse)').matches ? 'mobile' : 'desktop';
}

export default function Root() {
  const [mode, setMode] = useState<TeachingMode>(() => loadMode());
  const [desktopBroadcastCouponId, setDesktopBroadcastCouponId] = useState<string>();

  useEffect(() => {
    localStorage.setItem(MODE_KEY, mode);
  }, [mode]);

  function switchMode(next: TeachingMode) {
    if (next === mode) return;
    setDesktopBroadcastCouponId(undefined);
    setMode(next);
  }

  function shareCoupon(couponId: string) {
    setDesktopBroadcastCouponId(couponId);
    setMode('mobile');
    window.scrollTo(0, 0);
  }

  return (
    <>
      {(mode === 'desktop' || desktopBroadcastCouponId) && <div className="desktop-teaching-view" hidden={mode !== 'desktop'}>
        <App onShareCoupon={shareCoupon} />
      </div>}
      {mode === 'mobile' && <MobileRichMenuSimulator
        initialBroadcastCouponId={desktopBroadcastCouponId}
        onExitInitialBroadcast={desktopBroadcastCouponId ? () => switchMode('desktop') : undefined}
      />}
      <div className="teaching-mode-switcher" aria-label="教學版本切換">
        <span>教學版本</span>
        <button className={mode === 'desktop' ? 'active' : ''} onClick={() => switchMode('desktop')}>電腦版</button>
        <button className={mode === 'mobile' ? 'active' : ''} onClick={() => switchMode('mobile')}>手機版</button>
      </div>
    </>
  );
}
