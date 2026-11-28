import { useId, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LineChart as LineChartIcon } from "lucide-react";
import type { DailyProgress } from "../../api/types";
import { Card } from "../ui/Card";
import { SegmentedControl } from "../ui/SegmentedControl";
import { ViewAsTableToggle } from "../ui/ViewAsTableToggle";
import { EmptyState } from "../ui/States";
import { formatDayMonth, formatLongDate, formatShortDate } from "../../lib/dates";
import { percent } from "../../lib/stats";

const RANGES = [7, 14, 21] as const;
type Range = (typeof RANGES)[number];

const SERIES = "var(--color-accent-600)";
const AXIS_TICK = { fill: "#475569", fontSize: 13 };

type Row = { date: string; label: string; minutes: number; accuracy: number | null; words: number };

function ChartTooltip({
  active,
  payload,
  kind,
}: {
  active?: boolean;
  payload?: readonly { payload?: Row }[];
  kind: "accuracy" | "minutes";
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-md">
      <p className="font-bold text-slate-900">{formatLongDate(row.date)}</p>
      {row.minutes === 0 ? (
        <p className="text-slate-600">No practice</p>
      ) : kind === "accuracy" ? (
        <p className="text-slate-700">Accuracy {percent(row.accuracy)}</p>
      ) : (
        <p className="text-slate-700">{row.minutes} minutes practised</p>
      )}
    </div>
  );
}

function trendSentence(rows: Row[]): string {
  const practised = rows.filter((r) => r.accuracy != null);
  if (practised.length < 2) return "Not enough practice yet to show a trend.";
  const first = practised[0].accuracy!;
  const last = practised[practised.length - 1].accuracy!;
  const diff = Math.round((last - first) * 100);
  const direction = diff > 2 ? "rose" : diff < -2 ? "fell" : "held steady";
  return `Accuracy ${direction} from ${percent(first)} to ${percent(last)} over ${rows.length} days.`;
}

export function ProgressCharts({ progress }: { progress: DailyProgress[] }) {
  const [range, setRange] = useState<Range>(14);
  const [showTable, setShowTable] = useState(false);
  const bodyId = useId();

  const rows: Row[] = progress.slice(-range).map((d) => ({
    date: d.date,
    label: range === 7 ? formatShortDate(d.date) : formatDayMonth(d.date),
    minutes: d.minutesPracticed,
    accuracy: d.minutesPracticed > 0 ? d.accuracy : null,
    words: d.wordsMastered,
  }));
  const chartRows = rows.map((r) => ({ ...r, accuracyPct: r.accuracy == null ? null : Math.round(r.accuracy * 100) }));
  const totalMinutes = rows.reduce((s, r) => s + r.minutes, 0);
  const daysPractised = rows.filter((r) => r.minutes > 0).length;

  return (
    <Card
      title="Progress over time"
      description="Accuracy and minutes practised each day."
      actions={
        <>
          <SegmentedControl
            legend="Time range"
            value={range}
            onChange={setRange}
            options={RANGES.map((r) => ({ value: r, label: `${r} days` }))}
          />
          <ViewAsTableToggle showTable={showTable} onChange={setShowTable} controls={bodyId} />
        </>
      }
    >
      <div id={bodyId}>
        {daysPractised === 0 ? (
          <EmptyState icon={<LineChartIcon className="size-10" />} title={`No practice in the last ${range} days`}>
            Start a live session and the progress will show up here.
          </EmptyState>
        ) : showTable ? (
          <div className="max-h-[22rem] overflow-auto rounded-xl border border-slate-200">
            <table className="w-full text-left">
              <caption className="sr-only">Daily progress for the last {range} days</caption>
              <thead className="sticky top-0 bg-slate-50 text-slate-700">
                <tr>
                  <th scope="col" className="px-4 py-2 font-bold">Date</th>
                  <th scope="col" className="px-4 py-2 text-right font-bold">Minutes practised</th>
                  <th scope="col" className="px-4 py-2 text-right font-bold">Accuracy</th>
                  <th scope="col" className="px-4 py-2 text-right font-bold">Words mastered</th>
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr key={r.date} className="border-t border-slate-200">
                    <th scope="row" className="px-4 py-2 font-normal text-slate-800">{formatLongDate(r.date)}</th>
                    {r.minutes === 0 ? (
                      <td colSpan={3} className="px-4 py-2 text-right text-slate-600">No practice</td>
                    ) : (
                      <>
                        <td className="px-4 py-2 text-right tabular-nums">{r.minutes}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{percent(r.accuracy)}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{r.words}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-2">
            <figure>
              <figcaption className="mb-3">
                <h3 className="font-bold text-slate-800">Accuracy</h3>
                <p className="text-sm text-slate-600">{trendSentence(rows)}</p>
              </figcaption>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartRows} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
                    <CartesianGrid vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} tick={AXIS_TICK} tickLine={false} axisLine={false} width={52} />
                    <Tooltip
                      cursor={{ stroke: "#94a3b8", strokeWidth: 1 }}
                      content={(props) => <ChartTooltip active={props.active} payload={props.payload as never} kind="accuracy" />}
                    />
                    <Line
                      type="monotone"
                      dataKey="accuracyPct"
                      name="Accuracy"
                      stroke={SERIES}
                      strokeWidth={2}
                      connectNulls
                      dot={{ r: 4, fill: SERIES, stroke: "#fff", strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: SERIES, stroke: "#fff", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </figure>
            <figure>
              <figcaption className="mb-3">
                <h3 className="font-bold text-slate-800">Minutes practised</h3>
                <p className="text-sm text-slate-600">
                  {totalMinutes} minutes over {daysPractised} of {range} days.
                </p>
              </figcaption>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRows} margin={{ top: 8, right: 12, bottom: 0, left: -8 }} barCategoryGap={range === 7 ? "30%" : "20%"}>
                    <CartesianGrid vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => `${v} min`} />
                    <Tooltip
                      cursor={{ fill: "#f1f5f9" }}
                      content={(props) => <ChartTooltip active={props.active} payload={props.payload as never} kind="minutes" />}
                    />
                    <Bar dataKey="minutes" name="Minutes" fill={SERIES} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </figure>
          </div>
        )}
      </div>
    </Card>
  );
}
