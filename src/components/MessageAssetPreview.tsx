import { useId, useState } from 'react';
import { isSafeMenuUri } from '../domain/menuGenerator';
import { couponDate, defaultCouponTimeZone, type AdvancedVideoAsset, type MultiPageAsset, type SurveyAsset } from '../mobile/trainingAssets';

const RESPONSES_KEY = 'linetech.practice.survey-responses.v1';
type Answers = Record<string, string>;
type SurveyResponses = Record<string, Answers[]>;

export function readSurveyResponses() {
  try {
    return JSON.parse(localStorage.getItem(RESPONSES_KEY) ?? '{}') as SurveyResponses;
  } catch {
    return {};
  }
}

export function SurveyPreview({ asset, preview = false, onOpenCoupon }: {
  asset: SurveyAsset; preview?: boolean; onOpenCoupon?: (id: string) => void;
}) {
  const group = useId();
  const [answers, setAnswers] = useState<Answers>({});
  const [feedback, setFeedback] = useState('');
  const today = couponDate(new Date(), defaultCouponTimeZone);
  const open = preview || (today >= asset.start && today <= asset.end);
  const valid = asset.questions.length > 0 && asset.questions.every(question => Boolean(answers[question.id]));
  const completed = feedback === '已送出練習答案。';

  function submit() {
    if (!valid || !open || completed) return;
    if (preview) {
      setFeedback('已送出練習答案。');
      return;
    }
    try {
      const responses = readSurveyResponses();
      localStorage.setItem(RESPONSES_KEY, JSON.stringify({
        ...responses, [asset.id]: [...(responses[asset.id] ?? []), answers],
      }));
      setFeedback('已送出練習答案。');
    } catch {
      setFeedback('本機空間不足，請稍後重試。');
    }
  }

  return <section className="practice-survey">
    <strong>{asset.name}</strong>
    {asset.description && <p>{asset.description}</p>}
    {!open ? <p>{today < asset.start ? '問卷尚未開始。' : '問卷已結束。'}</p> : completed ? <>
      <p role="status">{feedback}</p>
      {!preview && asset.couponId && onOpenCoupon && <button type="button" className="feature-text-link"
        onClick={() => onOpenCoupon(asset.couponId!)}>查看填答優惠券</button>}
    </> :
      <form onSubmit={event => { event.preventDefault(); submit(); }}>
        {asset.questions.map(question => <fieldset key={question.id}>
          <legend>{question.prompt}</legend>
          {question.choices.map(choice => <label key={choice}>
            <input type="radio" name={group + question.id} checked={answers[question.id] === choice}
              onChange={() => setAnswers(previous => ({ ...previous, [question.id]: choice }))} />{choice}
          </label>)}
        </fieldset>)}
        {feedback && <p role="alert">{feedback}</p>}
        <button type="submit" disabled={!valid}>送出答案</button>
      </form>}
  </section>;
}

export function MultiPagePreview({ asset, onOpenCoupon, onOpenSurvey, onOpenReward }: {
  asset: MultiPageAsset;
  onOpenCoupon?: (id: string) => void;
  onOpenSurvey?: (id: string) => void;
  onOpenReward?: () => void;
}) {
  const [feedback, setFeedback] = useState('');
  return <div className="auto-reply-pages" aria-label={asset.name}>
    {asset.pages.map((page, index) => <section key={index}>
      {page.image && <img className="auto-reply-media" src={page.image} alt="" />}
      <strong>{page.title}</strong><p>{page.description}</p>
      {page.actionLabel && <button className="feature-text-link" type="button" onClick={() => {
        if (page.actionType === '優惠券' && onOpenCoupon) onOpenCoupon(page.actionValue);
        else if (page.actionType === '問卷調查' && onOpenSurvey) onOpenSurvey(page.actionValue);
        else if (page.actionType === '集點卡' && onOpenReward) onOpenReward();
        else setFeedback(page.actionType === '文字' ? page.actionValue :
          page.actionType === '網址' ? '連結預覽：' + page.actionValue : page.actionLabel);
      }}>{page.actionLabel}</button>}
    </section>)}
    {feedback && <p role="status">{feedback}</p>}
  </div>;
}

export function AdvancedVideoPreview({ asset }: { asset: AdvancedVideoAsset }) {
  const [showDestination, setShowDestination] = useState(false);
  return <div>
    <strong>{asset.name}</strong>
    <video className="auto-reply-media" src={asset.source} aria-label={asset.name} preload="metadata" controls />
    {asset.label && isSafeMenuUri(asset.url) && <button type="button" className="feature-text-link" onClick={() => setShowDestination(true)}>{asset.label}</button>}
    {showDestination && <p role="status">{asset.url}</p>}
  </div>;
}
