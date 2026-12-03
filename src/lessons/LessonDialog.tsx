import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Clipboard, Download, ExternalLink, List, X } from 'lucide-react';
import type { DesktopModule } from '../domain/desktopModules';
import { useFeatureState } from '../mobile/featureLocalState';
import { lessonGroups, lessonMaterials, lessons } from './lessonCatalog';
import './lesson-dialog.css';

const emptyCompleted: DesktopModule[] = [];

export default function LessonDialog({ current, mode, onPractice, onClose, available }: {
  current: DesktopModule;
  mode: 'desktop' | 'mobile';
  onPractice: (module: DesktopModule) => void;
  onClose: () => void;
  available?: ReadonlySet<DesktopModule>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(current);
  const [completed, setCompleted] = useFeatureState('lessons-completed.v1', emptyCompleted);
  const [query, setQuery] = useState('');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const lesson = lessons[selected];
  const steps = mode === 'mobile' ? lesson.mobileSteps ?? lesson.steps : lesson.steps;
  const done = completed.includes(selected);
  const reachable = !available || available.has(selected);
  const modules = lessonGroups.flatMap(group => group.modules).filter(key => !available || available.has(key));
  const needle = query.trim().toLocaleLowerCase();
  const groups = lessonGroups.map(group => ({
    ...group,
    modules: group.modules.filter(key => modules.includes(key) && (
      !needle || [lessons[key].title, lessons[key].objective, lessons[key].example.title].some(text => text.toLocaleLowerCase().includes(needle))
    )),
  })).filter(group => group.modules.length);

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => {
      if (element?.open) element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  function choose(key: DesktopModule) {
    setSelected(key);
    setFeedback('');
    setCatalogOpen(false);
    content.current?.scrollTo(0, 0);
  }

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(lesson.example.fields.map(([label, value]) => label + '：' + value).join('\n'));
      setFeedback('已複製範例。');
    } catch {
      setFeedback('範例文字可直接選取複製。');
    }
  }

  function toggleCompletion() {
    const saved = setCompleted(previous => previous.includes(selected)
      ? previous.filter(key => key !== selected)
      : [...previous, selected]);
    setFeedback(saved ? (done ? '已取消完成標記。' : '已標記完成。') : '進度無法儲存。');
  }

  return <dialog ref={dialog} className="lesson-dialog" aria-labelledby="lesson-dialog-title"
    onClose={event => { if (!event.currentTarget.open) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <header className="lesson-dialog-header">
      <div><BookOpen size={21} aria-hidden="true" /><h2 id="lesson-dialog-title">教學與範例</h2></div>
      <button type="button" autoFocus className="lesson-close" aria-label="關閉教學" onClick={() => dialog.current?.close()}><X size={22} /></button>
    </header>
    <div className="lesson-layout">
      <button type="button" className="lesson-catalog-toggle" aria-expanded={catalogOpen} aria-controls="lesson-index"
        onClick={() => setCatalogOpen(value => !value)}><List size={18} aria-hidden="true" /> 課程目錄</button>
      <nav className={catalogOpen ? 'lesson-index is-open' : 'lesson-index'} id="lesson-index" aria-label="課程目錄">
        <p className="lesson-progress">已完成 {modules.filter(key => completed.includes(key)).length} / {modules.length} 項</p>
        <label className="lesson-search">搜尋教學<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {!groups.length && <p>找不到符合的教學。</p>}
        {groups.map(group => <section key={group.title}>
          <h3>{group.title}</h3>
          <ul>{group.modules.map(key => <li key={key}>
            <button type="button" aria-current={key === selected ? 'true' : undefined} aria-description={completed.includes(key) ? '已完成' : undefined}
              onClick={() => choose(key)}>
              {lessons[key].title}
              {completed.includes(key) && <Check size={15} aria-hidden="true" />}
            </button>
          </li>)}</ul>
        </section>)}
      </nav>
      <article className="lesson-content" ref={content} aria-label={lesson.title}>
        <h3>{lesson.title}</h3>
        <p>{lesson.objective}</p>
        <h4>操作步驟</h4>
        <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
        <section className="lesson-example">
          <div className="lesson-example-head">
            <h4>{lesson.example.title}</h4>
            <button type="button" onClick={() => void copyExample()}><Clipboard size={16} aria-hidden="true" /> 複製範例</button>
          </div>
          <dl>{lesson.example.fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {lessonMaterials[selected] && <div className="lesson-materials">
            {lessonMaterials[selected].map(material => <a key={material.file} href={'/lesson-assets/' + material.file} download>
              <Download size={15} aria-hidden="true" /> {material.label}
            </a>)}
          </div>}
        </section>
        <h4>完成後應看到</h4>
        <p>{lesson.result}</p>
        {lesson.manual && <a className="lesson-manual" href={lesson.manual} target="_blank" rel="noreferrer">
          LINE 官方參考<ExternalLink size={14} aria-hidden="true" />
        </a>}
        <div className="lesson-actions">
          {reachable && <button className="lesson-practice" type="button" onClick={() => {
            dialog.current?.close();
            if (selected !== current) onPractice(selected);
          }}>{selected === current ? '回到練習' : '前往練習'}</button>}
          <button type="button" onClick={toggleCompletion}>{done ? '取消完成標記' : '標記完成'}</button>
        </div>
        <p className="lesson-feedback" role="status">{feedback}</p>
      </article>
    </div>
  </dialog>;
}
