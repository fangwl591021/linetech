import { useEffect, useState } from 'react';

const prefix = 'linetech.practice.';
const eventName = 'linetech-practice-updated';

export function readFeatureState<T>(key: string, initial: T): T {
  try {
    const stored = localStorage.getItem(prefix + key);
    if (stored === null) return initial;
    const value: unknown = JSON.parse(stored);
    return value !== null && typeof value === typeof initial && Array.isArray(value) === Array.isArray(initial)
      ? value as T
      : initial;
  } catch {
    return initial;
  }
}

export function useFeatureState<T>(key: string, initial: T) {
  const [value, setValue] = useState(() => readFeatureState(key, initial));
  useEffect(() => {
    const reload = () => setValue(readFeatureState(key, initial));
    window.addEventListener(eventName, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(eventName, reload);
      window.removeEventListener('storage', reload);
    };
  }, [key, initial]);

  function write(next: T | ((current: T) => T)) {
    try {
      const updated = typeof next === 'function'
        ? (next as (current: T) => T)(readFeatureState(key, initial))
        : next;
      localStorage.setItem(prefix + key, JSON.stringify(updated));
      setValue(updated);
      window.dispatchEvent(new Event(eventName));
      return true;
    } catch {
      return false;
    }
  }

  return [value, write] as const;
}

export const practiceAccountId = '@k-linkintelligent';

interface AccountSettings {
  name: string;
  status: string;
}

export const defaultAccount: AccountSettings = { name: '康立全球智能系統', status: '' };
export const accountKey = 'account.v1';

export const responseKey = 'response.v1';
export const defaultResponse = { chat: true, webhook: false, endpoint: '' };

export interface Conversation {
  id: string;
  name: string;
  unread: boolean;
  tags: string[];
  messages: { author: 'friend' | 'staff'; text: string }[];
}

export const chatKey = 'chat.v1';
export const initialChats: Conversation[] = [
  { id: '1', name: '王小明', unread: true, tags: [], messages: [{ author: 'friend', text: '您好，請問今天有營業嗎？' }] },
  { id: '2', name: '林小美', unread: true, tags: [], messages: [{ author: 'friend', text: '請問要怎麼使用優惠券？' }] },
  { id: '3', name: '陳小安', unread: false, tags: [], messages: [{ author: 'friend', text: '謝謝，收到商品了！' }] }
];

export const noticeKey = 'notifications.v1';
export const defaultNotice = {
  enabled: true,
  chat: true,
  system: true,
  sound: '預設',
  account: true
};

export interface NotificationDraft {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
}

export const announcementKey = 'announcements.v1';
export const initialAnnouncements: NotificationDraft[] = [];
