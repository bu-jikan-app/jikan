import { useEffect, useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { CalculatorWorkspace } from './components/CalculatorWorkspace';
import { HistoryView } from './components/HistoryView';
import { QrShareView } from './components/QrShareView';
import {
  DEFAULT_FULL_NAME,
  MAX_TASKS,
  SavedWorkRecord,
  TaskItem,
  WorkCalculatorState,
  buildSummaryCopyText,
  calculateRangeWithBreak,
  calculateTask,
  createDefaultExampleState,
  createEmptyState,
} from './types/workTime';

const DRAFT_STORAGE_KEY = 'work-time-calc-draft-v1';
const RECORDS_STORAGE_KEY = 'work-time-calc-records-v1';

type ActiveTab = 'calculator' | 'history' | 'qr';

function loadInitialDraft(): WorkCalculatorState {
  const base = createDefaultExampleState();
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkCalculatorState>;
      if (parsed && Array.isArray(parsed.tasks)) {
        let tasks: TaskItem[] = parsed.tasks.slice(0, MAX_TASKS).map((t) => ({
          ...t,
          mode: 'range',
        }));
        if (
          tasks.length === 2 &&
          tasks[0]?.id === 'task-a' &&
          tasks[1]?.id === 'task-b'
        ) {
          tasks = [...tasks, base.tasks[2]];
        }
        return {
          ...base,
          ...parsed,
          tasks,
          fullName: parsed.fullName ?? DEFAULT_FULL_NAME,
          morningMeetingMinutes: parsed.morningMeetingMinutes ?? '10',
          otherIndirectContent: parsed.otherIndirectContent ?? '',
        };
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return base;
}

function loadInitialRecords(): SavedWorkRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedWorkRecord[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return [];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [state, setState] = useState<WorkCalculatorState>(loadInitialDraft);
  const [records, setRecords] = useState<SavedWorkRecord[]>(loadInitialRecords);
  const [copied, setCopied] = useState(false);
  const [savedJustNow, setSavedJustNow] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }, [records]);

  const attendanceCalc = useMemo(
    () =>
      calculateRangeWithBreak(
        state.attendanceStart,
        state.attendanceEnd,
        state.breakMinutes,
        state.attendanceNextDay
      ),
    [state.attendanceStart, state.attendanceEnd, state.breakMinutes, state.attendanceNextDay]
  );

  const taskCalcs = useMemo(
    () => state.tasks.map((task) => calculateTask(task, state.breakMinutes)),
    [state.tasks, state.breakMinutes]
  );

  const handleCopySummary = async () => {
    const text = buildSummaryCopyText(state, attendanceCalc, taskCalcs);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Fall through to iOS-compatible textarea fallback
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.width = '1px';
    textarea.style.height = '1px';
    textarea.style.opacity = '0';
    textarea.style.fontSize = '16px';
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const previousRange =
      selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    document.execCommand('copy');

    document.body.removeChild(textarea);
    if (previousRange && selection) {
      selection.removeAllRanges();
      selection.addRange(previousRange);
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveRecord = () => {
    const taskTotalMinutes = taskCalcs.reduce((sum, t) => sum + t.netMinutes, 0);
    const newRecord: SavedWorkRecord = {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      savedAt: new Date().toISOString(),
      state: structuredClone(state),
      summary: {
        attendanceNetMinutes: attendanceCalc.netMinutes,
        laborNetMinutes: taskTotalMinutes,
        taskTotalMinutes,
        taskBreakdown: taskCalcs.map((t) => ({
          name: t.name,
          netMinutes: t.netMinutes,
          rawMinutes: t.rawMinutes,
          deductedBreak: t.deductedBreak,
        })),
      },
    };
    setRecords((prev) => [newRecord, ...prev]);
    setSavedJustNow(true);
    setTimeout(() => setSavedJustNow(false), 2000);
  };

  const handleLoadRecord = (record: SavedWorkRecord) => {
    const base = createDefaultExampleState(state.fullName);
    const cloned = structuredClone(record.state);
    setState({
      ...base,
      ...cloned,
      tasks: cloned.tasks.slice(0, MAX_TASKS).map((t) => ({
        ...t,
        mode: 'range' as const,
      })),
      fullName: record.state.fullName ?? state.fullName ?? DEFAULT_FULL_NAME,
      morningMeetingMinutes: record.state.morningMeetingMinutes ?? '10',
      otherIndirectContent: record.state.otherIndirectContent ?? '',
    });
    setActiveTab('calculator');
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar: 3-zone contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-8 sm:px-6 sm:py-3.5">
          {/* Zone 1: Single-line brand title */}
          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className="text-left text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-base focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            勤務時間カリキュレーター
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="flex items-center gap-3 sm:gap-6" aria-label="メインナビゲーション">
            <button
              type="button"
              onClick={() => setActiveTab('calculator')}
              className={`border-b-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                activeTab === 'calculator'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              時間計算
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`border-b-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                activeTab === 'history'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              履歴（{records.length}）
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('qr')}
              className={`border-b-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                activeTab === 'qr'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              QRコード
            </button>
          </nav>

          {/* Zone 3: Primary action */}
          <div className="hidden shrink-0 sm:block">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>コピー完了</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>結果をコピー</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto max-w-6xl px-3 py-3 sm:px-6 sm:py-8 ${
          activeTab === 'calculator' ? 'pb-20 lg:pb-8' : 'pb-8'
        }`}
      >
        <div className="mb-2.5 sm:mb-6">
          <h1 className="text-base font-bold tracking-tight text-slate-900 text-balance sm:text-2xl">
            {activeTab === 'calculator'
              ? '勤務時間・作業時間合計の分数計算'
              : activeTab === 'history'
                ? '保存した勤務時間ログ'
                : '共有用QRコードの作成'}
          </h1>
          <p className="mt-1 hidden text-sm text-slate-600 sm:block">
            {activeTab === 'calculator'
              ? '勤務時間は開始・終了時刻から休憩を引いて計算し、作業時間合計はA〜Cの作業時間を自動で合計します。'
              : activeTab === 'history'
                ? '日ごとに保存した勤務時間・作業時間合計・作業別の分数記録を確認・CSV出力できます。'
                : 'スマホで読み取ってそのまま使えるQRコードを表示・画像保存できます。'}
          </p>
        </div>

        {activeTab === 'calculator' ? (
          <CalculatorWorkspace
            state={state}
            attendanceCalc={attendanceCalc}
            taskCalcs={taskCalcs}
            copied={copied}
            savedJustNow={savedJustNow}
            onChangeState={setState}
            onLoadExample={() => setState(createDefaultExampleState(state.fullName))}
            onResetEmpty={() => setState(createEmptyState(state.fullName))}
            onCopySummary={handleCopySummary}
            onSaveRecord={handleSaveRecord}
          />
        ) : activeTab === 'history' ? (
          <HistoryView
            records={records}
            onLoadRecord={handleLoadRecord}
            onDeleteRecord={handleDeleteRecord}
            onGoToCalculator={() => setActiveTab('calculator')}
          />
        ) : (
          <QrShareView />
        )}
      </main>
    </div>
  );
}
