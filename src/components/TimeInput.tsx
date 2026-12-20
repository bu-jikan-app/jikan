import { ClipboardEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { parseJapaneseTime } from '../types/workTime';
import { unlockIpodAudio } from '../utils/ipodClick';
import { TimeWheelModal } from './TimeWheelModal';

interface TimeInputProps {
  id?: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel?: string;
}

function splitHHMM(hhmm: string): [string, string] {
  const match = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (match) return [match[1], match[2]];
  return ['', ''];
}

function toHalfWidthDigits(raw: string): string {
  return raw
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\D/g, '');
}

function isValidHour(raw: string): boolean {
  if (!/^\d{1,2}$/.test(raw)) return false;
  const n = Number(raw);
  return n >= 0 && n <= 23;
}

function isValidMinute(raw: string): boolean {
  if (!/^\d{1,2}$/.test(raw)) return false;
  const n = Number(raw);
  return n >= 0 && n <= 59;
}

export function TimeInput({ id, label, value, onChange, ariaLabel }: TimeInputProps) {
  const [initH, initM] = splitHHMM(value);
  const [hourDraft, setHourDraft] = useState(initH);
  const [minuteDraft, setMinuteDraft] = useState(initM);
  const [hasError, setHasError] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const hourRef = useRef<HTMLInputElement>(null);
  const minuteRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const [h, m] = splitHHMM(value);
    setHourDraft(h);
    setMinuteDraft(m);
    setHasError(false);
  }, [value]);

  const tryCommit = (nextH: string, nextM: string) => {
    if (isValidHour(nextH) && isValidMinute(nextM)) {
      const formatted = `${nextH.padStart(2, '0')}:${nextM.padStart(2, '0')}`;
      setHasError(false);
      if (formatted !== value) {
        onChange(formatted);
      }
      return true;
    }
    return false;
  };

  const applyParsedTime = (raw: string, focusMinute = false): boolean => {
    const parsed = parseJapaneseTime(raw);
    if (!parsed) return false;
    const [h, m] = splitHHMM(parsed);
    setHourDraft(h);
    setMinuteDraft(m);
    setHasError(false);
    if (parsed !== value) {
      onChange(parsed);
    }
    if (focusMinute) {
      minuteRef.current?.focus();
      minuteRef.current?.select();
    }
    return true;
  };

  const handleHourChange = (rawValue: string) => {
    const digits = toHalfWidthDigits(rawValue);

    // Handle continuous typing or autofill of 3-4 digits (e.g. "0902" -> 09:02)
    if (digits.length >= 3) {
      const sliced = digits.slice(0, 4);
      const hPart = sliced.length === 3 ? `0${sliced.slice(0, 1)}` : sliced.slice(0, 2);
      const mPart = sliced.length === 3 ? sliced.slice(1, 3) : sliced.slice(2, 4);
      setHourDraft(hPart);
      setMinuteDraft(mPart);
      if (isValidHour(hPart) && isValidMinute(mPart)) {
        tryCommit(hPart, mPart);
      } else {
        setHasError(true);
      }
      minuteRef.current?.focus();
      return;
    }

    setHourDraft(digits);

    if (digits.length === 2) {
      if (isValidHour(digits)) {
        setHasError(false);
        const targetM = isValidMinute(minuteDraft) ? minuteDraft : '00';
        if (isValidMinute(minuteDraft)) {
          tryCommit(digits, targetM);
        }
        minuteRef.current?.focus();
        minuteRef.current?.select();
      } else {
        setHasError(true);
      }
    } else {
      setHasError(false);
    }
  };

  const handleMinuteChange = (rawValue: string) => {
    const digits = toHalfWidthDigits(rawValue);

    if (digits.length >= 3) {
      if (applyParsedTime(digits.slice(0, 4))) return;
    }

    const nextM = digits.slice(0, 2);
    setMinuteDraft(nextM);

    if (nextM.length === 2) {
      if (isValidMinute(nextM)) {
        const targetH = isValidHour(hourDraft) ? hourDraft : '00';
        if (isValidHour(targetH)) {
          setHourDraft(targetH.padStart(2, '0'));
          tryCommit(targetH, nextM);
        } else {
          setHasError(true);
        }
      } else {
        setHasError(true);
      }
    } else {
      setHasError(false);
    }
  };

  const handleHourBlur = () => {
    if (hourDraft === '') {
      const [h] = splitHHMM(value);
      setHourDraft(h);
      setHasError(false);
      return;
    }
    if (!isValidHour(hourDraft)) {
      setHasError(true);
      return;
    }
    const paddedH = hourDraft.padStart(2, '0');
    setHourDraft(paddedH);
    const targetM = isValidMinute(minuteDraft) ? minuteDraft.padStart(2, '0') : '00';
    setMinuteDraft(targetM);
    tryCommit(paddedH, targetM);
  };

  const handleMinuteBlur = () => {
    if (minuteDraft === '') {
      const [, m] = splitHHMM(value);
      setMinuteDraft(m);
      setHasError(false);
      return;
    }
    if (!isValidMinute(minuteDraft)) {
      setHasError(true);
      return;
    }
    const paddedM = minuteDraft.padStart(2, '0');
    setMinuteDraft(paddedM);
    const targetH = isValidHour(hourDraft) ? hourDraft.padStart(2, '0') : '00';
    setHourDraft(targetH);
    tryCommit(targetH, paddedM);
  };

  const handleHourKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === ':' || e.key === '：' || e.key === 'Enter') {
      e.preventDefault();
      minuteRef.current?.focus();
      minuteRef.current?.select();
    } else if (
      e.key === 'ArrowRight' &&
      e.currentTarget.selectionStart === hourDraft.length &&
      e.currentTarget.selectionEnd === hourDraft.length
    ) {
      e.preventDefault();
      minuteRef.current?.focus();
      minuteRef.current?.setSelectionRange(0, 0);
    }
  };

  const handleMinuteKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && minuteDraft === '') {
      e.preventDefault();
      hourRef.current?.focus();
      const len = hourDraft.length;
      hourRef.current?.setSelectionRange(len, len);
    } else if (
      e.key === 'ArrowLeft' &&
      e.currentTarget.selectionStart === 0 &&
      e.currentTarget.selectionEnd === 0
    ) {
      e.preventDefault();
      hourRef.current?.focus();
      const len = hourDraft.length;
      hourRef.current?.setSelectionRange(len, len);
    } else if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (applyParsedTime(pasted)) {
      e.preventDefault();
    }
  };

  const handleOpenPicker = () => {
    unlockIpodAudio();
    setPickerOpen(true);
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-slate-800 sm:text-sm">
        {label}
      </label>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            hourRef.current?.focus();
          }
        }}
        className={`relative flex min-h-[48px] items-center rounded-xl border-2 bg-white px-2.5 py-1.5 pr-11 transition-colors cursor-text sm:min-h-[52px] sm:px-3 sm:py-2 sm:pr-12 ${
          hasError
            ? 'border-red-500 ring-1 ring-red-500/20'
            : 'border-slate-300 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20'
        }`}
      >
        <div className="flex items-center font-mono text-xl font-bold text-slate-950 tabular-nums sm:text-2xl">
          <input
            ref={hourRef}
            id={id}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={hourDraft}
            aria-label={`${ariaLabel || label}（時）`}
            placeholder="09"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleHourChange(e.target.value)}
            onBlur={handleHourBlur}
            onKeyDown={handleHourKeyDown}
            onPaste={handlePaste}
            className="w-9 bg-transparent text-center outline-none placeholder:text-slate-300 sm:w-10"
          />
          <span
            aria-hidden="true"
            className="select-none px-0.5 font-bold text-slate-600"
          >
            :
          </span>
          <input
            ref={minuteRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={minuteDraft}
            aria-label={`${ariaLabel || label}（分）`}
            placeholder="00"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleMinuteChange(e.target.value)}
            onBlur={handleMinuteBlur}
            onKeyDown={handleMinuteKeyDown}
            onPaste={handlePaste}
            className="w-9 bg-transparent text-center outline-none placeholder:text-slate-300 sm:w-10"
          />
        </div>

        <button
          type="button"
          onClick={handleOpenPicker}
          title="ホイールで時刻を選択"
          aria-label={`${label}の時刻を選択`}
          className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 sm:right-1.5"
        >
          <Clock className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {hasError && (
        <p className="text-xs text-red-600">
          00〜23時・00〜59分で入力してください
        </p>
      )}
      {pickerOpen && (
        <TimeWheelModal
          label={label}
          initialValue={value}
          onClose={() => setPickerOpen(false)}
          onConfirm={(nextVal) => {
            const [h, m] = splitHHMM(nextVal);
            setHourDraft(h);
            setMinuteDraft(m);
            setHasError(false);
            if (nextVal !== value) {
              onChange(nextVal);
            }
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
