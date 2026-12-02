import { useState } from 'react';
import { CouponPreview, grantCampaignCouponForPractice, grantCouponForPractice, type CouponPracticeSession } from './CouponPreview';
import { couponDate, defaultCouponTimeZone, getCouponStatus, type Coupon, type RewardCard } from '../mobile/trainingAssets';
import './reward-practice.css';

interface PracticeProgress {
  points: number;
  firstDay?: string;
  lastDay?: string;
  earned?: boolean;
  couponSession?: CouponPracticeSession;
}

const emptyProgress: PracticeProgress = { points: 0 };

export function rewardPracticeKey(card: RewardCard) {
  return 'linetech.practice.reward.v1:' + JSON.stringify([card.couponId, card.goal, card.expiry]);
}

function readRewardProgress(key: string): PracticeProgress {
  try {
    const progress: PracticeProgress = JSON.parse(sessionStorage.getItem(key) || 'null');
    return progress && Number.isInteger(progress.points) && progress.points >= 0 ? progress : emptyProgress;
  } catch {
    return emptyProgress;
  }
}

function addMonths(day: string, months: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  const [year, month, date] = day.split('-').map(Number);
  const targetMonth = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)).getUTCDate();
  targetMonth.setUTCDate(Math.min(date, lastDay));
  return targetMonth.toISOString().slice(0, 10);
}

function rewardDeadline(card: RewardCard, progress: PracticeProgress) {
  if (card.expiry === '最後一次使用後 6 個月' && progress.lastDay) return addMonths(progress.lastDay, 6);
  if (card.expiry === '首次使用後 1 年' && progress.firstDay) return addMonths(progress.firstDay, 12);
  return '';
}

export function RewardPracticePanel({ card, coupon }: { card: RewardCard; coupon?: Coupon }) {
  const key = rewardPracticeKey(card);
  const [progress, setProgress] = useState(() => readRewardProgress(key));
  const [viewCoupon, setViewCoupon] = useState(false);
  const today = couponDate(new Date(), defaultCouponTimeZone);
  const deadline = rewardDeadline(card, progress);
  const expired = Boolean(deadline && today > deadline);
  const couponStatus = coupon ? getCouponStatus(coupon) : '草稿';
  const availableCoupon = couponStatus === '有效' || couponStatus === '即將生效';

  function save(next: PracticeProgress) {
    setProgress(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      // The open practice screen still works when browser storage is blocked.
    }
  }

  function awardPoint() {
    const day = couponDate(new Date(), defaultCouponTimeZone);
    if (progress.points >= card.goal || (deadline && day > deadline)) return;
    save({ ...progress, points: progress.points + 1, firstDay: progress.firstDay || day, lastDay: day });
  }

  function openRewardCoupon() {
    if (!coupon) return;
    if (!progress.earned) {
      const now = new Date();
      const status = getCouponStatus(coupon, now);
      if (progress.points < card.goal || (deadline && couponDate(now, defaultCouponTimeZone) > deadline) ||
          (status !== '有效' && status !== '即將生效')) return;
      const campaign = coupon.type === '抽獎' || coupon.type === '好友介紹';
      if (campaign) grantCampaignCouponForPractice(coupon);
      save({
        ...progress, earned: true,
        couponSession: campaign ? undefined : grantCouponForPractice(undefined, now, coupon.timeZone),
      });
    }
    setViewCoupon(true);
  }

  if (viewCoupon && coupon) return <div className="reward-practice-coupon">
    <button type="button" className="reward-practice-button" onClick={() => setViewCoupon(false)}>返回集點卡</button>
    <CouponPreview key={coupon.id} coupon={coupon} session={progress.couponSession}
      onSessionChange={couponSession => save({ ...progress, couponSession })} />
  </div>;

  return <section className="reward-practice-card" aria-label="集點卡練習">
    <h3>集點卡</h3>
    <div className="stamp-preview" style={{ background: card.color }}>
      <div className="stamp-dots" aria-hidden="true">
        {Array.from({ length: card.goal }, (_, index) => <i key={index} className={index < progress.points ? 'earned' : ''} />)}
      </div>
      <strong role="status">{progress.points} / {card.goal} 點</strong>
    </div>
    <p>有效期限 {card.expiry}{deadline && '（至 ' + deadline.replaceAll('-', '/') + '）'}</p>
    {coupon && <p>滿點禮 {coupon.name}</p>}
    {expired && <p role="status">這張集點卡的點數已到期。</p>}
    {!progress.earned && !availableCoupon && <p>目前沒有可領取的滿點禮。</p>}
    <button type="button" className="reward-practice-button" disabled={expired || progress.points >= card.goal}
      onClick={awardPoint}>模擬發放 1 點</button>
    <button type="button" className="reward-practice-button" disabled={!coupon ||
      (!progress.earned && (expired || progress.points < card.goal || !availableCoupon))}
      onClick={openRewardCoupon}>{progress.earned ? '查看已領取的滿點禮' : '領取滿點禮'}</button>
    {expired && <button type="button" className="reward-practice-button" onClick={() => save(emptyProgress)}>重新開始集點練習</button>}
  </section>;
}
