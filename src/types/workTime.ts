export type TaskInputMode = 'minutes' | 'range';
export type MorningMeetingMinutes = '0' | '5' | '10' | '15';
export type FormTaskTotalSource = 'labor' | 'tasks';

export const GOOGLE_FORM_BASE_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSd0r6fbwVIS-P_On2AL_mXy1bvbTdTLwQGOm5kxeWlFJL_shQ/viewform';

export const GOOGLE_FORM_ENTRY_IDS = {
  date: 'entry.1289296790',
  fullName: 'entry.1993126639',
  morningMeeting: 'entry.1645159600',
  attendanceMinutes: 'entry.834410838',
  taskTotalMinutes: 'entry.1126755209',
  otherIndirectContent: 'entry.1455384397',
} as const;

export interface GoogleFormTaskField {
  entryId: string;
  label: string;
  category: '直接業務' | '間接業務';
}

export const GOOGLE_FORM_TASK_FIELDS: GoogleFormTaskField[] = [
  { entryId: 'entry.1221030486', label: '本館（分）', category: '直接業務' },
  { entryId: 'entry.1297135828', label: '新館（分）', category: '直接業務' },
  { entryId: 'entry.1220113950', label: '山羊ルート（分）', category: '直接業務' },
  { entryId: 'entry.1657497029', label: '山羊入り込みチェック', category: '直接業務' },
  { entryId: 'entry.983986934', label: '共有・柚子の湯（分）', category: '直接業務' },
  { entryId: 'entry.917412656', label: '宴会場（分）', category: '直接業務' },
  { entryId: 'entry.167579022', label: '会議室（分）', category: '直接業務' },
  { entryId: 'entry.1402611820', label: '特掃 OP 本館（分）', category: '直接業務' },
  { entryId: 'entry.925081993', label: '特掃 OP 新館（分）', category: '直接業務' },
  { entryId: 'entry.492605585', label: '特掃 OP ヤギ（分）', category: '直接業務' },
  { entryId: 'entry.1231042774', label: '指示書準備（分）', category: '間接業務' },
  { entryId: 'entry.1520160379', label: '教育（分）', category: '間接業務' },
  { entryId: 'entry.910266253', label: '日報（分）', category: '間接業務' },
  { entryId: 'entry.1980732244', label: '発注（分）', category: '間接業務' },
  { entryId: 'entry.306201313', label: 'その他間接業務（分）', category: '間接業務' },
];

export interface TaskItem {
  id: string;
  name: string;
  formEntryId?: string;
  mode: TaskInputMode;
  directMinutes: number;
  startTime: string;
  endTime: string;
  isNextDay: boolean;
  deductBreak: boolean;
}

export interface WorkCalculatorState {
  date: string;
  fullName: string;
  morningMeetingMinutes: MorningMeetingMinutes;
  breakMinutes: number;
  attendanceStart: string;
  attendanceEnd: string;
  attendanceNextDay: boolean;
  laborStart?: string;
  laborEnd?: string;
  laborNextDay?: boolean;
  tasks: TaskItem[];
  otherIndirectContent: string;
  taskTotalSource?: FormTaskTotalSource;
  memo: string;
}

export interface TaskCalculationResult {
  id: string;
  name: string;
  formEntryId?: string;
  mode: TaskInputMode;
  rawMinutes: number;
  deductedBreak: number;
  netMinutes: number;
  isValid: boolean;
  needsNextDayHint: boolean;
  exceedsBreak: boolean;
}

export interface RangeCalculationResult {
  rawMinutes: number;
  deductedBreak: number;
  netMinutes: number;
  isValid: boolean;
  needsNextDayHint: boolean;
  exceedsBreak: boolean;
}

export interface SavedWorkRecord {
  id: string;
  savedAt: string;
  state: WorkCalculatorState;
  summary: {
    attendanceNetMinutes: number;
    laborNetMinutes: number;
    taskTotalMinutes: number;
    taskBreakdown: Array<{
      name: string;
      netMinutes: number;
      rawMinutes: number;
      deductedBreak: number;
    }>;
  };
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_FULL_NAME = '';
export const MAX_TASKS = 3;
export const DEFAULT_TASK_NAMES = ['A作業', 'B作業', 'C作業'] as const;

export function createDefaultExampleState(preservedName?: string): WorkCalculatorState {
  const fullName = preservedName !== undefined ? preservedName : DEFAULT_FULL_NAME;
  return {
    date: getTodayLocalDate(),
    fullName,
    morningMeetingMinutes: '10',
    breakMinutes: 15,
    attendanceStart: '09:00',
    attendanceEnd: '15:12',
    attendanceNextDay: false,
    tasks: [
      {
        id: 'task-a',
        name: 'A作業',
        formEntryId: '',
        mode: 'range',
        directMinutes: 30,
        startTime: '09:00',
        endTime: '09:30',
        isNextDay: false,
        deductBreak: false,
      },
      {
        id: 'task-b',
        name: 'B作業',
        formEntryId: '',
        mode: 'range',
        directMinutes: 0,
        startTime: '09:10',
        endTime: '15:10',
        isNextDay: false,
        deductBreak: true,
      },
      {
        id: 'task-c',
        name: 'C作業',
        formEntryId: '',
        mode: 'range',
        directMinutes: 0,
        startTime: '09:10',
        endTime: '09:10',
        isNextDay: false,
        deductBreak: false,
      },
    ],
    otherIndirectContent: '',
    memo: '',
  };
}

export function createEmptyState(preservedName?: string): WorkCalculatorState {
  const fullName = preservedName !== undefined ? preservedName : DEFAULT_FULL_NAME;
  return {
    date: getTodayLocalDate(),
    fullName,
    morningMeetingMinutes: '10',
    breakMinutes: 15,
    attendanceStart: '09:00',
    attendanceEnd: '17:00',
    attendanceNextDay: false,
    tasks: [
      {
        id: 'task-a',
        name: 'A作業',
        formEntryId: '',
        mode: 'range',
        directMinutes: 0,
        startTime: '09:10',
        endTime: '09:10',
        isNextDay: false,
        deductBreak: false,
      },
      {
        id: 'task-b',
        name: 'B作業',
        formEntryId: '',
        mode: 'range',
        directMinutes: 0,
        startTime: '09:10',
        endTime: '17:00',
        isNextDay: false,
        deductBreak: true,
      },
      {
        id: 'task-c',
        name: 'C作業',
        formEntryId: '',
        mode: 'range',
        directMinutes: 0,
        startTime: '09:10',
        endTime: '09:10',
        isNextDay: false,
        deductBreak: false,
      },
    ],
    otherIndirectContent: '',
    memo: '',
  };
}

/**
 * Full-width numbers/colons to half-width, supports Japanese time strings like
 * "9時", "9時10分", "9：10", "09:10", "1512", "910".
 */
export function parseJapaneseTime(raw: string): string | null {
  const normalized = raw
    .trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/：/g, ':')
    .replace(/\s+/g, '');

  if (!normalized) return null;

  const jpMatch = normalized.match(/^(\d{1,2})時(?:(\d{1,2})分?)?$/);
  if (jpMatch) {
    const h = Number(jpMatch[1]);
    const m = jpMatch[2] !== undefined ? Number(jpMatch[2]) : 0;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return null;
  }

  const colonMatch = normalized.match(/^(\d{1,2}):(\d{1,2})$/);
  if (colonMatch) {
    const h = Number(colonMatch[1]);
    const m = Number(colonMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return null;
  }

  const digitsMatch = normalized.match(/^(\d{1,4})$/);
  if (digitsMatch) {
    const digits = digitsMatch[1];
    let h = 0;
    let m = 0;
    if (digits.length <= 2) {
      h = Number(digits);
      m = 0;
    } else if (digits.length === 3) {
      h = Number(digits.slice(0, 1));
      m = Number(digits.slice(1));
    } else {
      h = Number(digits.slice(0, 2));
      m = Number(digits.slice(2));
    }
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return null;
  }

  return null;
}

export function timeToMinutes(hhmm: string): number | null {
  const match = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function calculateRangeWithBreak(
  startTime: string,
  endTime: string,
  breakMinutes: number,
  isNextDay: boolean
): RangeCalculationResult {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const safeBreak = Math.max(0, Math.floor(Number.isFinite(breakMinutes) ? breakMinutes : 0));

  if (start === null || end === null) {
    return {
      rawMinutes: 0,
      deductedBreak: 0,
      netMinutes: 0,
      isValid: false,
      needsNextDayHint: false,
      exceedsBreak: false,
    };
  }

  if (end < start && !isNextDay) {
    return {
      rawMinutes: 0,
      deductedBreak: 0,
      netMinutes: 0,
      isValid: false,
      needsNextDayHint: true,
      exceedsBreak: false,
    };
  }

  const rawMinutes = end < start && isNextDay ? end + 24 * 60 - start : end - start;
  const exceedsBreak = safeBreak > rawMinutes;
  const deductedBreak = Math.min(rawMinutes, safeBreak);
  const netMinutes = Math.max(0, rawMinutes - safeBreak);

  return {
    rawMinutes,
    deductedBreak,
    netMinutes,
    isValid: true,
    needsNextDayHint: false,
    exceedsBreak,
  };
}

export function calculateTask(task: TaskItem, breakMinutes: number): TaskCalculationResult {
  const safeBreak = Math.max(0, Math.floor(Number.isFinite(breakMinutes) ? breakMinutes : 0));

  const rangeRes = calculateRangeWithBreak(
    task.startTime,
    task.endTime,
    task.deductBreak ? safeBreak : 0,
    task.isNextDay
  );

  return {
    id: task.id,
    name: task.name || '無題の作業',
    formEntryId: task.formEntryId,
    mode: 'range',
    rawMinutes: rangeRes.rawMinutes,
    deductedBreak: rangeRes.deductedBreak,
    netMinutes: rangeRes.netMinutes,
    isValid: rangeRes.isValid,
    needsNextDayHint: rangeRes.needsNextDayHint,
    exceedsBreak: rangeRes.exceedsBreak,
  };
}

export function formatShortDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${Number(match[2])}/${Number(match[3])}`;
}

export function formatHoursAndMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}分`;
  if (m === 0) return `${h}時間`;
  return `${h}時間${m}分`;
}

export function buildPrefilledGoogleFormUrl(
  state: WorkCalculatorState,
  attendance: RangeCalculationResult,
  tasks: TaskCalculationResult[]
): {
  url: string;
  mappedTaskEntries: Array<{ entryId: string; label: string; minutes: number }>;
  taskTotalValue: number;
} {
  const params = new URLSearchParams();
  params.set('usp', 'pp_url');

  if (state.date) {
    params.set(GOOGLE_FORM_ENTRY_IDS.date, state.date);
  }
  if (state.fullName.trim()) {
    params.set(GOOGLE_FORM_ENTRY_IDS.fullName, state.fullName.trim());
  }
  params.set(GOOGLE_FORM_ENTRY_IDS.morningMeeting, state.morningMeetingMinutes || '10');
  params.set(GOOGLE_FORM_ENTRY_IDS.attendanceMinutes, String(attendance.netMinutes));

  const taskTotalValue = tasks.reduce((sum, t) => sum + t.netMinutes, 0);
  params.set(GOOGLE_FORM_ENTRY_IDS.taskTotalMinutes, String(taskTotalValue));

  // Aggregate mapped task minutes by Google Form entryId
  const aggregated = new Map<string, number>();
  for (const task of tasks) {
    if (task.formEntryId) {
      aggregated.set(
        task.formEntryId,
        (aggregated.get(task.formEntryId) ?? 0) + task.netMinutes
      );
    }
  }

  const mappedTaskEntries: Array<{ entryId: string; label: string; minutes: number }> = [];
  for (const field of GOOGLE_FORM_TASK_FIELDS) {
    const minutes = aggregated.get(field.entryId);
    if (minutes !== undefined) {
      params.set(field.entryId, String(minutes));
      mappedTaskEntries.push({
        entryId: field.entryId,
        label: field.label,
        minutes,
      });
    }
  }

  if (state.otherIndirectContent.trim()) {
    params.set(
      GOOGLE_FORM_ENTRY_IDS.otherIndirectContent,
      state.otherIndirectContent.trim()
    );
  }

  return {
    url: `${GOOGLE_FORM_BASE_URL}?${params.toString()}`,
    mappedTaskEntries,
    taskTotalValue,
  };
}

export function buildSummaryCopyText(
  state: WorkCalculatorState,
  attendance: RangeCalculationResult,
  tasks: TaskCalculationResult[]
): string {
  const totalTaskMinutes = tasks.reduce((sum, t) => sum + t.netMinutes, 0);
  const formula = tasks.length > 0
    ? tasks.map((t) => `${t.name} ${t.netMinutes}分`).join(' + ')
    : '作業なし';

  const lines: string[] = [
    `【勤務時間計算】${formatShortDate(state.date)}`,
    state.fullName.trim() ? `氏名: ${state.fullName.trim()}` : '',
    `朝礼: ${state.morningMeetingMinutes}分 / 休憩時間: ${state.breakMinutes}分`,
    `勤務時間（休憩控除後）: ${attendance.netMinutes}分（${state.attendanceStart}〜${state.attendanceEnd} / ${attendance.rawMinutes}分 − ${attendance.deductedBreak}分）`,
    `作業時間合計（自動合計）: ${totalTaskMinutes}分（${formula}）`,
    `--- 作業内訳 ---`,
  ].filter(Boolean);

  for (const t of tasks) {
    if (t.deductedBreak > 0) {
      lines.push(`${t.name}: ${t.netMinutes}分（${t.rawMinutes}分 − 休憩${t.deductedBreak}分）`);
    } else {
      lines.push(`${t.name}: ${t.netMinutes}分`);
    }
  }

  if (state.memo.trim()) {
    lines.push(`メモ: ${state.memo.trim()}`);
  }

  return lines.join('\n');
}
