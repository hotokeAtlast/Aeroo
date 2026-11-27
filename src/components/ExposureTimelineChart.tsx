import { useState } from 'react';
import {
  formatHourLabel,
  type ActivityExposureResult,
  type PlannedActivity,
} from '../lib/exposureEngine';

interface ExposureTimelineChartProps {
  hourlyPm25: number[];
  hourlyPm10: number[];
  activities: PlannedActivity[];
  breakdown: ActivityExposureResult[];
  cleanWindowStart: number;
  memberName: string;
}

export function ExposureTimelineChart({
  hourlyPm25,
  hourlyPm10,
  activities,
  breakdown,
  cleanWindowStart,
  memberName,
}: ExposureTimelineChartProps) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const width = 680;
  const height = 285;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 24;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const combinedMax = Math.max(...hourlyPm25, ...hourlyPm10, 60);
  const maxVal = Math.max(100, Math.ceil((combinedMax * 1.15) / 50) * 50);

  const xForHour = (h: number) => padLeft + (h / 23) * chartW;
  const yForVal = (val: number) => padTop + chartH - (Math.min(val, maxVal) / maxVal) * chartH;

  const pm25Points = hourlyPm25
    .map((pm, h) => `${xForHour(h).toFixed(1)},${yForVal(pm).toFixed(1)}`)
    .join(' ');
  const pm10Points = hourlyPm10
    .map((pm, h) => `${xForHour(h).toFixed(1)},${yForVal(pm).toFixed(1)}`)
    .join(' ');

  const areaPath = [
    `M ${xForHour(0).toFixed(1)},${(padTop + chartH).toFixed(1)}`,
    ...hourlyPm25.map((pm, h) => `L ${xForHour(h).toFixed(1)},${yForVal(pm).toFixed(1)}`),
    `L ${xForHour(23).toFixed(1)},${(padTop + chartH).toFixed(1)}`,
    'Z',
  ].join(' ');

  const breakdownMap = new Map(breakdown.map((b) => [b.activityId, b]));
  const yTicks = [0, Math.round(maxVal * 0.33), Math.round(maxVal * 0.66), maxVal];
  const xTicks = [0, 4, 8, 12, 16, 20, 23];

  const cleanX1 = xForHour(Math.max(0, cleanWindowStart));
  const cleanX2 = xForHour(Math.min(23, cleanWindowStart + 3));

  const activeHour = hoveredHour ?? 18;
  const activePm25 = hourlyPm25[activeHour] ?? 0;
  const activePm10 = hourlyPm10[activeHour] ?? 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col h-full">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            24-Hour PM2.5 &amp; PM10 Curve
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {memberName}&apos;s planned blocks overlaid on hourly PM2.5 (solid) and PM10 (dashed) in µg/m³
          </p>
        </div>
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          <span>{formatHourLabel(activeHour)}</span>
          <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
          <span className="font-semibold text-slate-900">PM2.5 {Math.round(activePm25)}</span>
          <span aria-hidden="true" className="mx-1.5 text-slate-300">/</span>
          <span className="font-medium text-amber-800">PM10 {Math.round(activePm10)}</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto flex-1 flex items-center">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`24-hour PM2.5 and PM10 curve with ${memberName}'s scheduled activities`}
          className="w-full h-auto min-w-[460px] select-none"
          onMouseLeave={() => setHoveredHour(null)}
        >
          <defs>
            <linearGradient id="pmAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#334155" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Clean window band */}
          <rect
            x={cleanX1}
            y={padTop}
            width={Math.max(12, cleanX2 - cleanX1)}
            height={chartH}
            fill="#0F766E"
            fillOpacity="0.08"
          />
          <text
            x={cleanX1 + Math.max(12, cleanX2 - cleanX1) / 2}
            y={padTop + 13}
            textAnchor="middle"
            className="fill-teal-800 text-[10px] font-medium"
          >
            Clean window
          </text>

          {/* Horizontal gridlines */}
          {yTicks.map((tick) => {
            const y = yForVal(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* PM10 dashed line (coarse dust + smoke) */}
          {hourlyPm10.length > 0 && (
            <polyline
              fill="none"
              stroke="#B45309"
              strokeOpacity="0.7"
              strokeWidth="1.75"
              strokeDasharray="4 3"
              strokeLinejoin="round"
              points={pm10Points}
            />
          )}

          {/* PM2.5 area & solid line */}
          <path d={areaPath} fill="url(#pmAreaGrad)" />
          <polyline
            fill="none"
            stroke="#1E293B"
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={pm25Points}
          />

          {/* Scheduled activity markers along bottom strip of chart */}
          {activities.map((act) => {
            const exp = breakdownMap.get(act.id);
            const pct = exp?.budgetPct ?? 0;
            const x1 = xForHour(Math.min(23, act.startHour));
            const x2 = xForHour(Math.min(23, act.startHour + act.durationHours));
            const barW = Math.max(8, x2 - x1);
            const fill =
              pct >= 35 ? '#B91C1C' : pct >= 20 ? '#B45309' : '#0F766E';
            const midHour = Math.min(23, Math.floor(act.startHour));

            return (
              <g
                key={act.id}
                onMouseEnter={() => setHoveredHour(midHour)}
                className="cursor-pointer"
              >
                <rect
                  x={x1}
                  y={padTop + chartH - 14}
                  width={barW}
                  height={10}
                  rx="2"
                  fill={fill}
                  fillOpacity="0.88"
                />
                <title>
                  {`${act.title} (${formatHourLabel(act.startHour)} · ${act.durationHours}h): ${pct}% of budget`}
                </title>
              </g>
            );
          })}

          {/* Hover vertical cursor */}
          {hoveredHour !== null && (
            <g pointerEvents="none">
              <line
                x1={xForHour(hoveredHour)}
                y1={padTop}
                x2={xForHour(hoveredHour)}
                y2={padTop + chartH}
                stroke="#0F766E"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={xForHour(hoveredHour)}
                cy={yForVal(hourlyPm10[hoveredHour] ?? 0)}
                r="3.5"
                fill="#B45309"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <circle
                cx={xForHour(hoveredHour)}
                cy={yForVal(hourlyPm25[hoveredHour] ?? 0)}
                r="4"
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* Transparent hit targets per hour */}
          {hourlyPm25.map((_pm, h) => {
            const colW = chartW / 23;
            const x = xForHour(h) - colW / 2;
            return (
              <rect
                key={h}
                x={Math.max(padLeft, x)}
                y={padTop}
                width={colW}
                height={chartH}
                fill="transparent"
                onMouseEnter={() => setHoveredHour(h)}
              />
            );
          })}

          {/* X-axis hour labels */}
          {xTicks.map((h) => (
            <text
              key={h}
              x={xForHour(h)}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              {h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`}
            </text>
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-2 border-t border-slate-100 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-slate-800 inline-block" />
            PM2.5
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-amber-700 inline-block" />
            PM10
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-xs bg-teal-700 inline-block" />
            &lt;20%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-xs bg-amber-700 inline-block" />
            20–34%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 rounded-xs bg-red-700 inline-block" />
            35%+
          </span>
        </div>
        <span className="font-mono tabular-nums">
          Dip: {formatHourLabel(cleanWindowStart)}–{formatHourLabel(Math.min(23, cleanWindowStart + 3))}
        </span>
      </div>
    </div>
  );
}
