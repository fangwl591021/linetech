import { useEffect,useState } from 'react';

export const couponBenefitTypes = ['折扣', '免費', '贈品', '現金回饋', '其他'] as const;
export type CouponBenefitType = typeof couponBenefitTypes[number];
export type CouponDiscountMode = 'amount' | 'percent' | 'strikethrough' | 'none';
export const lotteryChanceMax = 99;
export const lotteryWinnerLimitMax = 999999;
export const referralLimitMax = 30;

interface CouponEditorSettings {
  startTime: string;
  endTime: string;
  timeZone: string;
  showCode: boolean;
  benefitType: CouponBenefitType;
  discountMode: CouponDiscountMode;
  discountAmount: string;
  discountPercent: string;
  originalPrice: string;
  discountedPrice: string;
}

export type Coupon={
  id:string;name:string;type:string;start:string;end:string;details:string;image:string;
  publicListing:boolean;singleUse:boolean;code:string;condition:string;
  chance:string;winnerLimit:string;referrals:string;status:'draft'|'saved';
  lotteryHasLimit?:boolean;
  introductionImage?:string;introductionNotes?:string;validityDays?:string;perUserLimit?:string;unlimitedReferrals?:boolean;
} & Partial<CouponEditorSettings>;

export const defaultCouponTimeZone = 'Asia/Taipei';
export const couponTimeZones = [
  { value: 'UTC', label: '(UTC+00:00) UTC' },
  { value: 'Asia/Dubai', label: '(UTC+04:00) Asia/Dubai' },
  { value: 'Asia/Kolkata', label: '(UTC+05:30) Asia/Kolkata' },
  { value: 'Asia/Bangkok', label: '(UTC+07:00) Asia/Bangkok' },
  { value: defaultCouponTimeZone, label: '(UTC+08:00) Asia/Taipei, Singapore' },
  { value: 'Asia/Tokyo', label: '(UTC+09:00) Asia/Tokyo, Seoul' },
];

const couponStartTime = '00:00';
const couponEndTime = '23:59';
const defaultCouponDetails = [
  '使用時請將優惠券出示給店員。',
  '若此券限用一次，完成核銷或誤按使用後都不能恢復。',
  '活動內容與使用期間可能調整或提前結束。',
].join('\n');
const defaultIntroductionNotes = '介紹活動可能調整或提前結束。若以不當方式參加，可能失去領券資格。';
export type RichAsset={id:string;name:string;image:string;template:string;actions:{type:'連結'|'優惠券';value:string;label:string}[]};
export type RewardCard={color:string;goal:number;expiry:string;couponId:string;published:boolean};
export const multiPageActionTypes = ['文字', '網址', '優惠券', '集點卡', '問卷調查'] as const;
export interface MultiPageAsset {
  id: string;
  name: string;
  format?: '商品服務' | '地點' | '人物' | '影像';
  pages: Array<{
    title: string;
    description: string;
    image: string;
    actionLabel: string;
    actionType: typeof multiPageActionTypes[number];
    actionValue: string;
  }>;
}
export interface SurveyAsset {
  id: string;
  name: string;
  description: string;
  start: string;
  end: string;
  friendsOnly?: boolean;
  couponId?: string;
  questions: Array<{ id: string; prompt: string; choices: string[] }>;
}
export interface AdvancedVideoAsset {
  id: string;
  name: string;
  source: string;
  label: string;
  url: string;
}
export interface AssetData {
  coupons: Coupon[];
  richMessages: RichAsset[];
  reward: RewardCard | null;
  multiPageMessages: MultiPageAsset[];
  surveys: SurveyAsset[];
  advancedVideos: AdvancedVideoAsset[];
}
const KEY='linetech.training.assets.v1', EVENT='linetech-assets-change';
const empty:AssetData={coupons:[],richMessages:[],reward:null,multiPageMessages:[],surveys:[],advancedVideos:[]};
export function readAssets():AssetData{try{return {...empty,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{return empty;}}
export function updateAssets(patch:Partial<AssetData>):boolean{try{localStorage.setItem(KEY,JSON.stringify({...readAssets(),...patch}));window.dispatchEvent(new Event(EVENT));return true;}catch{return false;}}
export function useAssets(){const [data,setData]=useState(readAssets);useEffect(()=>{const reload=()=>setData(readAssets());window.addEventListener(EVENT,reload);window.addEventListener('storage',reload);return()=>{window.removeEventListener(EVENT,reload);window.removeEventListener('storage',reload);};},[]);return data;}
export function couponDateTime(date = new Date(), timeZone?: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function couponDate(date = new Date(), timeZone?: string) {
  return couponDateTime(date, timeZone).slice(0, 10);
}

export function addCouponDays(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return Number.isFinite(date.valueOf()) && date.getUTCFullYear() <= 9999
    ? date.toISOString().slice(0, 10)
    : '9999-12-31';
}

export function couponPositiveInteger(value?: string) {
  const number = Number(value);
  return /^\d+$/.test(value ?? '') && Number.isSafeInteger(number) && number > 0 ? number : 0;
}

export function getLotteryWinnerLimit(coupon: Coupon) {
  return coupon.lotteryHasLimit === false ? Infinity : (couponPositiveInteger(coupon.winnerLimit) || Infinity);
}

export function getReferralAcquisitionLimit(coupon: Coupon) {
  return coupon.unlimitedReferrals === true ? Infinity : (couponPositiveInteger(coupon.perUserLimit) || 1);
}

export function couponTimeZoneOffset(timeZone?: string, date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName:'longOffset' });
  const offset = formatter.formatToParts(date).find(part => part.type === 'timeZoneName')?.value;
  return `UTC${offset?.slice(3) || '+00:00'}`;
}

export function getCouponStatus(coupon:Coupon, date = new Date()) {
  if (coupon.status === 'draft') return '草稿';
  const now = couponDateTime(date, coupon.timeZone);
  const start = `${coupon.start}T${coupon.startTime ?? couponStartTime}`;
  const end = `${coupon.end}T${coupon.endTime ?? couponEndTime}`;
  if (now > end) {
    const days = coupon.type === '好友介紹' ? couponPositiveInteger(coupon.validityDays) : 0;
    return days && now <= `${addCouponDays(coupon.end, days)}T${couponEndTime}` ? '介紹時間結束' : '過期';
  }
  return now < start ? '即將生效' : '有效';
}

export function usableCoupons(data:AssetData) {
  return data.coupons.filter(coupon => {
    const status = getCouponStatus(coupon);
    return status === '有效' || status === '即將生效';
  });
}

export function withCouponEditorDefaults(coupon: Coupon): Coupon & CouponEditorSettings {
  return {
    ...coupon,
    startTime:coupon.startTime ?? couponStartTime,
    endTime:coupon.endTime ?? couponEndTime,
    timeZone:coupon.timeZone ?? defaultCouponTimeZone,
    showCode:coupon.showCode ?? Boolean(coupon.code),
    benefitType:coupon.benefitType ?? '折扣',
    discountMode:coupon.discountMode ?? 'none',
    discountAmount:coupon.discountAmount ?? '',
    discountPercent:coupon.discountPercent ?? '',
    originalPrice:coupon.originalPrice ?? '',
    discountedPrice:coupon.discountedPrice ?? '',
  };
}

export function newTrainingCoupon(type: Coupon['type'] = '無條件'): Coupon & CouponEditorSettings {
  const start = couponDate(new Date(), defaultCouponTimeZone);
  return {
    ...withCouponEditorDefaults({
      id:crypto.randomUUID(), name:'', type, start, end:addCouponDays(start, type === '好友介紹' ? 30 : 7),
      details:defaultCouponDetails, image:'', publicListing:false, singleUse:true, code:'', condition:'',
      chance:'1', winnerLimit:'', referrals:'1', status:'draft',
      ...(type === '好友介紹' ? {
        introductionImage:'', introductionNotes:defaultIntroductionNotes, validityDays:'7', perUserLimit:'1', unlimitedReferrals:true,
      } : {}),
    }),
    discountMode:'amount',
  };
}

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const validAmount = (value: string) => /^\d{1,7}$/.test(value);

export function validateCoupon(coupon: Coupon): string {
  if (!coupon.name.trim() || coupon.name.length > 60) return '請輸入 60 字以內的優惠券名稱。';
  if (!['無條件', '抽獎', '好友介紹'].includes(coupon.type)) return '請選擇優惠券領取條件。';
  const startTime = coupon.startTime ?? couponStartTime;
  const endTime = coupon.endTime ?? couponEndTime;
  if (!validDate(coupon.start) || !validDate(coupon.end) || !validTime(startTime) || !validTime(endTime)) {
    return '請設定開始與結束的日期和時間。';
  }
  if (`${coupon.end}T${endTime}` < `${coupon.start}T${startTime}`) {
    return '結束時間須在開始時間當下或之後。';
  }
  if (coupon.timeZone !== undefined && !couponTimeZones.some(zone => zone.value === coupon.timeZone)) {
    return '請選擇優惠券有效期間的時區。';
  }
  if (coupon.details.length > 500) return '使用說明最多 500 字。';
  if (coupon.condition.length > 30) return '使用條件最多 30 字。';
  if (coupon.benefitType && !couponBenefitTypes.includes(coupon.benefitType)) return '請選擇優惠券類型。';
  if (coupon.benefitType === '折扣' || coupon.benefitType === '現金回饋') {
    if (coupon.discountMode === 'amount' && coupon.discountAmount && !validAmount(coupon.discountAmount)) {
      return '金額最多可輸入 7 位數字。';
    }
    if (coupon.discountMode === 'percent' && coupon.discountPercent && !/^\d{1,2}$/.test(coupon.discountPercent)) {
      return '百分比最多可輸入 2 位數字。';
    }
    if (coupon.benefitType === '折扣' && coupon.discountMode === 'strikethrough') {
      const { originalPrice, discountedPrice } = coupon;
      if (originalPrice || discountedPrice) {
        if (!validAmount(originalPrice ?? '') || !validAmount(discountedPrice ?? '')) {
          return '請填寫折扣前與折扣後的價格，各最多 7 位數字。';
        }
        if (Number(discountedPrice) >= Number(originalPrice)) return '折扣後價格需低於折扣前價格。';
      }
    }
  }
  if (coupon.type === '抽獎') {
    const chance = couponPositiveInteger(coupon.chance);
    if (!chance || chance > lotteryChanceMax) return '請選擇 1% 至 99% 的中獎機率。';
    const hasLimit = coupon.lotteryHasLimit ?? Boolean(coupon.winnerLimit);
    if (hasLimit && (!/^\d{1,6}$/.test(coupon.winnerLimit) || !couponPositiveInteger(coupon.winnerLimit))) {
      return '有上限時，請輸入 1 至 999999 位中獎人數。';
    }
  }
  if (coupon.type === '好友介紹') {
    if (!coupon.introductionImage) return '請上傳好友介紹頁的首頁圖片。';
    if ((coupon.introductionNotes?.length ?? 0) > 500) return '介紹頁的注意事項最多 500 字。';
    if (!couponPositiveInteger(coupon.validityDays)) return '請設定自領取日起的有效期間。';
    if (coupon.unlimitedReferrals !== true && !couponPositiveInteger(coupon.perUserLimit)) return '請設定介紹者可領取的數量。';
    if (coupon.unlimitedReferrals !== true && getReferralAcquisitionLimit(coupon) > referralLimitMax) return '可領取數量須為 1 至 30 張。';
  }
  return '';
}

export function saveTrainingCoupon(coupon: Coupon, status: Coupon['status']): boolean {
  if (!coupon.name.trim() || (status === 'saved' && validateCoupon(coupon))) return false;
  const { coupons } = readAssets();
  if (coupons.some(existing => existing.id === coupon.id && existing.status !== 'draft')) return false;
  return updateAssets({
    coupons:[{
      ...coupon, name:coupon.name.trim(), status,
      ...(coupon.type === '好友介紹' ? { singleUse:true, publicListing:false } : {}),
    }, ...coupons.filter(existing => existing.id !== coupon.id)]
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
