import { useState } from 'react';
import type { AutoReplyScheduleValue } from './AutoReplySchedule';
import { describeReplyMessage, replyMessagesValid, toTypedReplyMessage, type TypedReplyMessage } from './replyMessageTypes';
import { normalizeKeyword, readTraining, ruleKeywords, ruleMessages, updateTraining, useTraining, type ReplyRule } from './trainingState';

function editableMessages(rule: ReplyRule) {
  return rule.replyMessages ?? ruleMessages(rule).filter(message => message.trim()).map(toTypedReplyMessage);
}

export function savedReplySchedule(rule: ReplyRule): AutoReplyScheduleValue | null {
  if (!rule.start && !rule.end) return null;
  return { kind: rule.scheduleKind, start: rule.start ?? '', end: rule.end ?? '', timeZone: rule.timezone };
}

export function replyScheduleLabel(schedule: AutoReplyScheduleValue | null) {
  if (!schedule) return '不設定';
  if (schedule.kind === 'daily') return `${schedule.start}–${schedule.end}`;
  return [schedule.start, schedule.end].filter(Boolean).map(date => date.slice(0, 10).replaceAll('-', '/')).join('–');
}

export function useAutoReplyEditor() {
  const config = useTraining();
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keyword, setKeyword] = useState('');
  const [messages, setMessages] = useState<TypedReplyMessage[]>([]);
  const [mode, setMode] = useState<ReplyRule['mode']>('預設回應');
  const [schedule, setSchedule] = useState<AutoReplyScheduleValue | null>(null);

  function start(rule?: ReplyRule) {
    setEditId(rule?.id ?? null);
    setTitle(rule ? rule.title || rule.keyword || '自動回應' : '');
    setKeywords(rule ? ruleKeywords(rule) : []);
    setKeyword('');
    setMessages(rule ? editableMessages(rule) : []);
    setMode(rule?.mode ?? '預設回應');
    setSchedule(rule ? savedReplySchedule(rule) : null);
  }

  function changeMode(next: ReplyRule['mode']) {
    setMode(next);
    if (next === '預設回應') setKeyword('');
  }

  function addKeyword() {
    const value = keyword.trim();
    if (!value) return '';
    if (keywords.length >= 51) return '最多登錄 51 個關鍵字';
    if (/\p{Extended_Pictographic}/u.test(value)) return '關鍵字不支援表情符號';
    if (keywords.some(item => normalizeKeyword(item) === normalizeKeyword(value))) return '關鍵字已登錄';
    setKeywords(current => [...current, value]);
    setKeyword('');
    return '';
  }

  const settingsError = !title.trim() ? '請輸入標題'
    : mode === '關鍵字' && (!keywords.length || keyword.trim()) ? '請完成關鍵字登錄' : '';
  const valid = !settingsError && replyMessagesValid(messages);

  function save(enabled: boolean) {
    if (!valid) return settingsError || '請完成回應訊息內容';
    const current = readTraining().rules;
    if (editId && !current.some(rule => rule.id === editId)) return '這則回應已移除，請返回列表';
    const texts = messages.map(describeReplyMessage);
    const rule: ReplyRule = {
      id: editId ?? crypto.randomUUID(),
      title: title.trim(),
      mode,
      keyword: mode === '關鍵字' ? keywords[0] : '',
      keywords: mode === '關鍵字' ? keywords : [],
      reply: texts[0],
      messages: texts,
      replyMessages: messages,
      enabled,
      start: schedule?.start || undefined,
      end: schedule?.end || undefined,
      scheduleKind: schedule?.kind,
      timezone: schedule?.timeZone,
    };
    return updateTraining({ rules: [...current.filter(item => item.id !== rule.id), rule] }) ? '' : '本機儲存失敗';
  }

  function toggleRule(id: string) {
    const rules = readTraining().rules;
    const rule = rules.find(item => item.id === id);
    if (!rule) return '找不到這則回應';
    if (!rule.enabled && !replyMessagesValid(editableMessages(rule))) return '請先設定回應訊息內容';
    return updateTraining({ rules: rules.map(item => item.id === id ? { ...item, enabled: !item.enabled } : item) })
      ? '' : '儲存失敗';
  }

  function removeRule(id: string) {
    return updateTraining({ rules: readTraining().rules.filter(rule => rule.id !== id) }) ? '' : '刪除失敗';
  }

  return {
    config, editId, title, setTitle, keywords, setKeywords, keyword, setKeyword, messages, setMessages,
    mode, changeMode, schedule, setSchedule, start, settingsError, valid, addKeyword, save, toggleRule, removeRule,
  };
}
