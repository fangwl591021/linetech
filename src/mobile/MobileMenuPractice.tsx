import { useEffect, useRef, useState } from 'react';
import type { RichMenuTemplate, ActionType } from '../domain/types';
import { isSafeMenuUri } from '../domain/menuGenerator';
import { readWelcomeMessages, useTraining, resolveRule, ruleMessages, welcomeText } from './trainingState';
import { useAssets, usableCoupons } from './trainingAssets';
import { CouponPreview, grantCampaignCouponForPractice, grantCouponForPractice, type CouponPracticeSession } from '../components/CouponPreview';
import { ReplyMessageContent } from './AutoReplyMessages';
import { MobileMenuDownload } from './MobileMenuDownload';
import type { TypedReplyMessage } from './replyMessageTypes';
import './desktop-customer-practice.css';

export interface MobileMenuConfig {
  title:string; start:string; end:string; barText:string; show:boolean;
  actions:Record<string,{type:ActionType;value:string;label:string}>;
}
export const emptyMenu:MobileMenuConfig={title:'',start:'',end:'',barText:'選單',show:true,actions:{}};
export const mobileMenuKey='linetech.mobile.menu.v2';
export interface SavedMenu { templateId:string; customTemplate?:RichMenuTemplate; generatorDesign?:unknown; imageDataUrl:string; imageName:string; config:MobileMenuConfig }
export function loadMenu():SavedMenu|null {
  try {const data=JSON.parse(localStorage.getItem(mobileMenuKey)||'null');return data&&typeof data.templateId==='string'&&data.config?.actions?data:null;}catch{return null;}
}
export function saveMenu(data:SavedMenu):boolean {try{localStorage.setItem(mobileMenuKey,JSON.stringify(data));return true;}catch{return false;}}
const actionLabels:Record<ActionType,string>={none:'不設定',text:'文字',url:'網址',coupon:'優惠券',reward:'集點卡'};
const actionTypes:ActionType[]=['none','text','url','coupon','reward'];
export function validateMenu(config:MobileMenuConfig,template:RichMenuTemplate):boolean {
  return template.areas.some(a=>config.actions[a.id]&&config.actions[a.id].type!=='none')&&template.areas.every(a=>{
    const action=config.actions[a.id];if(!action||action.type==='none')return true;
    if(!action.value.trim())return false;
    if(action.type==='url'&&!isSafeMenuUri(action.value))return false;
    if(['url','coupon'].includes(action.type)&&!action.label.trim())return false;
    return true;
  });
}
interface StepProps {step:2|3;template:RichMenuTemplate;image:string;imageName:string;config:MobileMenuConfig;onChange:(x:MobileMenuConfig)=>void;onNext:()=>void;onBack:()=>void;done:boolean}
export function MobileMenuStep({step,template,image,imageName,config,onChange,onNext,onBack,done}:StepProps){
  const patch=(p:Partial<MobileMenuConfig>)=>onChange({...config,...p});
  const assets=useAssets();
  const coupons=usableCoupons(assets);
  const valid=validateMenu(config,template)&&template.areas.every(a=>{const action=config.actions[a.id];return !action||action.type==='coupon'?(!action||coupons.some(x=>x.id===action.value)):action.type==='reward'?Boolean(assets.reward?.published):true;});
  const dateValid=Boolean(config.start&&config.end&&new Date(config.start)<new Date(config.end));
  return <div className="oa-mobile-screen menu-practice-screen">
    <div className="oa-mobile-header"><button aria-label="返回" onClick={onBack}>‹</button><strong>{step===2?'內容設定（2/3）':'內容設定（3/3）'}</strong><span/></div>
    <div className="menu-practice-body">
      {step===2?<><div className="menu-practice-image" style={{aspectRatio:template.aspectRatio}}><img src={image} alt="圖文選單預覽"/>{template.areas.map(a=><span key={a.id} style={{left:a.x*100+'%',top:a.y*100+'%',width:a.width*100+'%',height:a.height*100+'%'}}>{a.id}</span>)}</div>
      {template.areas.map(a=>{const action=config.actions[a.id]||{type:'none' as ActionType,value:'',label:''};const update=(next:typeof action)=>patch({actions:{...config.actions,[a.id]:next}});return <section className="official-form-section" key={a.id}><h3>動作 {a.id}</h3><label>類型<select value={action.type} onChange={e=>update({type:e.target.value as ActionType,value:e.target.value==='reward'&&assets.reward?.published?'reward':'',label:''})}>{actionTypes.map(t=><option key={t} value={t}>{actionLabels[t]}</option>)}</select></label>{action.type==='coupon'?<label>優惠券<select value={action.value} onChange={e=>update({...action,value:e.target.value})}><option value="">請先建立並選擇優惠券</option>{coupons.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>:action.type==='reward'?<p>{assets.reward?.published?'已連結本機集點卡':'請先建立集點卡'}</p>:action.type!=='none'&&<label>{actionLabels[action.type]}<input value={action.value} onChange={e=>update({...action,value:e.target.value})} placeholder={action.type==='url'?'https://example.com':'輸入內容'}/></label>}{['url','coupon'].includes(action.type)&&<label>動作標籤<input maxLength={20} value={action.label} onChange={e=>update({...action,label:e.target.value})}/></label>}</section>})}</>:<>
      <section className="official-form-section"><h3>基本設定</h3><label>標題<input maxLength={30} value={config.title} onChange={e=>patch({title:e.target.value})}/></label><label>使用期間（開始）<input type="datetime-local" value={config.start} onChange={e=>patch({start:e.target.value})}/></label><label>使用期間（結束）<input type="datetime-local" value={config.end} onChange={e=>patch({end:e.target.value})}/></label></section>
      <section className="official-form-section"><h3>設定選單列</h3><label>選單列顯示文字<input maxLength={14} value={config.barText} onChange={e=>patch({barText:e.target.value})}/></label><label>預設顯示方式<select value={config.show?'show':'hide'} onChange={e=>patch({show:e.target.value==='show'})}><option value="show">顯示</option><option value="hide">隱藏</option></select></label></section>
      {done&&<p role="status">已儲存至本機，未發布至 LINE。</p>}</>}
    </div>
    <div className={`menu-practice-footer${step===3?' menu-practice-complete-actions':''}`}>
      {step===3 && <MobileMenuDownload imageDataUrl={image} filename={config.title.trim() || imageName} size={template.size} />}
      <button disabled={!valid||(step===3&&(!config.title.trim()||!dateValid||!config.barText.trim()))} onClick={onNext}>{step===2?'下一步':'儲存'}</button>
    </div>
  </div>;
}
type ChatMessage = {role:'friend'|'oa';text:string} | {role:'oa';message:TypedReplyMessage};
interface CustomerPracticeProps {
  template: RichMenuTemplate | null;
  image: string;
  config: MobileMenuConfig;
  context?: 'menu' | 'reply' | 'welcome' | 'general';
  variant?: 'desktop' | 'mobile';
}

export function CustomerPractice({ template, image, config, context = 'menu', variant = 'mobile' }: CustomerPracticeProps) {
  const training=useTraining();
  const assets=useAssets();
  const [openedAsset,setOpenedAsset]=useState<string|null>(null);
  const [couponSessions,setCouponSessions]=useState<Record<string,CouponPracticeSession>>({});
  const [points,setPoints]=useState(0);
  const [rewardTaken,setRewardTaken]=useState(false);
  const coupon=assets.coupons.find(c=>c.id===openedAsset&&c.status==='saved');
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [text,setText]=useState('');
  const [open,setOpen]=useState(config.show);
  const [notice,setNotice]=useState('');
  const [frame,setFrame]=useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const desktop = variant === 'desktop';
  useEffect(()=>setOpen(config.show),[config.show]);
  useEffect(() => {
    const chat = chatRef.current;
    if (desktop && !openedAsset && chat) chat.scrollTop = chat.scrollHeight;
  }, [desktop, messages, openedAsset]);

  function closeAsset() {
    setOpenedAsset(null);
    if (desktop) requestAnimationFrame(() => inputRef.current?.focus());
  }
  const send=(value:string)=>{
    if(!value.trim())return;
    const rule=resolveRule(value,training);
    const replies: ChatMessage[] = rule?.replyMessages
      ? rule.replyMessages.map(message => ({ role: 'oa', message }))
      : rule ? ruleMessages(rule).map(text => ({ role: 'oa', text: welcomeText(text) })) : [];
    setMessages(current => [...current, { role: 'friend', text: value }, ...replies]);
    setText('');setNotice(!training.autoEnabled?'自動回應已停用':rule?'已觸發：'+(rule.title||rule.keyword||'自動回應'):'沒有符合的回應規則');
  };
  function follow(event: 'join' | 'unblock') {
    const welcome = training.welcomeEnabled ? readWelcomeMessages(training) : [];
    setOpenedAsset(null);
    setMessages(welcome.map(message => ({ role: 'oa', message })));
    const eventNotice = event === 'join' ? '已模擬加入好友' : '已模擬解除封鎖';
    setNotice(!training.welcomeEnabled ? '歡迎訊息已停用' : welcome.length ? eventNotice : '尚未儲存歡迎訊息');
    setOpen(config.show);
  }
  const tap=(id:string)=>{const a=config.actions[id];if(!a||a.type==='none'){setNotice('區域 '+id+' 尚未設定動作');return;}if(a.type==='text'){send(a.value);return;}if(a.type==='coupon'){if(assets.coupons.some(x=>x.id===a.value&&x.status==='saved')){setOpenedAsset(a.value);setNotice('');}else setNotice('找不到已建立優惠券');return;}if(a.type==='reward'){if(assets.reward?.published){setOpenedAsset('reward');setNotice('');}else setNotice('尚未公開集點卡');return;}setNotice((actionLabels[a.type]+'：'+a.value)+'（僅模擬，不會開啟外部服務）');};
  return <div className={desktop ? 'customer-practice customer-practice--desktop' : 'customer-practice'}
    role={desktop ? 'region' : undefined} aria-label={desktop ? '顧客聊天室測試' : undefined}>
    <h3>{desktop ? '顧客聊天室測試' : '顧客手機即時測試'}</h3>
    {!desktop && <small>Linetech 教學擴充・本機模擬</small>}
    <div className="customer-practice-tools">
      {context !== 'reply' && <button type="button" className={context === 'welcome' ? 'customer-practice-join' : undefined}
        onClick={() => follow('join')}>模擬加入好友</button>}
      {context === 'welcome' && <button type="button" onClick={() => follow('unblock')}>模擬解除封鎖</button>}
      <button type="button" onClick={() => { setMessages([]); setNotice(''); }}>清空對話</button>
      {context === 'menu' && <label><input type="checkbox" checked={frame} onChange={e => setFrame(e.target.checked)} />熱區</label>}
    </div>
    <div className="customer-phone" hidden={desktop && Boolean(openedAsset)}><div className="customer-head"><span aria-hidden="true">‹</span><strong>康立全球智能系統</strong><span aria-hidden="true">☰</span></div><div className="customer-chat" ref={chatRef} aria-live="polite">
      {desktop && messages.length === 0 && <p className="customer-practice-empty">{context === 'welcome'
        ? '模擬新好友加入或解除封鎖，查看收到的歡迎訊息。' : '傳送一則訊息，查看已啟用規則的回應。'}</p>}
      {messages.map((m,i)=>
      <div key={i} className={'customer-chat-row '+m.role}>
        {m.role==='oa'&&<span className="customer-avatar">K</span>}
        <div className={'customer-bubble '+m.role}>
          {'message' in m ? <ReplyMessageContent message={m.message} assets={assets} onOpenCoupon={setOpenedAsset} /> : m.text}
        </div>
      </div>)}</div>
    {open&&template&&image&&<div className="customer-menu" style={{aspectRatio:template.aspectRatio}}><img src={image} alt="顧客圖文選單"/>{template.areas.map(a=><button key={a.id} aria-label={'熱區 '+a.id} className={frame?'with-frame':''} style={{left:a.x*100+'%',top:a.y*100+'%',width:a.width*100+'%',height:a.height*100+'%'}} onClick={()=>tap(a.id)}>{frame?a.id:''}</button>)}</div>}
    {template&&image&&<button className="customer-chatbar" onClick={()=>setOpen(v=>!v)}>{config.barText||'選單'} {open?'⌄':'⌃'}</button>}<form className="customer-input" onSubmit={e=>{e.preventDefault();send(text);}}><input ref={inputRef} aria-label="顧客訊息" placeholder={desktop ? '輸入顧客訊息' : '輸入關鍵字'} value={text} onChange={e=>setText(e.target.value)}/><button disabled={!text.trim()}>傳送</button></form></div>
    {openedAsset&&<div className="customer-asset-panel">
    <button className="customer-asset-close" onClick={closeAsset} autoFocus={desktop}>返回聊天室</button>
    {coupon?<CouponPreview key={coupon.id} coupon={coupon} session={couponSessions[coupon.id]}
      onSessionChange={session=>setCouponSessions(current=>({...current,[coupon.id]:session}))} />
    :openedAsset==='reward'&&assets.reward?<><h3>集點卡</h3><div className="stamp-preview" style={{background:assets.reward.color}}><div className="stamp-dots">{Array.from({length:assets.reward.goal},(_,i)=><i key={i} style={{background:i<points?'#20382a':'#fff'}}/>)}</div><strong style={{color:'#fff'}}>{points} / {assets.reward.goal}</strong></div><button disabled={points>=assets.reward.goal} onClick={()=>setPoints(p=>Math.min(p+1,assets.reward!.goal))}>模擬發放 1 點</button><button disabled={points<assets.reward.goal||rewardTaken} onClick={()=>{
      const couponId=assets.reward?.couponId;
      const rewardCoupon=assets.coupons.find(item=>item.id===couponId&&item.status==='saved');
      if (!rewardCoupon) return;
      setRewardTaken(true);
      setOpenedAsset(rewardCoupon.id);
      if (rewardCoupon.type==='抽獎'||rewardCoupon.type==='好友介紹') {
        grantCampaignCouponForPractice(rewardCoupon);
      } else {
        setCouponSessions(current=>current[rewardCoupon.id]?.claims?.length ? current :
          {...current,[rewardCoupon.id]:grantCouponForPractice(current[rewardCoupon.id],undefined,rewardCoupon.timeZone)});
      }
    }}>領取滿點禮</button></>:<p>找不到素材</p>}
    <small>教學測試資料，不會發放真實票券或點數。</small>
    </div>}
    {notice&&<p role="status">{notice}</p>}
  </div>;
}
