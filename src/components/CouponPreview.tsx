import { useEffect, useState } from 'react';
import {
  addCouponDays, couponDate, couponPositiveInteger, couponTimeZoneOffset, getCouponStatus,
  getLotteryWinnerLimit, getReferralAcquisitionLimit, type Coupon,
} from '../mobile/trainingAssets';
import { updateCampaignPractice, updateParticipant, useCampaignPractice, type CouponPracticeSession, type PracticeClaim } from './couponPractice';
import '../coupon-preview.css';

export type { CouponPracticeSession } from './couponPractice';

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
  showImage?: boolean;
}

const amountFormatter = new Intl.NumberFormat('zh-TW');

function formatMoney(value?: string) {
  return amountFormatter.format(positiveInteger(value));
}

function formatDate(day: string) {
  return day.replaceAll('-', '/');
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

export function grantCampaignCouponForPractice(coupon: Coupon) {
  updateCampaignPractice(coupon.id, current => {
    const participant = current.participants[current.participant];
    return participant.claims?.length ? current :
      updateParticipant(current, grantCouponForPractice(participant, new Date(), coupon.timeZone));
  });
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

function CouponContent({ coupon, design = false, status, serialVisible = false, referralValidity, showImage = true }: CouponContentProps) {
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

    {design && coupon.type === '好友介紹' && coupon.introductionImage && (
      <details className="coupon-preview-introduction">
        <summary>查看好友介紹頁圖片</summary>
        <img className="coupon-preview-media" src={coupon.introductionImage} alt="好友介紹頁圖片" />
        {coupon.introductionNotes && <p className="coupon-preview-copy">{coupon.introductionNotes}</p>}
      </details>
    )}
    {showImage && coupon.image && <img className="coupon-preview-media" src={coupon.image} alt="優惠券主要圖片" />}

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
      {design && coupon.type === '好友介紹' && (
        <div><dt>介紹者可領取數量</dt><dd>{coupon.unlimitedReferrals ? '不限次數' : `${getReferralAcquisitionLimit(coupon)} 張`}</dd></div>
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
        <button type="button" disabled>
          {coupon.type === '抽獎' ? '抽選碰運氣' : coupon.type === '好友介紹' ? '分享介紹頁' : '使用優惠券'}
        </button>
      </footer>
    </article>
  );
}

export function CouponPreview({ coupon, session, onSessionChange, asOf }: CouponPreviewProps) {
  const [localSession, setLocalSession] = useState<CouponPracticeSession>({});
  const isReferral = coupon.type === '好友介紹';
  const isLottery = coupon.type === '抽獎';
  const isCampaign = isLottery || isReferral;
  const { campaign, update } = useCampaignPractice(isCampaign ? coupon.id : null);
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

  const practice = isCampaign ? campaign.participants[campaign.participant] : session ?? localSession;
  const updatePractice = onSessionChange ?? setLocalSession;
  const claims = practice.claims ?? [];
  const date = asOf ?? previewDate;
  const status = getCouponStatus(coupon, date);
  const today = couponDate(date, coupon.timeZone);
  const validityDays = isReferral ? couponPositiveInteger(coupon.validityDays) : 0;
  const referralsPerClaim = isReferral && !validityDays ? couponPositiveInteger(coupon.referrals) || 1 : 1;
  const referralLimit = getReferralAcquisitionLimit(coupon);
  const winnerLimit = getLotteryWinnerLimit(coupon);
  const winnerCount = campaign.participants.filter(participant => participant.draw === 'won').length;

  function claimLimit(current: typeof campaign) {
    if (isLottery) return current.participants[current.participant].prizeOpened ? 1 : 0;
    if (isReferral && current.participant === 0) {
      return Math.min(referralLimit, Math.floor((current.participants.length - 1) / referralsPerClaim));
    }
    return 1;
  }

  const eligibleClaims = claimLimit(campaign);
  const mayClaim = status === '有效' && claims.length < eligibleClaims;
  const mayDraw = isLottery && status === '有效' && !practice.draw && !claims.length && winnerCount < winnerLimit;
  const referralWindow = (claim: PracticeClaim) => ({
    start: addCouponDays(claim.date, 1),
    end: addCouponDays(claim.date, validityDays),
  });
  const unusedClaims = claims.filter(claim => !coupon.singleUse || claim.redemptionCount === 0);
  function availableClaimAt(entries: PracticeClaim[], day: string, couponStatus: ReturnType<typeof getCouponStatus>) {
    return entries.findIndex(claim => {
      if (couponStatus === '草稿' || (coupon.singleUse && claim.redemptionCount > 0)) return false;
      if (!validityDays) return couponStatus === '有效';
      const { start, end } = referralWindow(claim);
      return start <= day && day <= end;
    });
  }
  const availableClaimIndex = availableClaimAt(claims, today, status);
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
  } else if (isLottery && status === '有效' && !practice.draw && winnerCount >= winnerLimit) {
    result = '中獎名額已滿';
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

  function claim() {
    const now = interactionDate();
    if (getCouponStatus(coupon, now) !== '有效') return;
    if (isCampaign) {
      update(current => {
        const entry = current.participants[current.participant];
        return (entry.claims?.length ?? 0) < claimLimit(current)
          ? updateParticipant(current, grantCouponForPractice(entry, now, coupon.timeZone)) : current;
      });
    } else if (claims.length === 0) {
      updatePractice(grantCouponForPractice(practice, now, coupon.timeZone));
    }
  }

  function redeem() {
    const now = interactionDate();
    const today = couponDate(now, coupon.timeZone);
    const status = getCouponStatus(coupon, now);
    function redeemClaim(entry: CouponPracticeSession) {
      const entries = entry.claims ?? [];
      const claimIndex = availableClaimAt(entries, today, status);
      if (claimIndex < 0) return entry;
      return {
        ...entry,
        claims: entries.map((claim, index) => index === claimIndex
          ? { ...claim, redemptionCount: claim.redemptionCount + 1 }
          : claim),
      };
    }
    if (isCampaign) {
      update(current => {
        const entry = current.participants[current.participant];
        const next = redeemClaim(entry);
        return next === entry ? current : updateParticipant(current, next);
      });
    } else {
      updatePractice(redeemClaim(practice));
    }
  }

  function draw() {
    if (getCouponStatus(coupon, interactionDate()) !== '有效') return;
    update(current => {
      const entry = current.participants[current.participant];
      const winners = current.participants.filter(participant => participant.draw === 'won').length;
      if (entry.draw || entry.claims?.length || winners >= winnerLimit) return current;
      return updateParticipant(current, { ...entry, draw: Math.random() * 100 < Number(coupon.chance) ? 'won' : 'lost' });
    });
  }

  function openPrize() {
    if (getCouponStatus(coupon, interactionDate()) !== '有效') return;
    update(current => {
      const entry = current.participants[current.participant];
      return entry.draw === 'won' && !entry.prizeOpened
        ? updateParticipant(current, { ...entry, prizeOpened: true }) : current;
    });
  }

  function shareIntroduction() {
    if (getCouponStatus(coupon, interactionDate()) !== '有效') return;
    update(current => current.participant === 0 ? { ...current, introduction: 'shared' } : current);
  }

  function joinThroughIntroduction(result: 'first' | 'ineligible' | 'outside') {
    if (getCouponStatus(coupon, interactionDate()) !== '有效') return;
    update(current => {
      if (current.participant !== 0 || !current.introduction || current.introduction === 'joined') return current;
      if (result !== 'first') return { ...current, introduction: result };
      return { ...current, introduction: 'joined', participants: [...current.participants, {}] };
    });
  }

  const prizeQuotaFilled = isLottery && !practice.draw && winnerCount >= winnerLimit;
  const couponUnavailable = claims.length > 0 && !mayClaim && availableClaimIndex < 0 && !nextStart;
  const showImage = !isCampaign || (
    status !== '過期' && practice.draw !== 'lost' && !couponUnavailable &&
    (!prizeQuotaFilled || claims.length > 0)
  );
  const hasUnopenedPrize = isLottery && status === '有效' && practice.draw === 'won' && !practice.prizeOpened;
  const referralPageVisible = isReferral && status === '有效' && campaign.participant === 0;
  const canJoinFromShare = campaign.introduction && campaign.introduction !== 'joined';

  return (
    <article className="coupon-preview" aria-label="優惠券預覽">
      <CouponContent coupon={coupon} status={status} serialVisible={claims.length > 0} showImage={showImage}
        referralValidity={lastReferralWindow
          ? `${formatDate(lastReferralWindow.start)} ～ ${formatDate(lastReferralWindow.end)} 23:59`
          : undefined} />

      {status !== '草稿' && (
        <div className="coupon-preview-practice">
          {isCampaign && <div className="coupon-practice-people">
            <label>{isReferral ? '查看身分' : '模擬顧客'}
              <select value={campaign.participant} onChange={event => {
                const participant = Number(event.currentTarget.value);
                update(current => ({ ...current, participant }));
              }}>
                {campaign.participants.map((_, index) => <option value={index} key={index}>
                  {isLottery ? `顧客 ${index + 1}` : index === 0 ? '介紹者' : `被介紹者 ${index}`}
                </option>)}
              </select>
            </label>
            {isLottery && <button type="button" onClick={() => update(current => ({
              ...current, participants: [...current.participants, {}], participant: current.participants.length,
            }))}>模擬下一位顧客</button>}
          </div>}
          {isLottery && Number.isFinite(winnerLimit) && <p>中獎人數 {winnerCount} / {winnerLimit}</p>}
          <p className="coupon-preview-result" role="status">{result}</p>
          {referralPageVisible && <section className="coupon-introduction-page" aria-label="好友介紹頁">
            <h4>好友介紹頁</h4>
            {coupon.introductionImage && <img className="coupon-preview-media" src={coupon.introductionImage} alt="好友介紹頁首頁圖片" />}
            {coupon.introductionNotes && <p className="coupon-preview-copy">{coupon.introductionNotes}</p>}
            <p>透過這個介紹頁首次加入官方帳號，就能領取優惠券。</p>
            <button type="button" onClick={shareIntroduction}>分享介紹頁</button>
            {canJoinFromShare && <>
              <button type="button" onClick={() => joinThroughIntroduction('first')}>模擬首次加入好友</button>
              <button type="button" className="coupon-practice-secondary" onClick={() => joinThroughIntroduction('ineligible')}>模擬曾加入過的好友</button>
              <button type="button" className="coupon-practice-secondary" onClick={() => joinThroughIntroduction('outside')}>模擬從其他管道加入</button>
            </>}
            {campaign.introduction === 'ineligible' && <p>曾加入過官方帳號，無法領取這張優惠券。</p>}
            {campaign.introduction === 'outside' && <p>需透過介紹頁加入官方帳號，才能領取這張優惠券。</p>}
            {campaign.introduction === 'joined' && <>
              {eligibleClaims > claims.length && <p><strong>領取提醒</strong> 已模擬通知介紹者，可領取優惠券。</p>}
              <p>{claims.length >= referralLimit
                ? '新好友可以領券，介紹者已達領取上限。' : '新好友可切換到被介紹者身分領券。'}</p>
            </>}
          </section>}
          {mayDraw && <button type="button" onClick={draw}>抽選碰運氣</button>}
          {hasUnopenedPrize && <section className="coupon-draw-result" aria-label="抽獎結果">
            <h4>中獎了！</h4>
            <button type="button" onClick={openPrize}>打開優惠券</button>
          </section>}
          {isLottery && practice.draw === 'lost' && !practice.resultDismissed && (
            <section className="coupon-draw-result" aria-label="抽獎結果">
              <h4>沒中…</h4>
              <button type="button" className="coupon-practice-secondary" onClick={() => update(current =>
                updateParticipant(current, { ...current.participants[current.participant], resultDismissed: true }))}>關閉</button>
            </section>
          )}
          {mayClaim && (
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
