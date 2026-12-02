import { useEffect, useState } from 'react';
import type { TypedReplyMessage } from './replyMessageTypes';

export type ReplyScheduleKind = 'period' | 'daily';
export const defaultReplyTimeZone = 'Asia/Taipei';
export const replyTimeZones = [
  { value: defaultReplyTimeZone, label: '(UTC+08:00) Asia/Taipei, Singapore' },
  { value: 'Asia/Tokyo', label: '(UTC+09:00) Asia/Tokyo, Seoul' },
  { value: 'UTC', label: '(UTC+00:00) UTC' },
];

export interface ReplyRule {
  id: string;
  keyword: string;
  reply: string;
  mode: '關鍵字' | '預設回應';
  enabled: boolean;
  title?: string;
  keywords?: string[];
  messages?: string[];
  replyMessages?: TypedReplyMessage[];
  start?: string;
  end?: string;
  scheduleKind?: ReplyScheduleKind;
  timezone?: string;
}
export interface TrainingConfig {
  welcome: string[];
  welcomeMessages?: TypedReplyMessage[];
  welcomeEnabled: boolean;
  autoEnabled: boolean;
  rules: ReplyRule[];
}
const KEY='linetech.training.reply.v1';
const EVENT='linetech-training-reply';
// Taiwan App reference: the initial Default rule is stopped. Its actual content was not shown.
const defaultRule:ReplyRule={id:'oa-default',title:'Default',keyword:'',keywords:[],mode:'預設回應',reply:'',messages:[],enabled:false};
const initial:TrainingConfig={welcome:['歡迎加入好友！'],welcomeEnabled:true,autoEnabled:true,rules:[defaultRule]};
export function readTraining():TrainingConfig {
  try {
    const saved=JSON.parse(localStorage.getItem(KEY)||'{}');
    const rules:ReplyRule[]=Array.isArray(saved.rules)?saved.rules:initial.rules;
    return {...initial,...saved,rules:saved.defaultRuleInitialized||rules.some(r=>r.id==='oa-default'||r.title==='Default')?rules:[defaultRule,...rules]};
  } catch {return initial;}
}
export function updateTraining(patch:Partial<TrainingConfig>):boolean {
  try {localStorage.setItem(KEY,JSON.stringify({...readTraining(),...patch,defaultRuleInitialized:true}));window.dispatchEvent(new Event(EVENT));return true;}catch{return false;}
}
export function useTraining() {
  const [config,setConfig]=useState(readTraining);
  useEffect(()=>{const reload=()=>setConfig(readTraining());window.addEventListener(EVENT,reload);window.addEventListener('storage',reload);return()=>{window.removeEventListener(EVENT,reload);window.removeEventListener('storage',reload);};},[]);
  return config;
}

export function readWelcomeMessages(config: TrainingConfig): TypedReplyMessage[] {
  return config.welcomeMessages ?? config.welcome.map((value, index) => ({
    id: `welcome-text-${index}`, type: '文字', value,
  }));
}
// Normalize only ASCII case and full-/half-width characters; preserve exact message matching.
export function normalizeKeyword(value:string):string {
  return value.replace(/[\uFF01-\uFF5E]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0xFEE0)).replace(/\u3000/g,' ').replace(/[\uFF61-\uFF9F]+/g,s=>s.normalize('NFKC')).toLowerCase();
}
export function ruleKeywords(rule:ReplyRule):string[]{return rule.keywords??(rule.mode==='關鍵字'&&rule.keyword?[rule.keyword]:[]);}
export function ruleMessages(rule:ReplyRule):string[]{return rule.messages??[rule.reply];}

function replyWallClock(now: Date, timezone: string) {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(now);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '';
    return {
      date: `${get('year').padStart(4, '0')}-${get('month')}-${get('day')}`,
      time: `${get('hour')}:${get('minute')}`,
    };
  } catch {
    return null;
  }
}

export function replyScheduleDate(date = new Date(), timezone = defaultReplyTimeZone) {
  return replyWallClock(date, timezone)?.date ?? replyWallClock(date, defaultReplyTimeZone)?.date ?? '';
}

function validScheduleDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validScheduleTime(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidReplySchedule(kind: ReplyScheduleKind, start: string, end: string, timezone = defaultReplyTimeZone) {
  const validRange = kind === 'period'
    ? validScheduleDate(start) && validScheduleDate(end) && start <= end
    : validScheduleTime(start) && validScheduleTime(end) && start !== end;
  return validRange && Boolean(replyWallClock(new Date(0), timezone));
}

export function activeRule(rule:ReplyRule,now=new Date()):boolean {
  if (!rule.enabled) return false;
  const { start, end, scheduleKind } = rule;
  if (!start && !end) return !scheduleKind;
  if (scheduleKind) {
    const wallClock = replyWallClock(now, rule.timezone || defaultReplyTimeZone);
    if (!wallClock) return false;
    if (scheduleKind === 'period') {
      return (!start || validScheduleDate(start) && wallClock.date >= start)
        && (!end || validScheduleDate(end) && wallClock.date <= end);
    }
    if (!start || !end || !validScheduleTime(start) || !validScheduleTime(end)) return false;
    return start <= end
      ? wallClock.time >= start && wallClock.time <= end
      : wallClock.time >= start || wallClock.time <= end;
  }
  // Rules saved before date-only and daily schedules used absolute timestamps.
  return (!start || new Date(start) <= now) && (!end || new Date(end) >= now);
}
export function resolveRule(input:string,config:TrainingConfig,now=new Date()):ReplyRule|null {
  if(!config.autoEnabled||!input.trim())return null;
  const query=normalizeKeyword(input);
  const active=config.rules.filter(r=>activeRule(r,now));
  const exact=active.find(r=>ruleKeywords(r).some(k=>normalizeKeyword(k)===query));
  if(exact)return exact;
  const fallback=active.filter(r=>ruleKeywords(r).length===0);
  // The newer Japanese official app specifies period > daily time > unscheduled.
  const ranked=[fallback.filter(r=>(r.start||r.end)&&r.scheduleKind!=='daily'),fallback.filter(r=>r.scheduleKind==='daily'),fallback.filter(r=>!r.start&&!r.end)];
  const pool=ranked.find(p=>p.length)||[];
  return pool.length?pool[Math.floor(Math.random()*pool.length)]:null;
}
export function resolveReply(input:string,config:TrainingConfig):string|null {
  const r=resolveRule(input,config);return r?ruleMessages(r).map(welcomeText).join('\n'):null;
}
export function welcomeText(text:string) {
  return text.replaceAll('[好友顯示名稱]','王小明').replaceAll('[帳號名稱]','康立全球智能系統');
}
