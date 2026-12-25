import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Calendar, Check, CheckCircle2, Copy, ExternalLink, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  DEFAULT_TASK_NAMES,
  GOOGLE_FORM_TASK_FIELDS,
  MAX_TASKS,
  MorningMeetingMinutes,
  RangeCalculationResult,
  TaskCalculationResult,
  TaskItem,
  WorkCalculatorState,
  buildPrefilledGoogleFormUrl,
  formatHoursAndMinutes,
  formatShortDate,
  timeToMinutes,
} from '../types/workTime';
import { TimeInput } from './TimeInput';

interface CalculatorWorkspaceProps {
  state: WorkCalculatorState;
  attendanceCalc: RangeCalculationResult;
  taskCalcs: TaskCalculationResult[];
  copied: boolean;
  savedJustNow: boolean;
  onChangeState: (updater: (prev: WorkCalculatorState) => WorkCalculatorState) => void;
  onLoadExample: () => void;
  onResetEmpty: () => void;
  onCopySummary: () => void;
  onSaveRecord: () => void;
}

const BREAK_PRESETS = [0, 15, 30, 45, 60];
const MORNING_OPTIONS: MorningMeetingMinutes[] = ['0', '5', '10', '15'];
const FORM_FIELD_LABELS = new Set(GOOGLE_FORM_TASK_FIELDS.map((f) => f.label));
const DIRECT_FIELDS = GOOGLE_FORM_TASK_FIELDS.filter((f) => f.category === '直接業務');
const INDIRECT_FIELDS = GOOGLE_FORM_TASK_FIELDS.filter((f) => f.category === '間接業務');

const TASK_THEMES = [
  {
    row: 'bg-amber-50/75 border-l-4 border-l-amber-400',
    badge: 'bg-amber-200/80 text-amber-950',
    minutes: 'text-amber-950',
    summaryRow: 'bg-amber-50/60 border-l-4 border-l-amber-400 pl-2.5',
    letter: 'A',
  },
  {
    row: 'bg-violet-50/70 border-l-4 border-l-violet-400',
    badge: 'bg-violet-200/80 text-violet-950',
    minutes: 'text-violet-950',
    summaryRow: 'bg-violet-50/55 border-l-4 border-l-violet-400 pl-2.5',
    letter: 'B',
  },
  {
    row: 'bg-cyan-50/70 border-l-4 border-l-cyan-500',
    badge: 'bg-cyan-200/80 text-cyan-950',
    minutes: 'text-cyan-950',
    summaryRow: 'bg-cyan-50/55 border-l-4 border-l-cyan-500 pl-2.5',
    letter: 'C',
  },
] as const;

export function CalculatorWorkspace({
  state,
  attendanceCalc,
  taskCalcs,
  copied,
  savedJustNow,
  onChangeState,
  onLoadExample,
  onResetEmpty,
  onCopySummary,
  onSaveRecord,
}: CalculatorWorkspaceProps) {
  const [showCheers, setShowCheers] = useState(false);
  const cheersTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cheersTimerRef.current !== null) {
        window.clearTimeout(cheersTimerRef.current);
      }
    };
  }, []);

  const handleOpenGoogleForm = () => {
    if (cheersTimerRef.current !== null) {
      window.clearTimeout(cheersTimerRef.current);
    }
    // Commit synchronously so the message paints in the instant the new tab opens
    flushSync(() => {
      setShowCheers(false);
    });
    flushSync(() => {
      setShowCheers(true);
    });
    cheersTimerRef.current = window.setTimeout(() => {
      setShowCheers(false);
      cheersTimerRef.current = null;
    }, 1850);
  };

  const totalTaskNetMinutes = taskCalcs.reduce((sum, t) => sum + t.netMinutes, 0);
  const totalTaskRawMinutes = taskCalcs.reduce((sum, t) => sum + t.rawMinutes, 0);
  const totalTaskDeductedBreak = taskCalcs.reduce((sum, t) => sum + t.deductedBreak, 0);

  const taskFormulaShort =
    taskCalcs.length > 0
      ? taskCalcs.map((t) => `${t.netMinutes}`).join(' + ')
      : '0';

  const startGapMinutes = useMemo(() => {
    const aStart = timeToMinutes(state.attendanceStart);
    if (aStart === null) return null;
    const taskStarts = state.tasks
      .filter((t) => t.startTime !== t.endTime)
      .map((t) => timeToMinutes(t.startTime))
      .filter((v): v is number => v !== null);
    if (taskStarts.length === 0) return null;
    const earliest = Math.min(...taskStarts);
    const diff = earliest - aStart;
    if (diff === 0 || diff === 5 || diff === 10 || diff === 15) {
      return String(diff) as MorningMeetingMinutes;
    }
    return null;
  }, [state.attendanceStart, state.tasks]);

  const prefilledForm = useMemo(
    () => buildPrefilledGoogleFormUrl(state, attendanceCalc, taskCalcs),
    [state, attendanceCalc, taskCalcs]
  );

  const hasOtherIndirectTask = state.tasks.some(
    (t) => t.formEntryId === 'entry.306201313'
  );

  const updateTask = (taskId: string, patch: Partial<TaskItem>) => {
    onChangeState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));
  };

  const handleAddTask = () => {
    if (state.tasks.length >= MAX_TASKS) return;
    const usedNames = new Set(state.tasks.map((t) => t.name.trim()));
    const nextName =
      DEFAULT_TASK_NAMES.find((name) => !usedNames.has(name)) ??
      DEFAULT_TASK_NAMES[state.tasks.length % MAX_TASKS];
    const newTask: TaskItem = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: nextName,
      formEntryId: '',
      mode: 'range',
      directMinutes: 0,
      startTime: state.attendanceStart,
      endTime: state.attendanceStart,
      isNextDay: false,
      deductBreak: false,
    };
    onChangeState((prev) =>
      prev.tasks.length >= MAX_TASKS
        ? prev
        : {
            ...prev,
            tasks: [...prev.tasks, newTask],
          }
    );
  };

  const handleRemoveTask = (taskId: string) => {
    onChangeState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleTaskFormFieldChange = (task: TaskItem, entryId: string) => {
    const matched = GOOGLE_FORM_TASK_FIELDS.find((f) => f.entryId === entryId);
    const isGenericName =
      !task.name.trim() ||
      /^[A-Z]作業$/.test(task.name.trim()) ||
      FORM_FIELD_LABELS.has(task.name.trim());

    updateTask(task.id, {
      formEntryId: entryId,
      name: matched && isGenericName ? matched.label : task.name,
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-8">
      {/* Left / Main Input Column */}
      <div className="flex flex-col gap-3.5 sm:gap-6 lg:col-span-7">
        {/* Panel 1: Attendance, Labor, Name, Morning Meeting & Break Settings */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-3 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">勤務時間・基本設定</h2>
              <p className="mt-0.5 hidden text-xs text-slate-600 sm:block">
                時刻は数字のみ（例: 0902）でも、時計マークからでも入力できます
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onLoadExample}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:px-3.5 sm:text-sm"
              >
                入力例
              </button>
              <button
                type="button"
                onClick={onResetEmpty}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:gap-1.5 sm:px-3.5 sm:text-sm"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>リセット</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {/* Row 1: Date & Full Name (2-col on mobile!) */}
            <div className="grid grid-cols-2 gap-2.5 px-3.5 py-3.5 sm:gap-5 sm:px-6 sm:py-5">
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="work-date" className="text-xs font-semibold text-slate-800 sm:text-sm">
                  日付
                </label>
                <div className="relative flex min-h-[46px] w-full items-center justify-between rounded-xl border-2 border-slate-300 bg-white px-3 py-1.5 transition-colors focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20">
                  <span className="font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {formatShortDate(state.date) || '--/--'}
                  </span>
                  <Calendar className="h-5 w-5 shrink-0 text-slate-600" aria-hidden="true" />
                  <input
                    id="work-date"
                    type="date"
                    value={state.date}
                    onClick={(e) => {
                      const input = e.currentTarget as HTMLInputElement & {
                        showPicker?: () => void;
                      };
                      try {
                        input.showPicker?.();
                      } catch {
                        // Ignore unsupported or gesture errors
                      }
                    }}
                    onChange={(e) =>
                      onChangeState((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="full-name" className="text-xs font-semibold text-slate-800 sm:text-sm">
                  氏名（自動保存）
                </label>
                <input
                  id="full-name"
                  type="text"
                  value={state.fullName}
                  placeholder="山田 太郎"
                  onChange={(e) =>
                    onChangeState((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-1.5 text-base font-bold text-slate-950 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 sm:px-3 sm:py-2"
                />
              </div>
            </div>

            {/* Row 2: Morning Meeting & Break Time */}
            <div className="grid grid-cols-12 gap-2.5 px-3.5 py-3.5 sm:grid-cols-2 sm:gap-5 sm:px-6 sm:py-5">
              <div className="col-span-7 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-800 sm:text-sm">朝礼（分）</span>
                  {startGapMinutes !== null &&
                    startGapMinutes !== state.morningMeetingMinutes && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeState((prev) => ({
                            ...prev,
                            morningMeetingMinutes: startGapMinutes,
                          }))
                        }
                        className="text-xs font-bold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                      >
                        差{startGapMinutes}分
                      </button>
                    )}
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
                  {MORNING_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        onChangeState((prev) => ({
                          ...prev,
                          morningMeetingMinutes: opt,
                        }))
                      }
                      className={`min-h-[40px] rounded-lg py-1.5 font-mono text-base font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                        state.morningMeetingMinutes === opt
                          ? 'bg-blue-700 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white/70 hover:text-slate-950'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-5 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
                <label htmlFor="break-minutes" className="text-xs font-semibold text-slate-800 sm:text-sm">
                  休憩（分）
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex min-h-[48px] w-full shrink-0 items-center rounded-xl border-2 border-slate-300 bg-white transition-colors focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 sm:w-28">
                    <input
                      id="break-minutes"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={480}
                      value={state.breakMinutes}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        onChangeState((prev) => ({ ...prev, breakMinutes: val }));
                      }}
                      className="w-full bg-transparent px-3 py-1.5 pr-8 font-mono text-xl font-bold text-slate-950 tabular-nums outline-none sm:py-2"
                    />
                    <span className="pointer-events-none absolute right-2.5 text-sm font-semibold text-slate-700">
                      分
                    </span>
                  </div>
                  <div className="hidden flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 sm:flex">
                    {BREAK_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          onChangeState((prev) => ({ ...prev, breakMinutes: preset }))
                        }
                        className={`rounded-lg px-2.5 py-1.5 font-mono text-sm font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                          state.breakMinutes === preset
                            ? 'bg-blue-700 text-white shadow-xs'
                            : 'text-slate-700 hover:bg-white/70 hover:text-slate-950'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Row 3: Attendance Time */}
            <div className="border-l-4 border-l-blue-500 bg-blue-50/55 px-3.5 py-3.5 sm:px-6 sm:py-5">
              <div className="mb-2.5 flex items-center justify-between gap-2 sm:mb-3">
                <div className="flex min-w-0 items-center gap-2">
                  <h3 className="rounded-md bg-blue-200/80 px-2.5 py-0.5 text-sm font-bold text-blue-950 whitespace-nowrap shrink-0 sm:text-base">
                    勤務時間
                  </h3>
                  <span className="hidden truncate text-xs font-medium text-slate-700 sm:inline">
                    休憩 {state.breakMinutes}分を引く
                  </span>
                </div>
                <div className="shrink-0 font-mono text-xs font-medium text-slate-700 tabular-nums sm:text-sm">
                  {attendanceCalc.isValid ? (
                    <>
                      <span>{attendanceCalc.rawMinutes}</span>
                      <span className="mx-0.5 text-slate-500">−</span>
                      <span>{attendanceCalc.deductedBreak}</span>
                      <span className="mx-0.5 text-slate-500">=</span>
                      <span className="text-lg font-bold text-blue-800 sm:text-xl">
                        {attendanceCalc.netMinutes}分
                      </span>
                    </>
                  ) : (
                    <span className="text-amber-800 font-semibold">時刻確認</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                <TimeInput
                  id="attendance-start"
                  label="開始時刻"
                  value={state.attendanceStart}
                  onChange={(val) =>
                    onChangeState((prev) => ({ ...prev, attendanceStart: val }))
                  }
                />
                <TimeInput
                  id="attendance-end"
                  label="終了時刻"
                  value={state.attendanceEnd}
                  onChange={(val) =>
                    onChangeState((prev) => ({ ...prev, attendanceEnd: val }))
                  }
                />
              </div>

              {(attendanceCalc.needsNextDayHint || state.attendanceNextDay) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span>
                    {attendanceCalc.needsNextDayHint
                      ? '終了時刻が開始時刻より前になっています。翌日終了として計算しますか？'
                      : '翌日終了（+24時間）として計算しています'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeState((prev) => ({
                        ...prev,
                        attendanceNextDay: !prev.attendanceNextDay,
                      }))
                    }
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                      state.attendanceNextDay
                        ? 'bg-blue-700 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {state.attendanceNextDay ? '翌日終了: オン' : '翌日終了にする'}
                  </button>
                </div>
              )}

              {attendanceCalc.exceedsBreak && (
                <p className="mt-2 text-xs text-amber-700">
                  休憩時間（{state.breakMinutes}分）が経過時間（{attendanceCalc.rawMinutes}
                  分）を上回るため、0分として計算しています。
                </p>
              )}
            </div>

            {/* Row 4: Auto-summed 作業時間合計 (read-only) */}
            <div className="flex items-center justify-between gap-2 border-l-4 border-l-emerald-500 bg-emerald-50/60 px-3.5 py-3 sm:px-6 sm:py-4">
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="rounded-md bg-emerald-200/80 px-2.5 py-0.5 text-sm font-bold text-emerald-950 whitespace-nowrap shrink-0 sm:text-base">
                  作業時間合計
                </h3>
                <span className="truncate text-xs font-medium text-slate-700 sm:text-sm">
                  下の作業の自動合計
                </span>
              </div>
              <div className="shrink-0 font-mono text-sm font-medium text-slate-700 tabular-nums">
                <span className="hidden sm:inline">{taskFormulaShort} = </span>
                <span className="text-xl font-bold text-emerald-800 sm:text-2xl">
                  {totalTaskNetMinutes}分
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Panel 2: Task Breakdown */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-3 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">作業別の時間入力</h2>
              <p className="mt-0.5 hidden text-xs text-slate-600 sm:block">
                色分けされたA・B・Cの3項目 · 入力すると自動で合計されます
              </p>
            </div>
            {state.tasks.length < MAX_TASKS ? (
              <button
                type="button"
                onClick={handleAddTask}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>作業を追加</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0 sm:text-sm">
                {state.tasks.length} / {MAX_TASKS}項目
              </span>
            )}
          </div>

          {state.tasks.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">作業項目がまだありません。</p>
              <button
                type="button"
                onClick={handleAddTask}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>最初の作業を追加</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {state.tasks.map((task, idx) => {
                const calc = taskCalcs[idx];
                const theme = TASK_THEMES[idx % TASK_THEMES.length];
                return (
                  <div key={task.id} className={`${theme.row} px-3.5 py-3.5 sm:px-6 sm:py-5`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-bold ${theme.badge}`}
                        >
                          {theme.letter}
                        </span>
                        <input
                          type="text"
                          value={task.name}
                          aria-label={`作業${idx + 1}の名前`}
                          placeholder="作業名"
                          onChange={(e) => updateTask(task.id, { name: e.target.value })}
                          className="min-h-[42px] w-24 shrink-0 rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-950 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 sm:w-36 sm:px-3 sm:py-1.5 sm:text-base"
                        />

                        <select
                          value={task.formEntryId || ''}
                          aria-label={`作業${idx + 1}のフォーム連携項目`}
                          onChange={(e) => handleTaskFormFieldChange(task, e.target.value)}
                          className="min-h-[42px] min-w-0 flex-1 rounded-lg border-2 border-slate-300 bg-white px-2 py-1 text-sm font-semibold text-slate-900 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 sm:max-w-52 sm:px-2.5 sm:py-1.5"
                        >
                          <option value="">フォーム項目</option>
                          <optgroup label="直接業務">
                            {DIRECT_FIELDS.map((f) => (
                              <option key={f.entryId} value={f.entryId}>
                                {f.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="間接業務">
                            {INDIRECT_FIELDS.map((f) => (
                              <option key={f.entryId} value={f.entryId}>
                                {f.label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
                        <div className="text-right font-mono tabular-nums whitespace-nowrap">
                          <span className={`text-xl font-bold sm:text-2xl ${theme.minutes}`}>
                            {calc ? calc.netMinutes : 0}
                          </span>
                          <span className="ml-0.5 text-xs font-semibold text-slate-700 sm:text-sm">分</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveTask(task.id)}
                          aria-label={`${task.name || '作業'}を削除`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-blue-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 sm:mt-3.5">
                      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                        <TimeInput
                          id={`task-start-${task.id}`}
                          label="開始時刻"
                          value={task.startTime}
                          onChange={(val) => updateTask(task.id, { startTime: val })}
                        />
                        <TimeInput
                          id={`task-end-${task.id}`}
                          label="終了時刻"
                          value={task.endTime}
                          onChange={(val) => updateTask(task.id, { endTime: val })}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800 select-none">
                        <input
                          type="checkbox"
                          checked={task.deductBreak}
                          onChange={(e) =>
                            updateTask(task.id, { deductBreak: e.target.checked })
                          }
                          className="h-5 w-5 rounded border-slate-400 text-blue-700 focus:ring-blue-600"
                        />
                        <span>休憩{state.breakMinutes}分を引く</span>
                      </label>

                      <div className="truncate text-xs font-semibold text-slate-700 font-mono tabular-nums sm:text-sm">
                        {calc && !calc.isValid ? (
                          <span className="text-amber-800">終了が開始より前</span>
                        ) : calc && calc.deductedBreak > 0 ? (
                          <span>
                            {calc.rawMinutes}−{calc.deductedBreak}分 ·{' '}
                            {formatHoursAndMinutes(calc.netMinutes)}
                          </span>
                        ) : calc ? (
                          <span>{formatHoursAndMinutes(calc.netMinutes)}</span>
                        ) : null}
                      </div>
                    </div>

                    {calc && (calc.needsNextDayHint || task.isNextDay) && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 text-xs font-medium text-slate-800 border border-slate-200">
                          <span>
                            {calc.needsNextDayHint
                              ? '終了時刻が開始時刻より前です。翌日終了にしますか？'
                              : '翌日終了（+24時間）として計算しています'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateTask(task.id, { isNextDay: !task.isNextDay })
                            }
                            className={`rounded-md px-3 py-1.5 font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              task.isNextDay
                                ? 'bg-blue-700 text-white'
                                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            {task.isNextDay ? '翌日終了: オン' : '翌日終了にする'}
                          </button>
                        </div>
                      )}
                  </div>
                );
              })}

              {(hasOtherIndirectTask || state.otherIndirectContent.trim().length > 0) && (
                <div className="px-4 py-4 sm:px-6">
                  <label
                    htmlFor="other-indirect-content"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    その他の内容（フォーム「その他間接業務」用・任意）
                  </label>
                  <input
                    id="other-indirect-content"
                    type="text"
                    value={state.otherIndirectContent}
                    placeholder="例: 面談、清掃研修など"
                    onChange={(e) =>
                      onChangeState((prev) => ({
                        ...prev,
                        otherIndirectContent: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-950 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-l-4 border-l-emerald-500 bg-emerald-50/65 px-3.5 py-3.5 sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded-md bg-emerald-200/80 px-2.5 py-0.5 text-sm font-bold text-emerald-950 whitespace-nowrap shrink-0">
                    作業時間合計
                  </span>
                  <span className="truncate font-mono text-xs font-semibold text-slate-700 tabular-nums sm:text-sm">
                    {taskFormulaShort}
                  </span>
                </div>
                <div className="shrink-0 font-mono tabular-nums whitespace-nowrap">
                  <span className="text-2xl font-bold text-emerald-800 sm:text-3xl">
                    {totalTaskNetMinutes}
                  </span>
                  <span className="ml-0.5 text-sm font-bold text-emerald-800">分</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Live Calculation Results & Google Form Reflection */}
      <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:col-span-5 lg:gap-6">
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-3.5 py-2.5 sm:px-6 sm:py-4">
            <h2 className="text-sm font-semibold text-slate-900 sm:text-base">計算結果（分数）</h2>
            <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
              {formatShortDate(state.date)} · 毎日の休憩 {state.breakMinutes}分を自動控除
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {/* Primary Results: side-by-side on mobile, stacked on desktop */}
            <div className="grid grid-cols-2 divide-x divide-slate-200 lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
              {/* Primary Result 1: 勤務時間 */}
              <div className="bg-blue-50/40 px-3 py-3 sm:px-6 sm:py-5">
                <div className="flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between lg:gap-4">
                  <div>
                    <p className="inline-block rounded-md bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-900 sm:px-2.5 sm:text-sm">
                      勤務時間
                    </p>
                    <p className="mt-0.5 hidden text-xs text-slate-600 sm:block">
                      休憩 {state.breakMinutes}分控除後
                    </p>
                  </div>
                  <div className="lg:text-right">
                    <span className="font-mono text-2xl font-bold tracking-tight text-blue-700 tabular-nums sm:text-4xl">
                      {attendanceCalc.netMinutes}
                    </span>
                    <span className="ml-0.5 text-sm font-semibold text-blue-700 sm:ml-1 sm:text-base">
                      分
                    </span>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 font-mono tabular-nums sm:mt-2.5 sm:text-xs">
                  <span>
                    {state.attendanceStart}〜{state.attendanceEnd}
                    {state.attendanceNextDay ? '(翌)' : ''}
                  </span>
                  <span className="hidden sm:inline">
                    {attendanceCalc.rawMinutes}分 − {attendanceCalc.deductedBreak}分 ·{' '}
                    {formatHoursAndMinutes(attendanceCalc.netMinutes)}
                  </span>
                </div>
              </div>

              {/* Primary Result 2: 作業時間合計 (Auto-sum of tasks) */}
              <div className="bg-emerald-50/40 px-3 py-3 sm:px-6 sm:py-5">
                <div className="flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between lg:gap-4">
                  <div>
                    <p className="inline-block rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900 sm:px-2.5 sm:text-sm">
                      作業時間合計
                    </p>
                    <p className="mt-0.5 hidden text-xs text-slate-600 sm:block">
                      A・B・Cの自動合計
                    </p>
                  </div>
                  <div className="lg:text-right">
                    <span className="font-mono text-2xl font-bold tracking-tight text-emerald-700 tabular-nums sm:text-4xl">
                      {totalTaskNetMinutes}
                    </span>
                    <span className="ml-0.5 text-sm font-semibold text-emerald-700 sm:ml-1 sm:text-base">
                      分
                    </span>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-600 font-mono tabular-nums sm:mt-2.5 sm:text-xs">
                  <span>{taskFormulaShort}</span>
                  <span className="hidden sm:inline">
                    {totalTaskDeductedBreak > 0
                      ? `${totalTaskRawMinutes}分 − ${totalTaskDeductedBreak}分 · `
                      : ''}
                    {formatHoursAndMinutes(totalTaskNetMinutes)}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Result 3: 作業別結果 */}
            <div className="px-3.5 py-3 sm:px-6 sm:py-5">
              <div className="mb-2 flex items-baseline justify-between sm:mb-3">
                <h3 className="text-xs font-semibold text-slate-900 sm:text-sm">作業別の分数</h3>
                <span className="text-[11px] text-slate-500 sm:text-xs">各作業の控除後時間</span>
              </div>

              {taskCalcs.length === 0 ? (
                <p className="text-sm text-slate-500">作業がありません</p>
              ) : (
                <div className="space-y-1.5">
                  {taskCalcs.map((t, idx) => {
                    const theme = TASK_THEMES[idx % TASK_THEMES.length];
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-3 rounded-r-lg py-2 pr-2.5 ${theme.summaryRow}`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold ${theme.badge}`}
                          >
                            {theme.letter}
                          </span>
                          <p className="truncate text-sm font-bold text-slate-900">{t.name}</p>
                          <p className="shrink-0 text-xs font-medium text-slate-600 font-mono tabular-nums">
                            {t.deductedBreak > 0
                              ? `${t.rawMinutes}−${t.deductedBreak}分`
                              : `${t.rawMinutes}分`}
                          </p>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <span className={`text-lg font-bold sm:text-xl ${theme.minutes}`}>
                            {t.netMinutes}
                          </span>
                          <span className="ml-0.5 text-xs font-semibold text-slate-700">分</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-2.5 flex items-baseline justify-between border-t border-slate-200 pt-2.5 sm:mt-4 sm:pt-3">
                <span className="text-xs font-medium text-slate-600">
                  作業時間合計（自動）
                </span>
                <div className="font-mono tabular-nums">
                  <span className="text-base font-bold text-emerald-700 sm:text-lg">
                    {totalTaskNetMinutes}
                  </span>
                  <span className="ml-0.5 text-xs font-medium text-emerald-700">分</span>
                  <span className="ml-1.5 hidden text-xs text-slate-500 sm:inline">
                    · {formatHoursAndMinutes(totalTaskNetMinutes)}
                  </span>
                </div>
              </div>
            </div>

            {/* Google Form Reflection Block */}
            <div className="px-3.5 py-3 sm:px-6 sm:py-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 sm:text-sm">
                  Googleフォームに反映
                </h3>
                <span className="text-[11px] text-slate-500 sm:text-xs">御殿場南フォーム</span>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600 font-mono tabular-nums">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">日付 / 氏名</span>
                  <span className="text-slate-900">
                    {formatShortDate(state.date)} / {state.fullName.trim() || '（未入力）'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">朝礼 / 勤務時間（分）</span>
                  <span className="text-slate-900">
                    {state.morningMeetingMinutes}分 / {attendanceCalc.netMinutes}分
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">作業時間合計（分）</span>
                  <span className="font-semibold text-emerald-700">
                    {prefilledForm.taskTotalValue}分
                  </span>
                </div>
                {prefilledForm.mappedTaskEntries.map((item) => (
                  <div key={item.entryId} className="flex justify-between gap-2">
                    <span className="text-slate-500">{item.label}</span>
                    <span className="text-slate-900">{item.minutes}分</span>
                  </div>
                ))}
              </div>

              {prefilledForm.mappedTaskEntries.length === 0 && (
                <p className="mt-2.5 text-xs text-slate-500">
                  各作業の「フォーム項目」を選ぶと、本館・新館・山羊ルートなどの各欄にも自動入力されます。
                </p>
              )}

              <a
                href={prefilledForm.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenGoogleForm}
                className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap"
              >
                <span>入力済みのGoogleフォームを開く</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            {/* Memo & Save / Copy Actions */}
            <div className="px-3.5 py-3 sm:px-6 sm:py-5">
              <div className="flex flex-col gap-1 sm:gap-1.5">
                <label htmlFor="work-memo" className="text-[11px] font-medium text-slate-600 sm:text-xs">
                  メモ（記録保存用・任意）
                </label>
                <input
                  id="work-memo"
                  type="text"
                  value={state.memo}
                  placeholder="備考など"
                  onChange={(e) =>
                    onChangeState((prev) => ({ ...prev, memo: e.target.value }))
                  }
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 sm:py-2"
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-3">
                <button
                  type="button"
                  onClick={onCopySummary}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:px-4 sm:py-2.5"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700">コピー完了</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>結果をコピー</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onSaveRecord}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 sm:px-4 sm:py-2.5"
                >
                  {savedJustNow ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700">保存しました</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      <span>履歴に保存</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      </aside>

      {/* Mobile Sticky Bottom Summary & Form Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur-sm shadow-[0_-4px_12px_rgba(15,23,42,0.06)] lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3 font-mono tabular-nums">
            <div className="leading-tight">
              <span className="block text-[11px] font-bold text-blue-900">勤務時間</span>
              <span className="text-lg font-bold text-blue-700">
                {attendanceCalc.netMinutes}
                <span className="ml-0.5 text-xs font-semibold">分</span>
              </span>
            </div>
            <div className="h-7 w-px bg-slate-300" aria-hidden="true" />
            <div className="leading-tight">
              <span className="block text-[11px] font-bold text-emerald-900">作業合計</span>
              <span className="text-lg font-bold text-emerald-700">
                {totalTaskNetMinutes}
                <span className="ml-0.5 text-xs font-semibold">分</span>
              </span>
            </div>
          </div>

          <a
            href={prefilledForm.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenGoogleForm}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition-colors active:scale-[0.98] hover:bg-blue-800 whitespace-nowrap"
          >
            <span>フォームを開く</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {showCheers &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center px-6"
            role="status"
            aria-live="polite"
          >
            <div className="animate-cheers-flash flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/92 px-8 py-6 text-white shadow-2xl backdrop-blur-md">
              <CheckCircle2 className="h-9 w-9 text-emerald-400" aria-hidden="true" />
              <p className="text-2xl font-bold tracking-wider">お疲れ様！</p>
              <p className="text-xs text-slate-300">Googleフォームを開いています…</p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
