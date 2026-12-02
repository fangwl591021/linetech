import { useEffect, useState } from 'react';
import { couponDate, couponTimeZoneOffset, getCouponStatus, type Coupon } from '../mobile/trainingAssets';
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

interface CouponContentProps {
  coupon: Coupon;
  design?: boolean;
  status?: ReturnType<typeof getCouponStatus>;
  serialVisible?: boolean;
  referralValidity?: string;
}

const amountFormatter = new Intl.NumberFormat('zh-TW');

function formatMoney(value?: string) {
  return amountFormatter.format(positiveInteger(value));
}

function formatDate(day: string) {
  return day.replaceAll('-', '/');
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

export function grantCouponForPractice(
  session: CouponPracticeSession = {},
  asOf = new Date(),
  timeZone?: Coupon['timeZone'],
): CouponPracticeSession {
  return {
    ...session,
    claims: [...(session.claims ?? []), { date: couponDate(asOf, timeZone), redemptionCount: 0 }]
  };
}

function OfferValue({ coupon }: { coupon: Coupon }) {
  const cashback = coupon.benefitType === '現金回饋';
  if ((!cashback && coupon.benefitType !== '折扣') || coupon.discountMode === 'none') return null;

  if (!cashback && coupon.discountMode === 'strikethrough') {
    return <p className="coupon-preview-benefit">
      <del>{formatMoney(coupon.originalPrice)} 元</del>
      {' '}
      <strong>{formatMoney(coupon.discountedPrice)}</strong> 元
    </p>;
  }

  const label = cashback ? '回饋' : '折抵';
  return coupon.discountMode === 'percent'
    ? <p className="coupon-preview-benefit">{label} <strong>{positiveInteger(coupon.discountPercent)}</strong>%</p>
    : <p className="coupon-preview-benefit">{label} <strong>{formatMoney(coupon.discountAmount)}</strong> 元</p>;
}

function CouponContent({ coupon, design = false, status, serialVisible = false, referralValidity }: CouponContentProps) {
  const relativeValidity = coupon.type === '好友介紹' ? positiveInteger(coupon.validityDays) : 0;
  const expiration = `${formatDate(coupon.end)} ${coupon.endTime || '23:59'}`;
  let period = '尚未設定';
  if (coupon.end && coupon.start) {
    period = relativeValidity
      ? `${formatDate(coupon.start)} ${coupon.startTime || '00:00'} ～ ${expiration}`
      : `至${expiration}止`;
  }
  const timeZoneOffset = coupon.timeZone ? couponTimeZoneOffset(coupon.timeZone) : '';
  const showCode = coupon.showCode ?? Boolean(coupon.code);

  return <>
    <header className="coupon-preview-heading">
      {status && <div className="coupon-preview-meta">
        <span>{coupon.type}優惠券</span>
        <span>{status === '草稿' ? '草稿預覽' : status}</span>
      </div>}
      <div className="coupon-preview-tags">
        {coupon.benefitType && <span className="coupon-preview-type">{coupon.benefitType}</span>}
        <span className="coupon-preview-usage">{coupon.singleUse ? '限單次使用' : '不限次數'}</span>
      </div>
      <h3>{coupon.name.trim() || (design ? '例：LINE好友專屬優惠券' : '未命名優惠券')}</h3>
      <OfferValue coupon={coupon} />
    </header>

    {coupon.type === '好友介紹' && coupon.introductionImage && (
      <details className="coupon-preview-introduction">
        <summary>查看好友介紹頁圖片</summary>
        <img className="coupon-preview-media" src={coupon.introductionImage} alt="好友介紹頁圖片" />
      </details>
    )}
    {coupon.image && <img className="coupon-preview-media" src={coupon.image} alt="優惠券主要圖片" />}

    <dl className="coupon-preview-facts">
      <div>
        <dt>{relativeValidity ? '介紹與領取期間' : '有效期間'}</dt>
        <dd>{period}</dd>
      </div>
      {relativeValidity > 0 && (
        <div>
          <dt>使用期間</dt>
          <dd>{referralValidity || `自領取隔日起 ${relativeValidity} 天`}</dd>
        </div>
      )}
      {coupon.type === '好友介紹' && coupon.perUserLimit && (
        <div><dt>每人領取上限</dt><dd>{coupon.perUserLimit} 張</dd></div>
      )}
      {showCode && serialVisible && coupon.code && (
        <div><dt>優惠券序號</dt><dd>{coupon.code}</dd></div>
      )}
    </dl>
    {timeZoneOffset && <small className="coupon-preview-note">有效期間以 {timeZoneOffset} 為準。</small>}

    {coupon.details && (
      <section className="coupon-preview-terms">
        <h4>使用說明</h4>
        <p className="coupon-preview-copy">{coupon.details}</p>
      </section>
    )}
    {coupon.condition && (
      <section className="coupon-preview-terms">
        <h4>使用條件</h4>
        <p className="coupon-preview-copy">{coupon.condition}</p>
      </section>
    )}
  </>;
}

export function CouponDesignPreview({ coupon }: { coupon: Coupon }) {
  return (
    <article className="coupon-preview coupon-preview--design" aria-label="設計預覽">
      <CouponContent coupon={coupon} design serialVisible />
      <footer className="coupon-preview-practice">
        <button type="button" disabled>使用優惠券</button>
      </footer>
    </article>
  );
}

export function CouponPreview({ coupon, session, onSessionChange, asOf }: CouponPreviewProps) {
  const [localSession, setLocalSession] = useState<CouponPracticeSession>({});
  const [previewDate, setPreviewDate] = useState(() => new Date());
  useEffect(() => {
    if (asOf) return;
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      setPreviewDate(now);
      const elapsed = now.getSeconds() * 1000 + now.getMilliseconds();
      timer = window.setTimeout(refresh, 60_000 - elapsed);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [asOf]);

  const practice = session ?? localSession;
  const updatePractice = onSessionChange ?? setLocalSession;
  const claims = practice.claims ?? [];
  const referrals = practice.referrals ?? 0;
  const date = asOf ?? previewDate;
  const status = getCouponStatus(coupon, date);
  const today = couponDate(date, coupon.timeZone);
  const isReferral = coupon.type === '好友介紹';
  const isLottery = coupon.type === '抽獎';
  const validityDays = isReferral ? positiveInteger(coupon.validityDays) : 0;
  const maxClaims = isReferral ? positiveInteger(coupon.perUserLimit) || 1 : 1;
  const referralsPerClaim = isReferral && !validityDays ? positiveInteger(coupon.referrals) || 1 : 1;
  const mayClaim = status === '有效' && claims.length < maxClaims;
  const mayClaimReferral = mayClaim && isReferral && referrals >= (claims.length + 1) * referralsPerClaim;
  const referralWindow = (claim: PracticeClaim) => ({
    start: addDays(claim.date, 1),
    end: addDays(claim.date, validityDays),
  });
  const unusedClaims = claims.filter(claim => !coupon.singleUse || claim.redemptionCount === 0);
  function availableClaimAt(day: string, couponStatus: ReturnType<typeof getCouponStatus>) {
    return claims.findIndex(claim => {
      if (couponStatus === '草稿' || (coupon.singleUse && claim.redemptionCount > 0)) return false;
      if (!validityDays) return couponStatus === '有效';
      const { start, end } = referralWindow(claim);
      return start <= day && day <= end;
    });
  }
  const availableClaimIndex = availableClaimAt(today, status);
  const nextStart = validityDays
    ? unusedClaims.map(claim => referralWindow(claim).start).find(day => day > today)
    : status === '即將生效' ? `${coupon.start}${coupon.startTime ? ` ${coupon.startTime}` : ''}` : undefined;
  const lastClaim = claims.at(-1);
  const lastReferralWindow = validityDays && lastClaim ? referralWindow(lastClaim) : undefined;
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

  function interactionDate() {
    if (asOf) return asOf;
    const now = new Date();
    setPreviewDate(now);
    return now;
  }

  function eligibleClaimDate() {
    const now = interactionDate();
    return getCouponStatus(coupon, now) === '有效' && claims.length < maxClaims ? now : undefined;
  }

  function claim() {
    const now = eligibleClaimDate();
    if (now) updatePractice(grantCouponForPractice(practice, now, coupon.timeZone));
  }

  function redeem() {
    const now = interactionDate();
    const claimIndex = availableClaimAt(couponDate(now, coupon.timeZone), getCouponStatus(coupon, now));
    if (claimIndex < 0) return;
    updatePractice({
      ...practice,
      claims: claims.map((entry, index) => index === claimIndex
        ? { ...entry, redemptionCount: entry.redemptionCount + 1 }
        : entry)
    });
  }

  function draw() {
    const now = eligibleClaimDate();
    if (!now || practice.draw) return;
    if (Math.random() * 100 < Number(coupon.chance)) {
      updatePractice({ ...grantCouponForPractice(practice, now, coupon.timeZone), draw: 'won' });
    } else {
      updatePractice({ ...practice, draw: 'lost' });
    }
  }

  return (
    <article className="coupon-preview" aria-label="優惠券預覽">
      <CouponContent coupon={coupon} status={status} serialVisible={claims.length > 0}
        referralValidity={lastReferralWindow
          ? `${formatDate(lastReferralWindow.start)} ～ ${formatDate(lastReferralWindow.end)}`
          : undefined} />

      {status !== '草稿' && (
        <div className="coupon-preview-practice">
          {practice.draw === 'won' && <p>模擬中獎</p>}
          <p className="coupon-preview-result" role="status">{result}</p>
          {mayClaim && isReferral && referrals < maxClaims * referralsPerClaim && (
            <button type="button" onClick={() => {
              if (eligibleClaimDate()) updatePractice({ ...practice, referrals: referrals + 1 });
            }}>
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
