import { useCallback, useSyncExternalStore } from 'react';

export interface PracticeClaim {
  date: string;
  redemptionCount: number;
}

export interface CouponPracticeSession {
  claims?: PracticeClaim[];
  draw?: 'won' | 'lost';
  prizeOpened?: boolean;
  resultDismissed?: boolean;
}

interface CampaignPractice {
  participants: CouponPracticeSession[];
  participant: number;
  introduction?: 'shared' | 'ineligible' | 'outside' | 'joined';
}

const initial: CampaignPractice = { participants: [{}], participant: 0 };
const practiceByCoupon = new Map<string, CampaignPractice>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useCampaignPractice(couponId: string | null) {
  const snapshot = useCallback(() => couponId ? practiceByCoupon.get(couponId) ?? initial : initial, [couponId]);
  const campaign = useSyncExternalStore(subscribe, snapshot);

  return { campaign, update: (change: (current: CampaignPractice) => CampaignPractice) => {
    if (couponId) updateCampaignPractice(couponId, change);
  } };
}

export function updateCampaignPractice(couponId: string, change: (current: CampaignPractice) => CampaignPractice) {
  const current = practiceByCoupon.get(couponId) ?? initial;
  const next = change(current);
  if (next === current) return;
  practiceByCoupon.set(couponId, next);
  listeners.forEach(notify => notify());
}

export function updateParticipant(current: CampaignPractice, participant: CouponPracticeSession) {
  const participants = [...current.participants];
  participants[current.participant] = participant;
  return { ...current, participants };
}
