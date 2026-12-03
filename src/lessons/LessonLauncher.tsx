import { lazy, Suspense, useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { DesktopModule } from '../domain/desktopModules';
import './lesson-launcher.css';

const LessonDialog = lazy(() => import('./LessonDialog'));

export function LessonLauncher({ current, mode, onPractice, available }: {
  current: DesktopModule;
  mode: 'desktop' | 'mobile';
  onPractice: (module: DesktopModule) => void;
  available?: ReadonlySet<DesktopModule>;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="lesson-launcher" onClick={() => setOpen(true)}>
      <BookOpen size={17} aria-hidden="true" /> 教學與範例
    </button>
    {open && <Suspense fallback={<span role="status">載入教學…</span>}>
      <LessonDialog current={current} mode={mode} available={available} onPractice={onPractice} onClose={() => setOpen(false)} />
    </Suspense>}
  </>;
}
