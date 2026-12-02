import { useState, type ReactNode } from 'react';
import type { DesktopModule } from '../domain/desktopModules';

type Service = 'voom' | 'oa-plus' | 'shop' | 'ai-reply';
type Post = { id: string; text: string; visibility: string; published: boolean; updated: string };
type Product = { id: string; name: string; price: number; stock: number; published: boolean };
type Answer = { id: string; keyword: string; text: string };
interface Store {
  plus: boolean;
  shipping: string;
  products: Product[];
  posts: Post[];
  answers: Answer[];
}
const STORAGE = 'linetech.desktop-service-practice.v1';
const defaults: Store = { plus: false, shipping: '', products: [], posts: [], answers: [] };
const labels: Record<Service, string> = { voom: 'LINE VOOM', 'oa-plus': 'OA Plus', shop: '開店幫手', 'ai-reply': 'AI 聊天機器人（β）' };

function readStore(): Store {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE) ?? '{}') }; }
  catch { return defaults; }
}

export function DesktopServicePractice({ kind, onNavigate }: { kind: Service; onNavigate: (page: DesktopModule) => void }) {
  const [store, setStore] = useState(readStore);
  const [notice, setNotice] = useState<{ ok: boolean; text: string }>();
  function save(patch: Partial<Store>, text: string) {
    const next = { ...readStore(), ...patch };
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
      setStore(next);
      setNotice({ ok: true, text });
      return true;
    } catch {
      setNotice({ ok: false, text: '無法儲存本機資料。' });
      return false;
    }
  }
  let content: ReactNode;
  switch (kind) {
    case 'voom': content = <VoomPractice posts={store.posts} onSave={(posts, message) => save({ posts }, message)} />; break;
    case 'shop': content = <StorePractice store={store} save={save} onOpenPlus={() => onNavigate('oa-plus')} />; break;
    case 'ai-reply': content = <AnswerPractice answers={store.answers} onSave={answers => save({ answers }, '已儲存問答。')} />; break;
    case 'oa-plus': content = <section className="desktop-practice-card">
      <h2>服務啟用練習</h2>
      <p>狀態：{store.plus ? '練習帳號已啟用' : '尚未啟用'}</p>
      <div className="desktop-practice-actions">
        <button className="btn primary" type="button" disabled={store.plus} onClick={() => save({ plus: true }, '本機練習已啟用。')}>啟用 OA Plus 練習</button>
        <button className="btn" type="button" disabled={!store.plus} onClick={() => onNavigate('shop')}>開啟開店幫手</button>
        <button className="btn" type="button" onClick={() => onNavigate('audience')}>練習受眾</button>
      </div>
      <a href="https://tw.linebiz.com/faq/shop-apply/shop302/" target="_blank" rel="noreferrer">官方啟用流程</a>
    </section>; break;
  }
  return <section className="desktop-practice-content">
    <header className="desktop-practice-heading"><h1>{labels[kind]}</h1><span>本機練習</span></header>
    {notice && <p role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
    {content}
  </section>;
}

function VoomPractice({ posts, onSave }: { posts: Post[]; onSave: (posts: Post[], message: string) => boolean }) {
  const makePost = (): Post => ({ id: crypto.randomUUID(), text: '', visibility: '公開', published: false, updated: '' });
  const [draft, setDraft] = useState(makePost);
  function commit(published: boolean) {
    const text = draft.text.trim();
    if (!text) return;
    const post = { ...draft, text, published, updated: new Date().toISOString() };
    if (onSave([post, ...posts.filter(item => item.id !== post.id)], published ? '已發布練習貼文。' : '已儲存貼文草稿。')) setDraft(makePost());
  }
  return <>
    <section className="desktop-practice-card">
      <h2>撰寫貼文</h2>
      <label>貼文內容<textarea maxLength={1000} value={draft.text} onChange={event => setDraft({ ...draft, text: event.target.value })} /></label>
      <label>顯示範圍<select value={draft.visibility} onChange={event => setDraft({ ...draft, visibility: event.target.value })}>
        <option>公開</option><option>好友</option></select></label>
      <div className="desktop-practice-actions">
        <button className="btn" type="button" disabled={!draft.text.trim()} onClick={() => commit(false)}>儲存草稿</button>
        <button className="btn primary" type="button" disabled={!draft.text.trim()} onClick={() => commit(true)}>發布練習貼文</button>
      </div>
    </section>
    <section className="desktop-practice-card">
      <h2>貼文列表</h2>
      {!posts.length && <p>尚未建立貼文。</p>}
      {posts.map(post => <div className="desktop-practice-record" key={post.id}><span>{post.text}</span>
        <small>{post.published ? '已發布' : '草稿'} · {post.visibility}</small>
        <button type="button" className="btn" onClick={() => setDraft(post)}>編輯貼文</button>
      </div>)}
    </section>
  </>;
}

function StorePractice({ store, save, onOpenPlus }: {
  store: Store; save: (patch: Partial<Store>, text: string) => boolean; onOpenPlus: () => void;
}) {
  const makeProduct = (): Product => ({ id: crypto.randomUUID(), name: '', price: 0, stock: 0, published: false });
  const [shipping, setShipping] = useState(store.shipping);
  const [draft, setDraft] = useState(makeProduct);
  const valid = draft.name.trim() && Number.isInteger(draft.price) && draft.price > 0 && Number.isInteger(draft.stock) && draft.stock >= 0;
  if (!store.plus) return <section className="desktop-practice-card">
    <p>請先完成 OA Plus 的啟用練習，再設定出貨地與商品。</p>
    <button className="btn primary" type="button" onClick={onOpenPlus}>前往 OA Plus</button>
  </section>;
  return <>
    <section className="desktop-practice-card">
      <h2>出貨設定</h2>
      <label>練習出貨地<input maxLength={100} value={shipping} onChange={event => setShipping(event.target.value)} /></label>
      <button className="btn" type="button" disabled={!shipping.trim()}
        onClick={() => save({ shipping: shipping.trim() }, '已設定出貨地。')}>儲存出貨設定</button>
    </section>
    <form className="desktop-practice-card" onSubmit={event => {
      event.preventDefault();
      if (!valid || !store.shipping) return;
      const product = { ...draft, name: draft.name.trim() };
      if (save({ products: [product, ...store.products.filter(item => item.id !== product.id)] }, '已儲存練習商品。')) setDraft(makeProduct());
    }}>
      <h2>商品設定</h2>
      <label>商品名稱<input required maxLength={60} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
      <div className="desktop-practice-fields">
        <label>售價（元）<input type="number" min={1} max={1000000} value={draft.price} onChange={event => setDraft({ ...draft, price: Number(event.target.value) })} /></label>
        <label>庫存數量<input type="number" min={0} max={100000} value={draft.stock} onChange={event => setDraft({ ...draft, stock: Number(event.target.value) })} /></label>
      </div>
      <label>商品狀態<select value={draft.published ? 'published' : 'draft'}
        onChange={event => setDraft({ ...draft, published: event.target.value === 'published' })}><option value="draft">停售</option><option value="published">上架</option></select></label>
      <button className="btn primary" type="submit" disabled={!valid || !store.shipping}>儲存商品</button>
    </form>
    <section className="desktop-practice-card">
      <h2>商品列表</h2>
      {!store.products.length && <p>尚未建立商品。</p>}
      {store.products.map(product => <div className="desktop-practice-record" key={product.id}>
        <strong>{product.name}</strong><span>{product.published ? '上架' : '停售'} · NT$ {product.price} · 庫存 {product.stock}</span>
        <button className="btn" type="button" onClick={() => setDraft(product)}>編輯商品</button>
      </div>)}
    </section>
  </>;
}

function AnswerPractice({ answers, onSave }: { answers: Answer[]; onSave: (answers: Answer[]) => boolean }) {
  const makeAnswer = (): Answer => ({ id: crypto.randomUUID(), keyword: '', text: '' });
  const [draft, setDraft] = useState(makeAnswer);
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('');
  return <>
    <form className="desktop-practice-card" onSubmit={event => {
      event.preventDefault();
      const keyword = draft.keyword.trim(), body = draft.text.trim();
      if (keyword && body && onSave([{ ...draft, keyword, text: body }, ...answers.filter(item => item.id !== draft.id)])) setDraft(makeAnswer());
    }}>
      <h2>常見問答</h2>
      <label>比對詞<input value={draft.keyword} required maxLength={30} onChange={event => setDraft({ ...draft, keyword: event.target.value })} /></label>
      <label>回答<textarea value={draft.text} required maxLength={500} onChange={event => setDraft({ ...draft, text: event.target.value })} /></label>
      <button className="btn primary" type="submit" disabled={!draft.keyword.trim() || !draft.text.trim()}>儲存問答</button>
      {answers.map(answer => <div className="desktop-practice-record" key={answer.id}>
        <strong>{answer.keyword}</strong><span>{answer.text}</span><button className="btn" type="button" onClick={() => setDraft(answer)}>編輯問答</button>
      </div>)}
    </form>
    <form className="desktop-practice-card" onSubmit={event => {
      event.preventDefault();
      const match = answers.find(answer => query.toLocaleLowerCase().includes(answer.keyword.toLocaleLowerCase()));
      setResponse(match?.text || '找不到相符的練習問答。');
    }}>
      <h2>回應測試</h2>
      <p>使用已保存的問答做本機文字比對。</p>
      <label>顧客提問<input value={query} maxLength={200} onChange={event => setQuery(event.target.value)} /></label>
      <button className="btn" type="submit" disabled={!query.trim()}>測試回應</button>
      {response && <p role="status">{response}</p>}
    </form>
  </>;
}
