import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { parseGeneratorPayload, type MenuGeneratorResult } from '../domain/menuGenerator';
import '../menu-generator.css';

export type { MenuGeneratorResult } from '../domain/menuGenerator';

interface Props {
  design?: unknown;
  onApply: (result: MenuGeneratorResult) => void;
  onClose: () => void;
}

export function MenuGenerator({ design, onApply, onClose }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const initialDesign = useRef(design);
  const callbacks = useRef({ onApply, onClose });
  callbacks.current = { onApply, onClose };
  const initialized = useRef(false);
  const [sessionId] = useState(() => crypto.randomUUID());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);
  const [frameKey, setFrameKey] = useState(0);

  const initialize = () => {
    if (initialized.current || !frameRef.current?.contentWindow) return;
    initialized.current = true;
    frameRef.current.contentWindow.postMessage({
      type: 'linetech:generator:init', sessionId, design: initialDesign.current
    }, window.location.origin);
  };

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    let active = true;
    let pending = false;

    const receive = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === 'linetech:generator:ready') {
        setReady(true);
        initialize();
        return;
      }
      if (event.data?.sessionId !== sessionId || event.data?.type !== 'linetech:generator:apply' || pending) return;
      pending = true;
      setApplying(true);
      setError('');
      try {
        const result = parseGeneratorPayload(event.data.payload);
        const image = new Image();
        image.src = result.imageDataUrl;
        await image.decode();
        const height = result.template.size === 'large' ? 1686 : 843;
        if (image.naturalWidth !== 2500 || image.naturalHeight !== height) {
          throw new Error('圖片尺寸與選單版型不符，請重新套用。');
        }
        if (active) callbacks.current.onApply(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : '選單無法套用，請檢查圖片與動作後再試。');
      } finally {
        pending = false;
        if (active) setApplying(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') callbacks.current.onClose();
    };
    const containFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialogRef.current?.contains(event.target)) closeRef.current?.focus();
    };
    window.addEventListener('message', receive);
    document.addEventListener('keydown', escape);
    document.addEventListener('focusin', containFocus);
    return () => {
      active = false;
      window.removeEventListener('message', receive);
      document.removeEventListener('keydown', escape);
      document.removeEventListener('focusin', containFocus);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [sessionId]);

  return <div className="menu-generator-overlay">
    <section ref={dialogRef} className="menu-generator-dialog" role="dialog" aria-modal="true" aria-labelledby="menu-generator-title">
      <header className="menu-generator-header">
        <div><strong id="menu-generator-title">選單生成器</strong><span>Linetech 教學擴充 · Menu Atelier</span></div>
        <p>完成設計後按「套用到教學模擬器」，同步帶入圖片、熱區與動作。</p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="關閉選單生成器"><X size={22}/></button>
      </header>
      {!ready && <div className="menu-generator-status" role="status">正在載入選單生成器…</div>}
      {applying && <div className="menu-generator-status" role="status">正在套用選單…</div>}
      {error && <div className="menu-generator-error" role="alert">{error}</div>}
      <iframe key={frameKey} ref={frameRef} title="Menu Atelier 選單設計工作區" src="/menu-generator.html"
        onLoad={initialize} onError={() => setError('生成器載入失敗，請重新載入。')}/>
      {!ready && <button className="menu-generator-retry" onClick={() => { initialized.current = false; setError(''); setFrameKey(value => value + 1); }}>重新載入生成器</button>}
    </section>
  </div>;
}
