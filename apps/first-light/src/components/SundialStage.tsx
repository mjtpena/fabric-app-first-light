import { useMemo } from 'react';

import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import type { Corridor, Observation, Segment } from '../model';
import {
  formatHm,
  parseHm,
  solarTimes,
  type ComputedCondition,
  type CorridorHourEval,
  type DepartureRecommendation,
} from '../domain/rules';

export type SundialLens = 'hazard' | 'surface' | 'condition' | 'daylight' | 'observations';

interface SundialStageProps {
  corridor: Corridor;
  segments: Segment[];
  dayHours: CorridorHourEval[];
  recommendation: DepartureRecommendation;
  observations: Observation[];
  lens: SundialLens;
  selectedHour: number;
  focusedSegmentId: string | null;
  onSelectHour: (hour: number) => void;
  onSelectSegment: (segmentId: string | null) => void;
}

const CX = 320;
const CY = 265;
const OUTER_SKY_R = 212;
const INNER_SKY_R = 194;
const RING_OUTER_MAX = 186;
const RING_INNER_MIN = 62;

/** Convert hour (0..24, 0 = midnight at bottom, 6 = left, 12 = top, 18 = right) to SVG angle in radians. */
function hourToRad(hour: number): number {
  const deg = 90 + (hour / 24) * 360;
  return (deg * Math.PI) / 180;
}

function polar(cx: number, cy: number, r: number, rad: number): [number, number] {
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx: number, cy: number, rInner: number, rOuter: number, startHour: number, endHour: number): string {
  const a0 = hourToRad(startHour);
  const a1 = hourToRad(endHour);
  const large = endHour - startHour > 12 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, rOuter, a0);
  const [x1, y1] = polar(cx, cy, rOuter, a1);
  const [x2, y2] = polar(cx, cy, rInner, a1);
  const [x3, y3] = polar(cx, cy, rInner, a0);
  return [
    `M ${x0.toFixed(2)} ${y0.toFixed(2)}`,
    `A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `L ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 ${large} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function strokeArcPath(cx: number, cy: number, r: number, startHour: number, endHour: number): string {
  const a0 = hourToRad(startHour);
  const a1 = hourToRad(endHour);
  const large = endHour - startHour > 12 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function fillForCell(
  lens: SundialLens,
  hazard: number,
  surfaceTempC: number,
  condition: ComputedCondition,
  solarElev: number,
  lifted: boolean,
  isDark: boolean,
): string {
  if (lens === 'observations') {
    if (lifted) return 'url(#ice-crack-pat)';
    return isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(148, 163, 184, 0.22)';
  }
  if (lens === 'daylight') {
    if (solarElev <= 0) return isDark ? '#1e293b' : '#334155';
    if (solarElev < 8) return '#d97706';
    return '#f59e0b';
  }
  if (lens === 'surface') {
    if (surfaceTempC <= -2) return '#bae6fd';
    if (surfaceTempC <= 0) return '#7dd3fc';
    if (surfaceTempC <= 2.5) return isDark ? '#64748b' : '#cbd5e1';
    return '#d99b43';
  }
  if (lens === 'condition') {
    if (condition === 'ice') return 'url(#ice-crack-pat)';
    if (condition === 'snow-covered') return 'url(#snow-stipple-pat)';
    if (condition === 'frost') return '#bae6fd';
    if (condition === 'wet') return '#64748b';
    return isDark ? '#b47b34' : '#d99b43';
  }
  // Default: hazard
  if (condition === 'ice' || hazard >= 0.8) return 'url(#ice-crack-pat)';
  if (condition === 'snow-covered') return 'url(#snow-stipple-pat)';
  if (hazard >= 0.5) return '#bae6fd';
  if (hazard >= 0.25) return isDark ? '#78716c' : '#a8a29e';
  return isDark ? '#b47b34' : '#dfa24a';
}

export function SundialStage({
  corridor,
  segments,
  dayHours,
  recommendation,
  observations,
  lens,
  selectedHour,
  focusedSegmentId,
  onSelectHour,
  onSelectSegment,
}: SundialStageProps) {
  const reducedMotion = useReducedMotion();
  const theme = useThemeColors();
  const isDark = theme.dark;

  const orderedSegments = useMemo(() => [...segments].sort((a, b) => a.seq - b.seq), [segments]);
  const solar = useMemo(() => {
    const refDate = dayHours[0] ? new Date(dayHours[0].hourIso) : new Date();
    return solarTimes(corridor.lat, corridor.lon, refDate);
  }, [corridor.lat, corridor.lon, dayHours]);

  const sunriseHr = (solar.sunriseUtcMin ?? 480) / 60;
  const sunsetHr = (solar.sunsetUtcMin ?? 960) / 60;

  const ringCount = Math.max(1, orderedSegments.length);
  const ringStep = (RING_OUTER_MAX - RING_INNER_MIN) / ringCount;

  const usualHr = parseHm(corridor.usualStart) / 60;
  const bestStartHr = recommendation.best ? recommendation.best.startMin / 60 : usualHr;
  const bestEndHr = recommendation.best ? recommendation.best.arrivalMin / 60 : usualHr + corridor.commuteMin / 60;

  const selectedEval = dayHours.find((h) => h.hourOfDay === selectedHour) ?? dayHours[0];
  const shadowAngle = hourToRad(selectedHour + 0.5);
  const [sx, sy] = polar(CX, CY, RING_OUTER_MAX - 8, shadowAngle);

  const [nxOuter, nyOuter] = polar(CX, CY, OUTER_SKY_R + 14, hourToRad(usualHr));
  const [nxInner, nyInner] = polar(CX, CY, OUTER_SKY_R + 2, hourToRad(usualHr));

  const icyObsCount = observations.filter((o) => o.corridorId === corridor.id && o.condition === 'icy').length;

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden select-none">
      <svg
        viewBox="0 0 640 540"
        className="h-full max-h-[540px] w-full max-w-[640px]"
        role="img"
        aria-label={`First Light bronze sundial for ${corridor.name}`}
      >
        <defs>
          <radialGradient id="plinth-snow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={isDark ? '#1e293b' : '#f8fafc'} />
            <stop offset="100%" stopColor={isDark ? '#0f172a' : '#e2e8f0'} />
          </radialGradient>
          <radialGradient id="bronze-rim" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#e6b873" />
            <stop offset="55%" stopColor="#9a6830" />
            <stop offset="100%" stopColor="#4f3214" />
          </radialGradient>
          <linearGradient id="gnomon-metal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f3cf94" />
            <stop offset="100%" stopColor="#6b441b" />
          </linearGradient>
          <pattern id="ice-crack-pat" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#e0f2fe" />
            <path d="M0 3 L4 5 L8 2 L10 6 M3 10 L5 5 L9 9" stroke="#38bdf8" strokeWidth="0.9" fill="none" />
          </pattern>
          <pattern id="snow-stipple-pat" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="#cbd5e1" />
            <circle cx="2" cy="2" r="1.1" fill="#ffffff" />
            <circle cx="6" cy="5.5" r="1.2" fill="#f8fafc" />
            <circle cx="4" cy="7.5" r="0.8" fill="#e2e8f0" />
          </pattern>
        </defs>

        {/* Snowy stone plinth */}
        <ellipse cx={CX} cy={CY + 218} rx="210" ry="28" fill={isDark ? '#020617' : '#cbd5e1'} opacity="0.45" />
        <path
          d={`M ${CX - 185} ${CY + 208} Q ${CX} ${CY + 236} ${CX + 185} ${CY + 208} L ${CX + 150} ${CY + 165} L ${CX - 150} ${CY + 165} Z`}
          fill="url(#plinth-snow)"
          stroke={isDark ? '#334155' : '#cbd5e1'}
          strokeWidth="1.5"
        />

        {/* Bronze dial outer bezel */}
        <circle cx={CX} cy={CY} r={OUTER_SKY_R + 8} fill="url(#bronze-rim)" />
        <circle cx={CX} cy={CY} r={OUTER_SKY_R} fill={isDark ? '#0f172a' : '#1e293b'} />

        {/* Sky band: night (full ring) + daylight arc from sunrise to sunset */}
        <path
          d={arcPath(CX, CY, INNER_SKY_R, OUTER_SKY_R, sunriseHr, sunsetHr)}
          fill={isDark ? '#c2410c' : '#ea580c'}
          opacity={isDark ? 0.72 : 0.85}
        />

        {/* Recommended departure window arc outside the dial */}
        {recommendation.best && (
          <path
            d={strokeArcPath(CX, CY, OUTER_SKY_R + 13, bestStartHr, Math.max(bestEndHr, bestStartHr + 0.75))}
            fill="none"
            stroke="#f97316"
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}

        {/* Usual start notch */}
        <line
          x1={nxInner}
          y1={nyInner}
          x2={nxOuter}
          y2={nyOuter}
          stroke={isDark ? '#fed7aa' : '#7c2d12'}
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Concentric segment rings (outermost = seq 1) */}
        {orderedSegments.map((seg, idx) => {
          const rOuter = RING_OUTER_MAX - idx * ringStep - 2;
          const rInner = RING_OUTER_MAX - (idx + 1) * ringStep + 1;
          const isFocused = focusedSegmentId === seg.id;

          return (
            <g key={seg.id} opacity={focusedSegmentId && !isFocused ? 0.45 : 1}>
              {dayHours.map((hEval) => {
                const segEval = hEval.segments.find((s) => s.segmentId === seg.id);
                if (!segEval) return null;
                const fill = fillForCell(
                  lens,
                  segEval.hazard,
                  segEval.surfaceTempC,
                  segEval.condition,
                  segEval.solarElevationDeg,
                  segEval.liftedByObservation,
                  isDark,
                );
                const isSelected = hEval.hourOfDay === selectedHour;
                return (
                  <path
                    key={`${seg.id}-${hEval.hourOfDay}`}
                    d={arcPath(CX, CY, rInner, rOuter, hEval.hourOfDay, hEval.hourOfDay + 1)}
                    fill={fill}
                    stroke={isSelected ? '#f97316' : isDark ? '#0f172a' : '#f8fafc'}
                    strokeWidth={isSelected ? 1.8 : 0.75}
                    className="cursor-pointer transition-opacity"
                    onClick={() => {
                      onSelectHour(hEval.hourOfDay);
                      onSelectSegment(seg.id);
                    }}
                  >
                    <title>
                      {`${seg.name} · ${String(hEval.hourOfDay).padStart(2, '0')}:00 · ${segEval.condition} · Ts ${segEval.surfaceTempC.toFixed(1)} °C · hazard ${Math.round(segEval.hazard * 100)}%`}
                    </title>
                  </path>
                );
              })}
            </g>
          );
        })}

        {/* Hour numerals around the bronze bezel */}
        {[0, 3, 6, 9, 12, 15, 18, 21].map((hr) => {
          const [tx, ty] = polar(CX, CY, OUTER_SKY_R + 24, hourToRad(hr));
          return (
            <text
              key={hr}
              x={tx}
              y={ty}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-current font-mono text-[11px] font-semibold"
              fill={isDark ? '#cbd5e1' : '#334155'}
            >
              {String(hr).padStart(2, '0')}
            </text>
          );
        })}

        {/* Gnomon shadow pointing at the selected hour */}
        <line
          x1={CX}
          y1={CY}
          x2={sx}
          y2={sy}
          stroke={isDark ? '#020617' : '#1c1917'}
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.55"
          style={reducedMotion ? undefined : { transition: 'all 220ms ease-out' }}
        />

        {/* Central bronze gnomon boss */}
        <circle cx={CX} cy={CY} r={RING_INNER_MIN - 6} fill={isDark ? '#1e293b' : '#fafaf9'} stroke="#9a6830" strokeWidth="3" />
        <polygon points={`${CX},${CY - 22} ${CX + 10},${CY + 14} ${CX - 10},${CY + 14}`} fill="url(#gnomon-metal)" />
        <circle cx={CX} cy={CY + 4} r="5" fill="#4f3214" />

        {/* Center readout */}
        <text
          x={CX}
          y={CY + 34}
          textAnchor="middle"
          className="font-mono text-[12px] font-semibold"
          fill={isDark ? '#f8fafc' : '#0f172a'}
        >
          {`${String(selectedHour).padStart(2, '0')}:00`}
        </text>
      </svg>

      {/* Subtle readout positioned clear of Legend and LensBar */}
      {selectedEval && (
        <div
          data-testid="sundial-readout"
          className="pointer-events-none absolute top-2 left-2 rounded-lg border border-border bg-surface/90 px-3 py-2 text-xs backdrop-blur md:top-auto md:left-auto md:right-4 md:bottom-16"
        >
          <div className="font-medium text-fg">
            {corridor.name} · {String(selectedHour).padStart(2, '0')}:00
          </div>
          <div className="mt-0.5 font-mono text-muted">
            Air {selectedEval.airTempC.toFixed(1)} °C · Min T_s {selectedEval.minSurfaceTempC.toFixed(1)} °C · Hazard{' '}
            {Math.round(selectedEval.hazard * 100)}%
            {icyObsCount > 0 ? ` · ${icyObsCount} icy report` : ''}
          </div>
          <div className="mt-0.5 text-muted">
            Sunrise {formatHm(solar.sunriseUtcMin ?? 480)} · Best start{' '}
            <span className="font-mono font-semibold text-accent-11">
              {recommendation.best?.startLabel ?? 'Stay home'}
            </span>{' '}
            (usual {corridor.usualStart})
          </div>
        </div>
      )}
    </div>
  );
}
