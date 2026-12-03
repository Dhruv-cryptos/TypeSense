import type { ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReduceMotion } from './ui';

// Shared visual language for every chart.
export const C = {
  accent: 'var(--ts-accent)',
  accentSoft: 'var(--ts-accent-soft)',
  success: 'var(--ts-success)',
  error: 'var(--ts-error)',
  warning: 'var(--ts-warning)',
  muted: 'var(--ts-muted)',
  faint: 'var(--ts-faint)',
  grid: 'var(--ts-grid)',
};

const axis = {
  stroke: 'transparent',
  tick: { fill: 'var(--ts-faint)', fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;

interface TooltipRow {
  name?: unknown;
  value?: unknown;
  color?: string;
  stroke?: string;
  fill?: string;
  dataKey?: unknown;
  payload?: unknown;
}

export function ChartTooltip({
  active,
  payload,
  label,
  labelFormat,
  unit = {},
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipRow>;
  label?: unknown;
  labelFormat?: (label: unknown, payload?: unknown) => ReactNode;
  unit?: Record<string, string>;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass min-w-[140px] rounded-xl border border-line-strong px-3 py-2 text-xs shadow-2xl">
      <div className="mb-1.5 text-faint">{labelFormat ? labelFormat(label, payload[0]?.payload) : String(label ?? '')}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-muted">
            <span className="size-2 rounded-full" style={{ background: p.color ?? p.stroke ?? p.fill }} />
            {String(p.name ?? '')}
          </span>
          <span className="tabular font-medium text-fg">
            {String(p.value ?? '')}
            {unit[String(p.dataKey)] ?? ''}
          </span>
        </div>
      ))}
    </div>
  );
}

export interface Series {
  key: string;
  name: string;
  color: string;
  unit?: string;
  /** render as dashed line without fill */
  dashed?: boolean;
}

/** Area/line trend over an ordered x axis. */
export function TrendChart<T extends object>({
  data,
  x,
  series,
  height = 220,
  yDomain,
  xFormat,
  labelFormat,
}: {
  data: T[];
  x: keyof T & string;
  series: Series[];
  height?: number;
  yDomain?: [number | 'auto' | 'dataMin' | 'dataMax', number | 'auto' | 'dataMin' | 'dataMax'];
  xFormat?: (v: unknown) => string;
  labelFormat?: (label: unknown, payload?: unknown) => ReactNode;
}) {
  const reduce = useReduceMotion();
  const units = Object.fromEntries(series.map((s) => [s.key, s.unit ?? '']));
  const gid = series.map((s) => s.key).join('-');
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`g-${gid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey={x as string} {...axis} tickFormatter={xFormat} minTickGap={24} />
          <YAxis {...axis} domain={yDomain ?? [0, 'auto']} width={44} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: 'var(--ts-line-strong)' }}
            content={(p) => <ChartTooltip {...p} unit={units} labelFormat={labelFormat} />}
          />
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? '4 4' : undefined}
              fill={s.dashed ? 'transparent' : `url(#g-${gid}-${s.key})`}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0, fill: s.color }}
              isAnimationActive={!reduce}
              animationDuration={900}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Simple multi-line chart (no fill) — for dense comparisons. */
export function LinesChart<T extends object>({
  data,
  x,
  series,
  height = 220,
  yDomain,
}: {
  data: T[];
  x: keyof T & string;
  series: Series[];
  height?: number;
  yDomain?: [number | 'auto', number | 'auto'];
}) {
  const reduce = useReduceMotion();
  const units = Object.fromEntries(series.map((s) => [s.key, s.unit ?? '']));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey={x as string} {...axis} minTickGap={16} />
          <YAxis {...axis} domain={yDomain ?? [0, 'auto']} width={44} />
          <Tooltip cursor={{ stroke: 'var(--ts-line-strong)' }} content={(p) => <ChartTooltip {...p} unit={units} />} />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? '4 4' : undefined}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
              isAnimationActive={!reduce}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarsChart<T extends object>({
  data,
  x,
  series,
  height = 220,
  layout = 'horizontal',
  colorFor,
  labelFormat,
}: {
  data: T[];
  x: keyof T & string;
  series: Series[];
  height?: number;
  /** 'vertical' renders horizontal bars with categories on the y axis */
  layout?: 'horizontal' | 'vertical';
  colorFor?: (row: T, i: number) => string;
  labelFormat?: (label: unknown, payload?: unknown) => ReactNode;
}) {
  const reduce = useReduceMotion();
  const units = Object.fromEntries(series.map((s) => [s.key, s.unit ?? '']));
  const vertical = layout === 'vertical';
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={vertical ? 'vertical' : 'horizontal'}
          margin={{ top: 8, right: 8, left: vertical ? 0 : -18, bottom: 0 }}
          barCategoryGap={vertical ? 6 : '22%'}
        >
          <CartesianGrid stroke={C.grid} vertical={vertical} horizontal={!vertical} />
          {vertical ? (
            <>
              <XAxis type="number" {...axis} allowDecimals={false} />
              <YAxis type="category" dataKey={x as string} {...axis} width={36} tick={{ fill: 'var(--ts-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }} />
            </>
          ) : (
            <>
              <XAxis dataKey={x as string} {...axis} />
              <YAxis {...axis} width={44} allowDecimals={false} />
            </>
          )}
          <Tooltip
            cursor={{ fill: 'var(--ts-grid)' }}
            content={(p) => <ChartTooltip {...p} unit={units} labelFormat={labelFormat} />}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              fill={s.color}
              radius={vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]}
              maxBarSize={vertical ? 18 : 36}
              isAnimationActive={!reduce}
              animationDuration={800}
            >
              {colorFor && data.map((row, i) => <Cell key={i} fill={colorFor(row, i)} />)}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({
  data,
  height = 200,
  center,
}: {
  data: { name: string; value: number; color: string }[];
  height?: number;
  center?: ReactNode;
}) {
  const reduce = useReduceMotion();
  return (
    <div style={{ height }} className="relative w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="68%"
            outerRadius="92%"
            paddingAngle={data.filter((d) => d.value > 0).length > 1 ? 2 : 0}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            isAnimationActive={!reduce}
            animationDuration={900}
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip content={(p) => <ChartTooltip {...p} label={undefined} labelFormat={() => 'Keystrokes'} />} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div>}
    </div>
  );
}
