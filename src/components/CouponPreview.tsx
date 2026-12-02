import { useState } from 'react';
import { couponDate, getCouponStatus, type Coupon } from '../mobile/trainingAssets';
import '../coupon-preview.css';

interface PracticeClaim {
  date: string;
  redemptionCount: number;
}

export interface CouponPracticeSession {
  claims?: PracticeClaim[];
  draw?: 'won' | 'lost';
  referrals?: number;
}

interface CouponPreviewProps {
  coupon: Coupon;
  session?: CouponPracticeSession;
  onSessionChange?: (session: CouponPracticeSession) => void;
  asOf?: Date;
}

function addDays(day: string, days: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return Number.isFinite(date.valueOf()) && date.getUTCFullYear() <= 9999
    ? date.toISOString().slice(0, 10)
    : '9999-12-31';
}

function positiveInteger(value?: string) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : 0;
}

export function grantCouponForPractice(session: CouponPracticeSession = {}, asOf = new Date()): CouponPracticeSession {
  return {
    ...session,
    claims: [...(session.claims ?? []), { date: couponDate(asOf), redemptionCount: 0 }]
  };
}

export function CouponPreview({ coupon, session, onSessionChange, asOf = new Date() }: CouponPreviewProps) {
  const [localSession, setLocalSession] = useState<CouponPracticeSession>({});
  const practice = session ?? localSession;
  const updatePractice = onSessionChange ?? setLocalSession;
  const claims = practice.claims ?? [];
  const referrals = practice.referrals ?? 0;
  const status = getCouponStatus(coupon, asOf);
  const today = couponDate(asOf);
  const isReferral = coupon.type === '好友介紹';
  const isLottery = coupon.type === '抽獎';
  const validityDays = isReferral ? positiveInteger(coupon.validityDays) : 0;
  const maxClaims = isReferral ? positiveInteger(coupon.perUserLimit) || 1 : 1;
  const referralsPerClaim = isReferral && !validityDays ? positiveInteger(coupon.referrals) || 1 : 1;
  const mayClaim = status === '有效' && claims.length < maxClaims;
  const mayClaimReferral = mayClaim && isReferral && referrals >= (claims.length + 1) * referralsPerClaim;
  const windowFor = (claim: PracticeClaim) => validityDays
    ? { start: addDays(claim.date, 1), end: addDays(claim.date, validityDays) }
    : { start: coupon.start, end: coupon.end };
  const unusedClaims = claims.filter(claim => !coupon.singleUse || claim.redemptionCount === 0);
  const availableClaimIndex = claims.findIndex(claim => {
    if (status === '草稿' || (coupon.singleUse && claim.redemptionCount > 0)) return false;
    const { start, end } = windowFor(claim);
    return Boolean(start && end && start <= today && today <= end);
  });
  const nextStart = unusedClaims.map(claim => windowFor(claim).start).find(day => day > today);
  const lastClaim = claims.at(-1);
  const redemptions = claims.reduce((sum, claim) => sum + claim.redemptionCount, 0);
  let result = '';
  if (claims.length) {
    if (!unusedClaims.length) result = '已核銷';
    else if (availableClaimIndex >= 0) result = redemptions ? `已核銷 ${redemptions} 次` : '已領取優惠券';
    else if (nextStart) result = `已領取，${nextStart} 起可使用`;
    else result = '已超過優惠券使用期間';
  } else if (practice.draw === 'lost') {
    result = '本次未中獎';
  } else if (status === '即將生效') {
    result = '尚未到領取期間';
  } else if (status === '過期' || status === '介紹時間結束') {
    result = '領取期間已結束';
  }

  const claim = () => updatePractice(grantCouponForPractice(practice, asOf));
  const redeem = () => {
    updatePractice({
      ...practice,
      claims: claims.map((entry, index) => index === availableClaimIndex
        ? { ...entry, redemptionCount: entry.redemptionCount + 1 }
        : entry)
    });
  };
  const draw = () => {
    if (Math.random() * 100 < Number(coupon.chance)) {
      updatePractice({ ...grantCouponForPractice(practice, asOf), draw: 'won' });
    } else {
      updatePractice({ ...practice, draw: 'lost' });
    }
  };

  return (
    <article className="coupon-preview" aria-label="優惠券預覽">
      <header className="coupon-preview-heading">
        <div className="coupon-preview-meta">
          <span>{coupon.type}優惠券</span>
          <span>{status === '草稿' ? '草稿預覽' : status}</span>
        </div>
        <h3>{coupon.name.trim() || '未命名優惠券'}</h3>
      </header>

      {isReferral && coupon.introductionImage && (
        <details className="coupon-preview-introduction">
          <summary>查看好友介紹頁圖片</summary>
          <img className="coupon-preview-media" src={coupon.introductionImage} alt="好友介紹頁圖片" />
        </details>
      )}
      {coupon.image && <img className="coupon-preview-media" src={coupon.image} alt="優惠券主要圖片" />}

      <dl className="coupon-preview-facts">
        <div>
          <dt>{isReferral && validityDays ? '介紹與領取期間' : '有效期間'}</dt>
          <dd>{coupon.start && coupon.end ? `${coupon.start} ～ ${coupon.end}` : '尚未設定'}</dd>
        </div>
        {validityDays > 0 && (
          <div>
            <dt>使用期間</dt>
            <dd>{lastClaim
              ? `${windowFor(lastClaim).start} ～ ${windowFor(lastClaim).end}`
              : `自領取隔日起 ${validityDays} 天`}</dd>
          </div>
        )}
        <div>
          <dt>使用次數</dt>
          <dd>{coupon.singleUse ? '限用一次' : '可重複使用'}</dd>
        </div>
        {isReferral && coupon.perUserLimit && (
          <div><dt>每人領取上限</dt><dd>{maxClaims} 張</dd></div>
        )}
        {coupon.code && claims.length > 0 && (
          <div><dt>優惠券序號</dt><dd>{coupon.code}</dd></div>
        )}
      </dl>

      {coupon.details && <p className="coupon-preview-copy">{coupon.details}</p>}
      {coupon.condition && (
        <section className="coupon-preview-terms">
          <h4>使用條件</h4>
          <p className="coupon-preview-copy">{coupon.condition}</p>
        </section>
      )}

      {status !== '草稿' && (
        <div className="coupon-preview-practice">
          {practice.draw === 'won' && <p>模擬中獎</p>}
          <p className="coupon-preview-result" role="status">{result}</p>
          {mayClaim && isReferral && referrals < maxClaims * referralsPerClaim && (
            <button type="button" onClick={() => updatePractice({ ...practice, referrals: referrals + 1 })}>
              模擬介紹一位新好友
            </button>
          )}
          {mayClaim && isReferral && referrals > 0 && (
            <p>已完成 {referrals} 位首次加入的好友介紹</p>
          )}
          {mayClaim && isLottery && !practice.draw && (
            <button type="button" onClick={draw}>模擬抽獎</button>
          )}
          {mayClaim && (!isReferral && !isLottery || mayClaimReferral) && (
            <button type="button" onClick={claim}>領取優惠券</button>
          )}
          {availableClaimIndex >= 0 && (
            <button type="button" onClick={redeem}>模擬核銷</button>
          )}
        </div>
      )}
      <small className="coupon-preview-note">領取與核銷只會記錄在目前的教學模擬中。</small>
    </article>
  );
}
