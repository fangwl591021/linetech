import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import {
  defaultReplyTimeZone, isValidReplySchedule, replyScheduleDate, replyTimeZones, type ReplyScheduleKind,
} from './trainingState';
import './auto-reply-schedule.css';

export interface AutoReplyScheduleValue {
  kind?: ReplyScheduleKind;
  start: string;
  end: string;
  timeZone?: string;
}

function defaultTimeRange(timeZone: string) {
  const zone = isValidReplySchedule('daily', '00:00', '23:59', timeZone) ? timeZone : defaultReplyTimeZone;
  const hour = Number(new Intl.DateTimeFormat('en', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const next = String((hour + 1) % 24).padStart(2, '0');
  return { start: `${next}:00`, end: `${String(hour).padStart(2, '0')}:59` };
}

export function AutoReplySchedule({ value, onSave }: {
  value: AutoReplyScheduleValue | null;
  onSave: (value: AutoReplyScheduleValue | null) => void;
}) {
  const [enabled, setEnabled] = useState(Boolean(value));
  const [kind, setKind] = useState<ReplyScheduleKind>(value?.kind ?? 'period');
  const [timeZone, setTimeZone] = useState(value?.timeZone ?? defaultReplyTimeZone);
  const [helpOpen, setHelpOpen] = useState(false);
  const [period, setPeriod] = useState(() => {
    const today = replyScheduleDate(new Date(), timeZone);
    if (value && value.kind !== 'daily') {
      return { start: value.start.slice(0, 10) || today, end: value.end.slice(0, 10) || today };
    }
    return { start: today, end: today };
  });
  const [daily, setDaily] = useState(() => value?.kind === 'daily'
    ? { start: value.start, end: value.end } : defaultTimeRange(timeZone));
  const selected = kind === 'period' ? period : daily;
  const valid = !enabled || isValidReplySchedule(kind, selected.start, selected.end, timeZone);

  return <>
    <div className="auto-reply-body auto-schedule-body">
      <div className="auto-schedule-toggle">
        <label htmlFor="reply-schedule-enabled">指定日期或時間</label>
        <button type="button" className="auto-schedule-help" aria-label="指定日期或時間說明"
          aria-expanded={helpOpen} onClick={() => setHelpOpen(open => !open)}><CircleHelp size={17} /></button>
        <input type="checkbox" role="switch" id="reply-schedule-enabled" checked={enabled}
          onChange={event => setEnabled(event.currentTarget.checked)} />
      </div>
      {helpOpen && <p className="auto-schedule-explanation">選擇日期期間或每天的時段。啟用的回應訊息只會在指定範圍內觸發。</p>}
      {enabled && <div className="auto-schedule-fields">
        <select aria-label="時區" value={timeZone} onChange={event => setTimeZone(event.currentTarget.value)}>
          {replyTimeZones.map(zone => <option key={zone.value} value={zone.value}>{zone.label}</option>)}
          {!replyTimeZones.some(zone => zone.value === timeZone) && <option value={timeZone}>{timeZone}</option>}
        </select>
        <section className="auto-schedule-range">
          <label className="auto-radio"><input type="radio" name="reply-schedule-kind" checked={kind === 'period'}
            onChange={() => setKind('period')} />期間</label>
          <label>開始<input aria-label="期間開始" type="date" value={period.start} disabled={kind !== 'period'}
            onChange={event => setPeriod({ ...period, start: event.currentTarget.value })} /></label>
          <label>結束<input aria-label="期間結束" type="date" value={period.end} disabled={kind !== 'period'}
            onChange={event => setPeriod({ ...period, end: event.currentTarget.value })} /></label>
        </section>
        <section className="auto-schedule-range">
          <label className="auto-radio"><input type="radio" name="reply-schedule-kind" checked={kind === 'daily'}
            onChange={() => setKind('daily')} />時間</label>
          <label>開始<input aria-label="時間開始" type="time" value={daily.start} disabled={kind !== 'daily'}
            onChange={event => setDaily({ ...daily, start: event.currentTarget.value })} /></label>
          <label>結束<input aria-label="時間結束" type="time" value={daily.end} disabled={kind !== 'daily'}
            onChange={event => setDaily({ ...daily, end: event.currentTarget.value })} /></label>
        </section>
        {!valid && <p role="alert" className="auto-schedule-error">請確認開始、結束與時區設定。</p>}
      </div>}
    </div>
    {(enabled || value) && <div className="auto-reply-footer">
      <button type="button" disabled={!valid} onClick={() => onSave(enabled ? { kind, ...selected, timeZone } : null)}>儲存</button>
    </div>}
  </>;
}
