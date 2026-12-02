export const audienceTypes = {
  'chat-label': '聊天標籤受眾',
  channel: '加入管道受眾',
  uid: '使用者識別碼上傳',
  click: '點擊再行銷受眾',
  exposure: '曝光再行銷受眾',
  web: '網站流量受眾',
  'menu-click': '圖文選單點擊再行銷受眾',
  'menu-exposure': '圖文選單曝光再行銷受眾',
} as const;

export type AudienceType = keyof typeof audienceTypes;
export type PracticeAudience = {
  id: string;
  name: string;
  type: AudienceType;
  source: string;
  count: number;
  expires: string;
};

export const friendChannels = ['LINE 搜尋', '行動條碼', '好友分享', '官方網站'] as const;
export const campaignZones = {
  'Asia/Taipei': '+08:00',
  'Asia/Tokyo': '+09:00',
  UTC: '+00:00',
} as const;
export type CampaignZone = keyof typeof campaignZones;

export const branchValues = {
  region: ['北部', '中部', '南部', '東部及離島'],
  gender: ['女性', '男性'],
  age: ['18–24 歲', '25–34 歲', '35–44 歲', '45 歲以上'],
  os: ['iOS', 'Android'],
} as const;

export type CampaignStatus = 'draft' | 'active' | 'stopped' | 'archived';
export const campaignStatuses: Record<CampaignStatus, string> = {
  draft: '草稿', active: '啟用中', stopped: '停用中', archived: '封存',
};

export type CampaignStep = {
  id: string;
  title: string;
  message: string;
  waitDays: number;
  sendHour: string;
  sendUntil?: string;
};
export type CampaignBranch = {
  label: string;
  kind: 'audience' | keyof typeof branchValues;
  values: string[];
  matched: CampaignStep[];
  other: CampaignStep[];
};
export type PracticeCampaign = {
  id: string;
  name: string;
  status: CampaignStatus;
  zone: CampaignZone;
  startAt: string;
  endAt: string;
  trigger: 'friend' | 'audience';
  channel: string;
  audienceIds: string[];
  steps: CampaignStep[];
  branch?: CampaignBranch;
};

export const trackingKinds = { page: '瀏覽頁面', conversion: '轉換', custom: '自訂事件' } as const;
export type TrackingKind = keyof typeof trackingKinds;
export type TrackingRule = {
  id: string;
  name: string;
  description: string;
  kind: TrackingKind;
  value: string;
  days: number;
};
export type TrackingEvent = { id: string; ruleIds: string[]; kind: TrackingKind; url: string; event: string; at: string };

export type CampaignPractice = {
  audiences: PracticeAudience[];
  campaigns: PracticeCampaign[];
  trackingEnabled: boolean;
  trackingRules: TrackingRule[];
  trackingEvents: TrackingEvent[];
};

const storageKey = 'linetech.campaign-practice.v1';
const initial: CampaignPractice = {
  audiences: [], campaigns: [], trackingEnabled: false, trackingRules: [], trackingEvents: [],
};

export function readCampaignPractice(): CampaignPractice {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '{}');
    return {
      audiences: Array.isArray(data.audiences) ? data.audiences : [],
      campaigns: Array.isArray(data.campaigns) ? data.campaigns : [],
      trackingEnabled: data.trackingEnabled === true,
      trackingRules: Array.isArray(data.trackingRules) ? data.trackingRules : [],
      trackingEvents: Array.isArray(data.trackingEvents) ? data.trackingEvents : [],
    };
  } catch {
    return initial;
  }
}

export function saveCampaignPractice(update: (practice: CampaignPractice) => CampaignPractice) {
  const next = update(readCampaignPractice());
  localStorage.setItem(storageKey, JSON.stringify(next));
  return next;
}

export function dateAtZone(date: Date, zone: CampaignZone = 'Asia/Taipei') {
  const offset = campaignZones[zone];
  const hours = Number(offset.slice(1, 3));
  return new Date(date.getTime() + (offset.startsWith('-') ? -hours : hours) * 3600_000).toISOString().slice(0, 16);
}

export function audienceStatus(audience: PracticeAudience, now = new Date()) {
  if (audience.expires && audience.expires < dateAtZone(now).slice(0, 10)) return '過期';
  const minimum = audience.type === 'uid' || audience.type === 'chat-label' ? 2 : 50;
  return audience.count >= minimum ? '可用' : '準備中';
}

export function eligibleAudience(audience: PracticeAudience, now = new Date()) {
  return audience.type !== 'web' && audienceStatus(audience, now) === '可用';
}

export function tagEvents(practice: CampaignPractice, rule: TrackingRule, now = Date.now()) {
  return practice.trackingEvents.filter(event =>
    event.ruleIds.includes(rule.id) && Date.parse(event.at) >= now - rule.days * 86_400_000);
}

export function matchesTrackingRule(rule: TrackingRule, event: Pick<TrackingEvent, 'kind' | 'url' | 'event'>) {
  if (rule.kind !== event.kind) return false;
  if (rule.kind === 'custom') return event.event === rule.value;
  return !rule.value || event.url.includes(rule.value);
}

export function createStep(): CampaignStep {
  return { id: crypto.randomUUID(), title: '', message: '', waitDays: 1, sendHour: '' };
}

export function newCampaign(): PracticeCampaign {
  return {
    id: crypto.randomUUID(), name: '', status: 'draft', zone: 'Asia/Taipei', startAt: '', endAt: '',
    trigger: 'friend', channel: '', audienceIds: [], steps: [createStep()],
  };
}

function validDateTime(value: string) {
  const time = Date.parse(value + 'Z');
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 16) === value;
}

export function validateCampaign(campaign: PracticeCampaign, audiences: PracticeAudience[], complete: boolean) {
  if (!campaign.name.trim() || campaign.name.trim().length > 50) return '請輸入 50 字以內的情境名稱。';
  const { startAt, endAt } = campaign;
  if (startAt && !validDateTime(startAt) || endAt && !validDateTime(endAt) || startAt && endAt && endAt < startAt) {
    return '請確認有效期間，結束時間不得早於開始時間。';
  }
  if (!complete) return '';
  const validAudiences = (ids: string[]) => ids.length > 0 && ids.length <= 10 &&
    ids.every(id => audiences.some(audience => audience.id === id && eligibleAudience(audience)));
  if (campaign.trigger === 'audience' && !validAudiences(campaign.audienceIds)) return '請選擇 1 至 10 個可用的受眾。';
  const branch = campaign.branch;
  if (branch && (!branch.label.trim() || branch.label.trim().length > 50 ||
    (branch.kind === 'audience' ? !validAudiences(branch.values) :
      branch.values.length !== 1 || !(branchValues[branch.kind] as readonly string[]).includes(branch.values[0])))) {
    return '請輸入分歧名稱並設定條件。';
  }
  const chains = branch ? [campaign.steps, branch.matched, branch.other] : [campaign.steps];
  const steps = chains.flat();
  if (!steps.length || chains.some(chain => chain.length > 10)) return '請設定至少 1 則訊息，每段最多 10 則。';
  if (steps.some(step => !step.title.trim() || step.title.length > 50 || !step.message.trim() || step.message.length > 500 ||
    !Number.isInteger(step.waitDays) || step.waitDays < 1 || step.waitDays > 30)) {
    return '請填寫每個步驟的名稱及文字，間隔為 1 至 30 天。';
  }
  const validClock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (steps.some(step => (step.sendHour && !validClock.test(step.sendHour)) ||
    (step.sendUntil && (!validClock.test(step.sendUntil) || !step.sendHour || step.sendUntil === step.sendHour)))) {
    return '發送時段需要不同的開始與結束時間。';
  }
  return '';
}

export type PracticeRecipient = {
  triggerAt: string;
  channel: string;
  audiences: string[];
  attributes: { [Key in keyof typeof branchValues]: string };
};

export function simulateCampaign(campaign: PracticeCampaign, recipient: PracticeRecipient) {
  const { triggerAt } = recipient;
  if (!validDateTime(triggerAt)) return { deliveries: [], note: '請選擇有效的觸發時間。' };
  if (campaign.startAt && triggerAt < campaign.startAt || campaign.endAt && triggerAt > campaign.endAt) {
    return { deliveries: [], note: '觸發時間不在情境有效期間內。' };
  }
  const isInAudience = (ids: string[]) => ids.some(id => recipient.audiences.includes(id));
  if (campaign.trigger === 'friend' ? Boolean(campaign.channel && campaign.channel !== recipient.channel) : !isInAudience(campaign.audienceIds)) {
    return { deliveries: [], note: '這位練習好友不符合觸發條件。' };
  }
  const branch = campaign.branch;
  const matches = branch && (branch.kind === 'audience'
    ? isInAudience(branch.values) : branch.values.includes(recipient.attributes[branch.kind]));
  const steps = [...campaign.steps, ...(branch ? matches ? branch.matched : branch.other : [])];
  let wallClock = Date.parse(triggerAt + 'Z');
  const deliveries = steps.map(step => {
    wallClock += step.waitDays * 86_400_000;
    if (step.sendHour) {
      const target = new Date(wallClock).toISOString();
      const time = target.slice(11, 16);
      const opening = Date.parse(target.slice(0, 10) + 'T' + step.sendHour + 'Z');
      const closes = step.sendUntil;
      if (!closes) wallClock = opening < wallClock ? opening + 86_400_000 : opening;
      else if (step.sendHour < closes) {
        if (time < step.sendHour) wallClock = opening;
        else if (time > closes) wallClock = opening + 86_400_000;
      } else if (time > closes && time < step.sendHour) wallClock = opening;
    }
    return { ...step, at: new Date(wallClock).toISOString().slice(0, 16) };
  });
  return {
    deliveries,
    note: branch ? (matches ? branch.label : '其他分歧') : (deliveries.length ? '符合觸發條件' : '此流程沒有待發送訊息'),
  };
}
