import { couponDate } from './trainingAssets';
import { welcomeMessageTypes, type TypedReplyMessage } from './replyMessageTypes';

export const broadcastRecordKey = 'linetech.mobile.broadcast.v3';
export const legacyBroadcastRecordKey = 'linetech.mobile.broadcast.v2';
export const broadcastStatuses = ['已預約傳送', '草稿', '已傳送', '無法傳送'] as const;
export type BroadcastStatus = typeof broadcastStatuses[number];
export const broadcastMessageLimit = 3;
export const broadcastMonthlyQuota = 200;

export const audienceChoices = {
  加入好友期間: ['未滿 30 天', '30 天以上'],
  性別: ['女性', '男性'],
  年齡: ['20–24 歲', '25–29 歲', '30–34 歲', '35–39 歲', '40–44 歲'],
  作業系統: ['iOS', 'Android'],
  地區: ['臺北市', '新北市', '桃園市', '臺中市', '臺南市', '高雄市', '其他縣市'],
} as const;
export type AudienceField = keyof typeof audienceChoices;
export type AudienceFilters = Partial<Record<AudienceField, string>>;
export const audienceFields = Object.keys(audienceChoices) as AudienceField[];

export interface BroadcastSettings {
  scheduled: boolean;
  scheduleTime: string;
  audience: '所有好友' | '依屬性篩選';
  audienceSize: 12 | 120;
  filters: AudienceFilters;
  filterName: string;
  postToFeed: boolean;
  limitEnabled: boolean;
  limitCount: string;
}

export interface BroadcastRecord extends BroadcastSettings {
  id: string;
  status: BroadcastStatus;
  messages: TypedReplyMessage[];
  updatedAt: string;
  recipients?: number;
  deliveredAt?: string;
  failure?: string;
}

export const defaultBroadcastSettings: BroadcastSettings = {
  scheduled: false, scheduleTime: '', audience: '所有好友', audienceSize: 12,
  filters: {}, filterName: '', postToFeed: false, limitEnabled: false, limitCount: '12',
};

type LegacyRecord = Omit<BroadcastRecord, 'messages'> & {
  slots?: Array<TypedReplyMessage['type'] | null>;
  values?: Record<number, string>;
  photos?: Record<number, string>;
};

export function readBroadcastRecords(): BroadcastRecord[] {
  try {
    const stored = localStorage.getItem(broadcastRecordKey) ?? localStorage.getItem(legacyBroadcastRecordKey);
    const records: unknown = JSON.parse(stored ?? '[]');
    if (!Array.isArray(records)) return [];
    return records.flatMap((record: BroadcastRecord | LegacyRecord) => {
      if (!record || typeof record.id !== 'string' || !broadcastStatuses.includes(record.status)) return [];
      if ('messages' in record && Array.isArray(record.messages)) return [{ ...defaultBroadcastSettings, ...record }];
      const legacy = record as LegacyRecord;
      if (!Array.isArray(legacy.slots)) return [];
      const { slots, values, photos, ...settings } = legacy;
      const messages = slots.flatMap((type, index) => type && welcomeMessageTypes.includes(type)
        ? [{ type, id: legacy.id + '-' + index, value: String(type === '照片' ? photos?.[index] ?? '' : values?.[index] ?? '') }]
        : []);
      return [{ ...defaultBroadcastSettings, ...settings, messages }];
    });
  } catch {
    return [];
  }
}

export function writeBroadcastRecords(records: BroadcastRecord[]) {
  try {
    localStorage.setItem(broadcastRecordKey, JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}

export function scheduledBroadcastTime(value: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? Date.parse(value + ':00+08:00') : NaN;
}

const taipeiDateTime = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
export function broadcastTimeLabel(value?: string) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? taipeiDateTime.format(date) : '—';
}

const sampleFriends = Array.from({ length: 120 }, (_, index) => ({
  加入好友期間: audienceChoices.加入好友期間[Math.floor(index / 4) % 2],
  性別: audienceChoices.性別[index % 2],
  年齡: audienceChoices.年齡[Math.floor(index / 8) % 5],
  作業系統: audienceChoices.作業系統[Math.floor(index / 2) % 2],
  地區: audienceChoices.地區[Math.floor(index / 5) % 7],
}));

export function estimateBroadcastAudience(settings: BroadcastSettings) {
  if (settings.audience === '所有好友') return settings.audienceSize;
  return sampleFriends.slice(0, settings.audienceSize).filter(friend =>
    audienceFields.every(field => !settings.filters[field] || friend[field] === settings.filters[field])).length;
}

export function broadcastAudienceError(settings: BroadcastSettings) {
  if (settings.audience === '依屬性篩選') {
    if (settings.audienceSize < 100) return '依屬性篩選需要至少 100 位目標好友。';
    if (estimateBroadcastAudience(settings) < 50) return '設定屬性時，推測目標好友至少需 50 位。';
  }
  if (settings.limitEnabled && (!/^\d+$/.test(settings.limitCount) ||
      Number(settings.limitCount) < 1 || Number(settings.limitCount) > settings.audienceSize)) {
    return '請輸入 1 至 ' + settings.audienceSize + ' 則。';
  }
  return '';
}

export function broadcastRecipients(settings: BroadcastSettings) {
  const estimate = estimateBroadcastAudience(settings);
  return settings.limitEnabled ? Math.min(estimate, Number(settings.limitCount)) : estimate;
}

export function broadcastMonthlyUsed(records: BroadcastRecord[], date: Date) {
  const month = couponDate(date, 'Asia/Taipei').slice(0, 7);
  return records.reduce((total, record) => {
    if (record.status !== '已傳送') return total;
    const sentAt = new Date(record.deliveredAt || record.updatedAt);
    if (!Number.isFinite(sentAt.getTime()) || couponDate(sentAt, 'Asia/Taipei').slice(0, 7) !== month) return total;
    return total + (record.recipients ?? broadcastRecipients(record));
  }, 0);
}

export function deliverBroadcast(
  record: BroadcastRecord, records: BroadcastRecord[], date: Date, messagesValid: boolean
): BroadcastRecord {
  const recipients = broadcastRecipients(record);
  const failure = broadcastAudienceError(record) ||
    (!messagesValid ? '訊息內容或素材已無法使用。' : '') ||
    (broadcastMonthlyUsed(records, date) + recipients > broadcastMonthlyQuota ? '本月教學訊息額度不足。' : '');
  return failure ? { ...record, status: '無法傳送', recipients: 0, failure }
    : { ...record, status: '已傳送', recipients, deliveredAt: date.toISOString(), failure: undefined };
}

export function settleScheduledBroadcasts(
  records: BroadcastRecord[], now: number,
  hasMessages: (messages: TypedReplyMessage[], date: Date) => boolean
) {
  const due = records.flatMap(record => {
    const time = scheduledBroadcastTime(record.scheduleTime);
    return record.status === '已預約傳送' && Number.isFinite(time) && time <= now ? [{ record, time }] : [];
  }).sort((left, right) => left.time - right.time);
  if (!due.length) return records;
  return due.reduce((current, { record, time }) => {
    const date = new Date(time);
    const result = deliverBroadcast(record, current, date, hasMessages(record.messages, date));
    return current.map(entry => entry.id === record.id ? result : entry);
  }, records);
}
