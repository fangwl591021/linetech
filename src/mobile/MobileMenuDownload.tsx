import { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadRichMenuImage } from '../domain/richMenuDownload';
import type { RichMenuTemplate } from '../domain/types';

interface MobileMenuDownloadProps {
  imageDataUrl: string;
  filename: string;
  size: RichMenuTemplate['size'];
}

export function MobileMenuDownload({ imageDataUrl, filename, size }: MobileMenuDownloadProps) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ image: string; text: string; error?: boolean } | null>(null);

  async function download() {
    setStatus(null);
    setBusy(true);
    try {
      const { bytes } = await downloadRichMenuImage({ imageDataUrl, filename, size });
      setStatus({ image: imageDataUrl, text: `圖片已開始下載（${bytes.toLocaleString('zh-TW')} 位元組）。` });
    } catch (failure) {
      setStatus({
        image: imageDataUrl,
        text: failure instanceof Error ? failure.message : '圖片下載失敗，請再試一次。',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return <div className="mobile-menu-download" aria-busy={busy}>
    <button type="button" aria-label="下載選單圖片" disabled={busy || !imageDataUrl} onClick={() => void download()}>
      <Download size={16} aria-hidden="true" />
      {busy ? '處理圖片中…' : '下載選單圖片'}
    </button>
    {status?.image === imageDataUrl && <p role={status.error ? 'alert' : 'status'}>{status.text}</p>}
  </div>;
}
