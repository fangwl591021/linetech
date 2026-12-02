import { useEffect,useState } from 'react';
export type Coupon={
  id:string;name:string;type:string;start:string;end:string;details:string;image:string;
  publicListing:boolean;singleUse:boolean;code:string;condition:string;
  chance:string;winnerLimit:string;referrals:string;status:'draft'|'saved';
  introductionImage?:string;validityDays?:string;perUserLimit?:string;
};
export type RichAsset={id:string;name:string;image:string;template:string;actions:{type:'連結'|'優惠券';value:string;label:string}[]};
export type RewardCard={color:string;goal:number;expiry:string;couponId:string;published:boolean};
export interface AssetData {coupons:Coupon[];richMessages:RichAsset[];reward:RewardCard|null}
const KEY='linetech.training.assets.v1', EVENT='linetech-assets-change';
const empty:AssetData={coupons:[],richMessages:[],reward:null};
export function readAssets():AssetData{try{return {...empty,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{return empty;}}
export function updateAssets(patch:Partial<AssetData>):boolean{try{localStorage.setItem(KEY,JSON.stringify({...readAssets(),...patch}));window.dispatchEvent(new Event(EVENT));return true;}catch{return false;}}
export function useAssets(){const [data,setData]=useState(readAssets);useEffect(()=>{const reload=()=>setData(readAssets());window.addEventListener(EVENT,reload);window.addEventListener('storage',reload);return()=>{window.removeEventListener(EVENT,reload);window.removeEventListener('storage',reload);};},[]);return data;}
export function couponDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function getCouponStatus(coupon:Coupon, date = new Date()) {
  if (coupon.status === 'draft') return '草稿';
  const today = couponDate(date);
  if (coupon.end < today) return coupon.type === '好友介紹' ? '介紹時間結束' : '過期';
  return today < coupon.start ? '即將生效' : '有效';
}

export function usableCoupons(data:AssetData) {
  return data.coupons.filter(coupon => {
    const status = getCouponStatus(coupon);
    return status === '有效' || status === '即將生效';
  });
}

export function newTrainingCoupon(type: Coupon['type'] = '無條件'): Coupon {
  return {
    id:crypto.randomUUID(), name:'', type, start:'', end:'', details:'', image:'',
    publicListing:false, singleUse:true, code:'', condition:'', chance:'50',
    winnerLimit:'', referrals:'1', status:'draft',
    ...(type === '好友介紹' ? { introductionImage:'', validityDays:'7', perUserLimit:'1' } : {})
  };
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00');
  return Number.isFinite(date.getTime()) && couponDate(date) === value;
}

const positiveInteger = (value: string) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;

export function validateCoupon(coupon: Coupon): string {
  if (!coupon.name.trim() || coupon.name.length > 60) return '請輸入 60 字以內的優惠券名稱。';
  if (!['無條件', '抽獎', '好友介紹'].includes(coupon.type)) return '請選擇優惠券領取條件。';
  if (!validDate(coupon.start) || !validDate(coupon.end) || coupon.end < coupon.start) {
    return '請設定有效的開始與結束日期，結束日期須在開始日期當天或之後。';
  }
  if (coupon.details.length > 500) return '優惠券詳情最多 500 字。';
  if (coupon.type === '抽獎') {
    const chance = Number(coupon.chance);
    if (!(chance > 0 && chance <= 100)) return '中獎機率需大於 0%，且不超過 100%。';
    if (coupon.winnerLimit && (!positiveInteger(coupon.winnerLimit) || Number(coupon.winnerLimit) > 999999)) {
      return '中獎人數上限須為 1 至 999999 的整數。';
    }
  }
  if (coupon.type === '好友介紹') {
    if (!coupon.introductionImage) return '請上傳好友介紹頁的首頁圖片。';
    if (!positiveInteger(coupon.validityDays ?? '') || !positiveInteger(coupon.perUserLimit ?? '')) {
      return '請填寫領取後的有效天數與每位用戶可領取的張數。';
    }
  }
  return '';
}

export function saveTrainingCoupon(coupon: Coupon, status: Coupon['status']): boolean {
  if (!coupon.name.trim() || (status === 'saved' && validateCoupon(coupon))) return false;
  const { coupons } = readAssets();
  if (coupons.some(existing => existing.id === coupon.id && existing.status !== 'draft')) return false;
  return updateAssets({
    coupons:[{ ...coupon, name:coupon.name.trim(), status }, ...coupons.filter(existing => existing.id !== coupon.id)]
  });
}

export function deleteTrainingCoupon(id: string): boolean {
  const { coupons } = readAssets();
  return coupons.some(coupon => coupon.id === id && coupon.status === 'draft') &&
    updateAssets({ coupons:coupons.filter(coupon => coupon.id !== id) });
}
export const richLayouts:{id:string;name:string;areas:number[][]}[]=[
{id:'1',name:'1格',areas:[[0,0,1,1]]},
{id:'2v',name:'左右2格',areas:[[0,0,.5,1],[.5,0,.5,1]]},
{id:'2h',name:'上下2格',areas:[[0,0,1,.5],[0,.5,1,.5]]},
{id:'3h',name:'上下3格',areas:[[0,0,1,1/3],[0,1/3,1,1/3],[0,2/3,1,1/3]]},
{id:'4',name:'4格',areas:[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,.5,.5],[.5,.5,.5,.5]]},
{id:'3top',name:'上1下2',areas:[[0,0,1,.5],[0,.5,.5,.5],[.5,.5,.5,.5]]},
{id:'3wide',name:'上半下兩列',areas:[[0,0,1,.5],[0,.5,1,.25],[0,.75,1,.25]]},
{id:'6',name:'6格',areas:[[0,0,1/3,.5],[1/3,0,1/3,.5],[2/3,0,1/3,.5],[0,.5,1/3,.5],[1/3,.5,1/3,.5],[2/3,.5,1/3,.5]]}
];
export function readImage(file:File|undefined,limit:number,dimensions?:[number,number]):Promise<string>{
 return new Promise((resolve,reject)=>{if(!file){reject(new Error('未選擇圖片'));return;}if(!['image/png','image/jpeg'].includes(file.type)||file.size>limit){reject(new Error('請選 JPG 或 PNG，且不超過 '+Math.round(limit/1024/1024)+'MB（本機教學限制）'));return;}const reader=new FileReader();reader.onerror=()=>reject(new Error('檔案讀取失敗'));reader.onload=()=>{const url=String(reader.result);const image=new Image();image.onload=()=>{if(dimensions&&(image.width!==dimensions[0]||image.height!==dimensions[1]))reject(new Error('圖片需為 '+dimensions.join(' × ')+' px'));else resolve(url);};image.onerror=()=>reject(new Error('圖片無法解碼'));image.src=url;};reader.readAsDataURL(file);});
}

export async function readCouponImage(file: File): Promise<string> {
  const source = await readImage(file, 10_000_000);
  if (file.size <= 1_000_000) return source;
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('瀏覽器無法壓縮這張優惠券圖片。');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [.9, .75, .6, .45]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= 1_333_356) return data;
  }
  throw new Error('圖片壓縮後仍過大，請縮小圖片再試一次。');
}
