import { useState } from 'react';
import { Download, Search, Trash2, ArrowUpRight } from 'lucide-react';
import { SavedWorkRecord, formatHoursAndMinutes, formatShortDate } from '../types/workTime';

interface HistoryViewProps {
  records: SavedWorkRecord[];
  onLoadRecord: (record: SavedWorkRecord) => void;
  onDeleteRecord: (id: string) => void;
  onGoToCalculator: () => void;
}

export function HistoryView({
  records,
  onLoadRecord,
  onDeleteRecord,
  onGoToCalculator,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');

  const filteredRecords = records.filter((rec) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const tasksText = rec.summary.taskBreakdown.map((t) => t.name).join(' ');
    return (
      rec.state.date.toLowerCase().includes(q) ||
      formatShortDate(rec.state.date).toLowerCase().includes(q) ||
      rec.state.memo.toLowerCase().includes(q) ||
      tasksText.toLowerCase().includes(q)
    );
  });

  const totalAttendance = filteredRecords.reduce(
    (sum, r) => sum + r.summary.attendanceNetMinutes,
    0
  );
  const totalTask = filteredRecords.reduce(
    (sum, r) => sum + r.summary.taskTotalMinutes,
    0
  );

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) return;

    const header = [
      '対象日',
      '勤務時刻',
      '休憩(分)',
      '勤務時間(分)',
      '作業時間合計(分)',
      '作業内訳',
      'メモ',
    ];

    const escapeCsv = (val: string | number) => {
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = filteredRecords.map((r) => {
      const taskDesc = r.summary.taskBreakdown
        .map((t) => `${t.name}:${t.netMinutes}分`)
        .join(' / ');
      return [
        r.state.date,
        `${r.state.attendanceStart}-${r.state.attendanceEnd}`,
        r.state.breakMinutes,
        r.summary.attendanceNetMinutes,
        r.summary.taskTotalMinutes,
        taskDesc,
        r.state.memo,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = '\uFEFF' + [header.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `勤務時間記録_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Summary Bar */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-6 py-4">
          <p className="text-xs font-medium text-slate-500">記録件数</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {filteredRecords.length}
            <span className="ml-1 text-xs font-medium text-slate-500">件</span>
          </p>
        </div>
        <div className="px-6 py-4">
          <p className="text-xs font-medium text-slate-500">勤務時間 累計</p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {totalAttendance}
            <span className="ml-1 text-xs font-medium text-blue-700">分</span>
            <span className="ml-2 text-xs font-normal text-slate-500">
              · {formatHoursAndMinutes(totalAttendance)}
            </span>
          </p>
        </div>
        <div className="px-6 py-4">
          <p className="text-xs font-medium text-slate-500">作業時間合計 累計</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {totalTask}
            <span className="ml-1 text-xs font-medium text-emerald-700">分</span>
            <span className="ml-2 text-xs font-normal text-slate-500">
              · {formatHoursAndMinutes(totalTask)}
            </span>
          </p>
        </div>
      </section>

      {/* Table Panel */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="日付・作業名・メモで検索"
              aria-label="記録を検索"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSVダウンロード</span>
          </button>
        </div>

        {records.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">
              保存された勤務記録はまだありません
            </p>
            <p className="mt-1 text-xs text-slate-500">
              計算画面で「記録を保存」を押すと、日ごとの分数記録がここに蓄積されます。
            </p>
            <button
              type="button"
              onClick={onGoToCalculator}
              className="mt-4 inline-flex items-center rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              計算画面に戻る
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-500">条件に一致する記録が見つかりません。</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="px-6 py-3 whitespace-nowrap">対象日</th>
                  <th className="px-4 py-3 whitespace-nowrap">勤務時刻</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">休憩</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">勤務時間</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">作業時間合計</th>
                  <th className="px-4 py-3 whitespace-nowrap">作業内訳（控除後）</th>
                  <th className="px-6 py-3 text-right whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 align-top whitespace-nowrap">
                      <div className="font-mono text-sm font-medium text-slate-900 tabular-nums">
                        {formatShortDate(rec.state.date)}
                      </div>
                      {rec.state.memo && (
                        <div className="mt-0.5 max-w-36 truncate text-xs text-slate-500">
                          {rec.state.memo}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {rec.state.attendanceStart}〜{rec.state.attendanceEnd}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {rec.state.breakMinutes}分
                    </td>
                    <td className="px-4 py-3.5 text-right align-top font-mono text-sm font-bold text-blue-700 tabular-nums whitespace-nowrap">
                      {rec.summary.attendanceNetMinutes}分
                    </td>
                    <td className="px-4 py-3.5 text-right align-top font-mono text-sm font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                      {rec.summary.taskTotalMinutes}分
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-700">
                      <div className="flex flex-wrap gap-x-2 gap-y-1 font-mono tabular-nums">
                        {rec.summary.taskBreakdown.map((t, i) => (
                          <span key={`${t.name}-${i}`}>
                            {t.name}: <strong className="text-slate-900">{t.netMinutes}分</strong>
                            {i < rec.summary.taskBreakdown.length - 1 ? ' ·' : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-right align-top whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onLoadRecord(rec)}
                          title="計算画面に読み込む"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                        >
                          <span>開く</span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          aria-label={`${formatShortDate(rec.state.date)}の記録を削除`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                  <td className="px-6 py-3" colSpan={3}>
                    表示中の合計（{filteredRecords.length}件）
                  </td>
                  <td className="px-4 py-3 text-right text-blue-700">{totalAttendance}分</td>
                  <td className="px-4 py-3 text-right text-emerald-700">{totalTask}分</td>
                  <td className="px-4 py-3" />
                  <td className="px-6 py-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
