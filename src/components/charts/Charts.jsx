import { memo, useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useChartTheme } from './chartTheme';
import { ChartTooltip } from './ChartCard';

const axisProps = (t) => ({
  tick: { fill: t.tick, fontSize: 11 },
  tickLine: false,
});

/**
 * Time-series chart (area or line). One y-axis only; 2px strokes; subtle
 * area wash; crosshair + tooltip on hover.
 */
export const TrendChart = memo(function TrendChart({ data, xKey = 'label', series, type = 'area', height = 240, yFormatter, valueFormatter, yDomain, labelFormatter }) {
  const t = useChartTheme();
  const uid = useId().replace(/:/g, '');
  const Chart = type === 'line' ? LineChart : AreaChart;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Chart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
        {type === 'area' && (
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
        )}
        <CartesianGrid vertical={false} stroke={t.grid} />
        <XAxis dataKey={xKey} {...axisProps(t)} axisLine={{ stroke: t.axis }} minTickGap={28} />
        <YAxis {...axisProps(t)} axisLine={false} width={44} allowDecimals={Boolean(yDomain)} tickFormatter={yFormatter} domain={yDomain} />
        <Tooltip
          content={<ChartTooltip formatter={valueFormatter} labelFormatter={labelFormatter} />}
          cursor={{ stroke: t.axis, strokeDasharray: '3 3' }}
          isAnimationActive={false}
        />
        {series.map((s) =>
          type === 'line' ? (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? '4 4' : undefined}
              dot={false}
              activeDot={{ r: 4, stroke: t.surface, strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
            />
          ) : (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#${uid}-${s.key})`}
              dot={false}
              activeDot={{ r: 4, stroke: t.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ),
        )}
      </Chart>
    </ResponsiveContainer>
  );
});

/** Vertical (stacked) bar chart. Only the top segment gets rounded ends. */
export const StackedBarChart = memo(function StackedBarChart({ data, xKey = 'label', series, height = 240, stacked = true, valueFormatter, yFormatter }) {
  const t = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke={t.grid} />
        <XAxis dataKey={xKey} {...axisProps(t)} axisLine={{ stroke: t.axis }} minTickGap={20} />
        <YAxis {...axisProps(t)} axisLine={false} width={44} allowDecimals={false} tickFormatter={yFormatter} />
        <Tooltip content={<ChartTooltip formatter={valueFormatter} />} cursor={{ fill: t.cursor }} isAnimationActive={false} />
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            stackId={stacked ? 'stack' : undefined}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
            stroke={stacked ? t.surface : undefined}
            strokeWidth={stacked ? 1 : 0}
            maxBarSize={34}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
});

/**
 * Horizontal single-series bars (ranked comparisons). Optional per-row
 * colour via `colorFor`. Values are direct-labelled at the bar end.
 */
export const HBarChart = memo(function HBarChart({ data, labelKey = 'label', valueKey = 'value', color, colorFor, height, valueFormatter = (v) => v, domain, name = 'Value', labelWidth = 128 }) {
  const t = useChartTheme();
  const h = height ?? Math.max(120, data.length * 30 + 20);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid horizontal={false} stroke={t.grid} />
        <XAxis type="number" {...axisProps(t)} axisLine={false} domain={domain ?? [0, 'auto']} tickFormatter={valueFormatter} hide />
        <YAxis type="category" dataKey={labelKey} {...axisProps(t)} axisLine={false} width={labelWidth} tick={{ fill: t.tick, fontSize: 12 }} interval={0} />
        <Tooltip content={<ChartTooltip formatter={(v) => valueFormatter(v)} />} cursor={{ fill: t.cursor }} isAnimationActive={false} />
        <Bar dataKey={valueKey} name={name} fill={color ?? t.series[0]} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}>
          {colorFor && data.map((row) => <Cell key={row[labelKey]} fill={colorFor(row)} />)}
          <LabelList dataKey={valueKey} position="right" formatter={valueFormatter} style={{ fill: t.tick, fontSize: 11 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
});
