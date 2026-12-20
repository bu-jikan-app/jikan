import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX, X } from 'lucide-react';
import { playIpodClick, unlockIpodAudio } from '../utils/ipodClick';

const ITEM_HEIGHT = 48;
const PADDING_Y = ITEM_HEIGHT * 2; // Centers item within 5-row (240px) drum wheel
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const SOUND_STORAGE_KEY = 'work-time-calc-click-sound-v1';

interface WheelColumnProps {
  items: number[];
  value: number;
  unitLabel: string;
  soundEnabled: boolean;
  onChange: (next: number) => void;
}

function WheelColumn({ items, value, unitLabel, soundEnabled, onChange }: WheelColumnProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastIndexRef = useRef<number>(value);
  const readyRef = useRef(false);

  // Position scroll instantly on mount so no spurious tick fires on open
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = value * ITEM_HEIGHT;
    lastIndexRef.current = value;
    const raf = requestAnimationFrame(() => {
      readyRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const idx = Math.max(
      0,
      Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT))
    );
    if (idx !== lastIndexRef.current) {
      lastIndexRef.current = idx;
      onChange(items[idx]);
      if (readyRef.current && soundEnabled) {
        playIpodClick('tick');
      }
    }
  };

  const handleSelectItem = (item: number, index: number) => {
    const el = containerRef.current;
    if (!el) return;
    unlockIpodAudio();
    if (soundEnabled && index !== lastIndexRef.current) {
      playIpodClick('tick');
    }
    el.scrollTo({
      top: index * ITEM_HEIGHT,
      behavior: 'smooth',
    });
    onChange(item);
  };

  return (
    <div className="relative flex-1 select-none">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        onTouchStart={() => unlockIpodAudio()}
        onWheel={() => unlockIpodAudio()}
        style={{
          height: `${ITEM_HEIGHT * 5}px`,
          paddingTop: `${PADDING_Y}px`,
          paddingBottom: `${PADDING_Y}px`,
        }}
        className="no-scrollbar snap-y snap-mandatory overflow-y-auto overscroll-contain touch-pan-y"
        role="listbox"
        aria-label={unitLabel}
      >
        {items.map((item, idx) => {
          const isSelected = item === value;
          return (
            <button
              key={item}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => handleSelectItem(item, idx)}
              style={{ height: `${ITEM_HEIGHT}px` }}
              className={`flex w-full snap-center items-center justify-center font-mono tabular-nums transition-all duration-100 ${
                isSelected
                  ? 'scale-105 text-3xl font-bold text-slate-950'
                  : 'text-xl font-medium text-slate-500 hover:text-slate-700'
              }`}
            >
              {String(item).padStart(2, '0')}
            </button>
          );
        })}
      </div>

      {/* Top and bottom soft fade masks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white via-white/80 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white via-white/80 to-transparent"
      />
    </div>
  );
}

interface TimeWheelModalProps {
  label: string;
  initialValue: string;
  onConfirm: (nextValue: string) => void;
  onClose: () => void;
}

function parseInitial(hhmm: string): [number, number] {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return [9, 0];
  const h = Math.max(0, Math.min(23, Number(m[1])));
  const min = Math.max(0, Math.min(59, Number(m[2])));
  return [h, min];
}

function loadSoundPreference(): boolean {
  try {
    const saved = localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved === 'off') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function TimeWheelModal({
  label,
  initialValue,
  onConfirm,
  onClose,
}: TimeWheelModalProps) {
  const [initH, initM] = parseInitial(initialValue);
  const [hour, setHour] = useState(initH);
  const [minute, setMinute] = useState(initM);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(loadSoundPreference);

  const formatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter') {
        if (soundEnabled) playIpodClick('confirm');
        onConfirm(formatted);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formatted, onClose, onConfirm, soundEnabled]);

  const toggleSound = () => {
    unlockIpodAudio();
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, next ? 'on' : 'off');
    } catch {
      // Ignore storage errors
    }
    if (next) {
      playIpodClick('tick');
    }
  };

  const handleConfirm = () => {
    unlockIpodAudio();
    if (soundEnabled) playIpodClick('confirm');
    onConfirm(formatted);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${label}の時刻を選択`}
    >
      <div
        className="w-full max-w-sm rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-base font-bold text-slate-900">{label}</span>
            <span className="rounded-md bg-blue-50 px-2.5 py-0.5 font-mono text-lg font-bold text-blue-800 tabular-nums">
              {formatted}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? '操作音をオフにする' : '操作音をオンにする'}
              title={soundEnabled ? '操作音: オン' : '操作音: オフ'}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                soundEnabled
                  ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Wheel Area */}
        <div className="relative px-6 py-3">
          {/* Center selection bar */}
          <div
            aria-hidden="true"
            style={{ height: `${ITEM_HEIGHT}px` }}
            className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-xl border border-blue-200/80 bg-blue-50/60"
          />

          <div className="relative z-10 flex items-center">
            <WheelColumn
              items={HOURS}
              value={hour}
              unitLabel="時"
              soundEnabled={soundEnabled}
              onChange={setHour}
            />
            <span
              aria-hidden="true"
              className="px-1 font-mono text-2xl font-bold text-slate-500 select-none"
            >
              :
            </span>
            <WheelColumn
              items={MINUTES}
              value={minute}
              unitLabel="分"
              soundEnabled={soundEnabled}
              onChange={setMinute}
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="grid grid-cols-2 gap-3 border-t border-slate-200 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border-2 border-slate-300 bg-white text-base font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98]"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="min-h-[48px] rounded-xl bg-blue-700 text-base font-bold text-white transition-colors hover:bg-blue-800 active:scale-[0.98]"
          >
            決定
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
