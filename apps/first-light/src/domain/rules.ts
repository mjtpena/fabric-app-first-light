import { RuleError } from '@x10/shared/data';

import type {
  Advisory,
  AdvisoryKind,
  Corridor,
  HourForecast,
  Observation,
  Segment,
} from '../model';
import { CONFIG } from './config';

export type ComputedCondition = 'dry' | 'wet' | 'frost' | 'ice' | 'snow-covered';

export interface SolarTimesResult {
  sunriseUtcMin: number | null; // minutes from 00:00 UTC
  sunsetUtcMin: number | null;
  solarNoonUtcMin: number;
  daylightMinutes: number;
}

export interface SegmentHourEval {
  segmentId: string;
  segmentName: string;
  seq: number;
  hourIso: string;
  hourMs: number;
  hourOfDay: number;
  airTempC: number;
  surfaceTempC: number;
  dewPointC: number;
  condition: ComputedCondition;
  friction: number;
  baseHazard: number;
  hazard: number;
  liftedByObservation: boolean;
  solarElevationDeg: number;
}

export interface CorridorHourEval {
  hourIso: string;
  hourMs: number;
  hourOfDay: number;
  airTempC: number;
  dewPointC: number;
  windKmh: number;
  cloudPct: number;
  precipMmHr: number;
  precipType: HourForecast['precipType'];
  solarElevationDeg: number;
  segments: SegmentHourEval[];
  hazard: number;
  worstCondition: ComputedCondition;
  minSurfaceTempC: number;
}

export interface DepartureCandidate {
  startMin: number;
  startLabel: string;
  arrivalMin: number;
  arrivalLabel: string;
  exposure: number;
  peakHazard: number;
}

export interface DepartureRecommendation {
  candidates: DepartureCandidate[];
  best: DepartureCandidate | null;
  usual: DepartureCandidate | null;
  modelKind: AdvisoryKind;
  exposureReductionPct: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function parseHm(hm: string): number {
  const [hStr, mStr] = hm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function formatHm(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function dayOfYearUtc(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 86_400_000) + 1;
}

/**
 * NOAA General Solar Position & Sunrise Equation.
 * Positive lat = North, positive lon = East (e.g. Reykjavik is lat 64.15, lon -21.94).
 */
export function solarTimes(lat: number, lon: number, dateUtc: Date): SolarTimesResult {
  const doy = dayOfYearUtc(dateUtc);
  const gamma = ((2 * Math.PI) / 365) * (doy - 1);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = lat * DEG2RAD;
  const zenithRad = 90.833 * DEG2RAD;
  const cosHa = Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) - Math.tan(latRad) * Math.tan(decl);

  const solarNoonUtcMin = 720 - 4 * lon - eqTime;

  if (cosHa > 1) {
    return { sunriseUtcMin: null, sunsetUtcMin: null, solarNoonUtcMin, daylightMinutes: 0 };
  }
  if (cosHa < -1) {
    return { sunriseUtcMin: 0, sunsetUtcMin: 1440, solarNoonUtcMin, daylightMinutes: 1440 };
  }

  const haDeg = Math.acos(cosHa) * RAD2DEG;
  const sunriseUtcMin = solarNoonUtcMin - 4 * haDeg;
  const sunsetUtcMin = solarNoonUtcMin + 4 * haDeg;
  return {
    sunriseUtcMin,
    sunsetUtcMin,
    solarNoonUtcMin,
    daylightMinutes: Math.max(0, sunsetUtcMin - sunriseUtcMin),
  };
}

export function solarElevationDeg(lat: number, lon: number, dateUtc: Date): number {
  const doy = dayOfYearUtc(dateUtc);
  const utcHours = dateUtc.getUTCHours() + dateUtc.getUTCMinutes() / 60 + dateUtc.getUTCSeconds() / 3600;
  const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (utcHours - 12) / 24);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const trueSolarTimeMin = ((utcHours * 60 + eqTime + 4 * lon) % 1440 + 1440) % 1440;
  const haDeg = trueSolarTimeMin / 4 - 180;
  const haRad = haDeg * DEG2RAD;
  const latRad = lat * DEG2RAD;

  const sinElev = Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(haRad);
  return Math.asin(clamp(sinElev, -1, 1)) * RAD2DEG;
}

/** Rule 1: Surface temperature T_s = T_air + Δ_sun + Δ_kind + lapse */
export function surfaceTempC(
  forecast: Pick<HourForecast, 'airTempC' | 'cloudPct' | 'windKmh'>,
  segment: Pick<Segment, 'kind' | 'exposure' | 'elevationM'>,
  stationElevM: number,
  solarElevDeg: number,
): number {
  const clearFactor = 1 - clamp(forecast.cloudPct, 0, 100) / 100;
  let deltaSun: number;
  if (solarElevDeg <= 0) {
    const windFactor = clamp(1 - forecast.windKmh / CONFIG.windRefKmh, CONFIG.windClampMin, CONFIG.windClampMax);
    deltaSun = -CONFIG.radMaxC * clearFactor * windFactor;
  } else {
    const expScale = CONFIG.exposureScale[segment.exposure];
    deltaSun = CONFIG.solMaxC * clearFactor * Math.sin(solarElevDeg * DEG2RAD) * expScale;
  }
  const deltaKind = CONFIG.kindDeltaC[segment.kind];
  const lapse = CONFIG.lapseRateCPerM * (segment.elevationM - stationElevM);
  return Number((forecast.airTempC + deltaSun + deltaKind + lapse).toFixed(2));
}

/** Rule 2: Condition per segment-hour and friction μ */
export function classifyCondition(
  tSurface: number,
  forecast: Pick<HourForecast, 'dewPointC' | 'precipMmHr' | 'precipType'>,
): ComputedCondition {
  const hasPrecip = forecast.precipType !== 'none' && forecast.precipMmHr > 0;
  if (!hasPrecip && tSurface <= 0 && tSurface <= forecast.dewPointC) {
    return 'frost';
  }
  if (
    hasPrecip &&
    (forecast.precipType === 'rain' || forecast.precipType === 'freezing-rain' || forecast.precipType === 'sleet') &&
    tSurface <= 0
  ) {
    return 'ice';
  }
  if (
    hasPrecip &&
    forecast.precipType === 'snow' &&
    forecast.precipMmHr >= CONFIG.snowPrecipThresholdMmHr &&
    tSurface <= CONFIG.snowTempThresholdC
  ) {
    return 'snow-covered';
  }
  if (hasPrecip && (forecast.precipType === 'rain' || forecast.precipType === 'sleet') && tSurface > 0) {
    return 'wet';
  }
  return 'dry';
}

export function frictionForCondition(condition: ComputedCondition): number {
  return CONFIG.friction[condition];
}

/** Rule 3: Hazard r = 1 - μ/0.8 */
export function hazardFromFriction(mu: number): number {
  return Number(clamp(1 - mu / 0.8, 0, 1).toFixed(4));
}

const CONDITION_SEVERITY: Record<ComputedCondition, number> = {
  dry: 0,
  wet: 1,
  frost: 2,
  'snow-covered': 3,
  ice: 4,
};

export function evaluateCorridorHours(
  corridor: Corridor,
  segments: Segment[],
  forecasts: HourForecast[],
  observations: Observation[],
  nowMs?: number,
): CorridorHourEval[] {
  const orderedSegments = [...segments].sort((a, b) => a.seq - b.seq);
  const orderedForecasts = [...forecasts].sort((a, b) => Date.parse(a.hour) - Date.parse(b.hour));

  const icyObs = observations.filter((o) => {
    if (o.corridorId !== corridor.id || o.condition !== 'icy') return false;
    if (nowMs === undefined) return true;
    const atMs = Date.parse(o.at);
    return atMs <= nowMs + 60_000 && nowMs - atMs <= CONFIG.icyObservationLookbackHours * 3_600_000;
  });

  return orderedForecasts.map((f) => {
    const dt = new Date(f.hour);
    const hourMs = dt.getTime();
    const elev = solarElevationDeg(corridor.lat, corridor.lon, dt);

    const segEvals: SegmentHourEval[] = orderedSegments.map((seg) => {
      const tSurf = surfaceTempC(f, seg, corridor.stationElevM, elev);
      const condition = classifyCondition(tSurf, f);
      const mu = frictionForCondition(condition);
      const baseHazard = hazardFromFriction(mu);

      const lifted = icyObs.some((obs) => {
        if (obs.segmentId && obs.segmentId !== seg.id) return false;
        const obsMs = Date.parse(obs.at);
        return hourMs >= obsMs && hourMs < obsMs + CONFIG.icyObservationLiftHours * 3_600_000;
      });

      const hazard = lifted ? Math.max(baseHazard, CONFIG.icyObservationMinHazard) : baseHazard;
      return {
        segmentId: seg.id,
        segmentName: seg.name,
        seq: seg.seq,
        hourIso: f.hour,
        hourMs,
        hourOfDay: dt.getUTCHours(),
        airTempC: f.airTempC,
        surfaceTempC: tSurf,
        dewPointC: f.dewPointC,
        condition: lifted && condition !== 'ice' ? 'ice' : condition,
        friction: lifted ? Math.min(mu, CONFIG.friction.ice) : mu,
        baseHazard,
        hazard,
        liftedByObservation: lifted,
        solarElevationDeg: elev,
      };
    });

    const hazards = segEvals.map((s) => s.hazard);
    const maxR = hazards.length ? Math.max(...hazards) : 0;
    const meanR = hazards.length ? hazards.reduce((acc, v) => acc + v, 0) / hazards.length : 0;
    const corridorHazard = Number(
      (CONFIG.corridorHazardMaxWeight * maxR + CONFIG.corridorHazardMeanWeight * meanR).toFixed(4),
    );

    const worstCondition = segEvals.reduce<ComputedCondition>(
      (worst, s) => (CONDITION_SEVERITY[s.condition] > CONDITION_SEVERITY[worst] ? s.condition : worst),
      'dry',
    );
    const minSurfaceTempC = segEvals.length ? Math.min(...segEvals.map((s) => s.surfaceTempC)) : f.airTempC;

    return {
      hourIso: f.hour,
      hourMs,
      hourOfDay: dt.getUTCHours(),
      airTempC: f.airTempC,
      dewPointC: f.dewPointC,
      windKmh: f.windKmh,
      cloudPct: f.cloudPct,
      precipMmHr: f.precipMmHr,
      precipType: f.precipType,
      solarElevationDeg: elev,
      segments: segEvals,
      hazard: corridorHazard,
      worstCondition,
      minSurfaceTempC,
    };
  });
}

function interpolateSegmentHazard(hourEvals: CorridorHourEval[], segmentId: string, targetMs: number): number {
  if (hourEvals.length === 0) return 0;
  if (targetMs <= hourEvals[0].hourMs) {
    return hourEvals[0].segments.find((s) => s.segmentId === segmentId)?.hazard ?? 0;
  }
  const last = hourEvals[hourEvals.length - 1];
  if (targetMs >= last.hourMs) {
    return last.segments.find((s) => s.segmentId === segmentId)?.hazard ?? 0;
  }
  for (let i = 0; i < hourEvals.length - 1; i++) {
    const a = hourEvals[i];
    const b = hourEvals[i + 1];
    if (targetMs >= a.hourMs && targetMs <= b.hourMs) {
      const t = (targetMs - a.hourMs) / Math.max(1, b.hourMs - a.hourMs);
      const ha = a.segments.find((s) => s.segmentId === segmentId)?.hazard ?? 0;
      const hb = b.segments.find((s) => s.segmentId === segmentId)?.hazard ?? 0;
      return ha + t * (hb - ha);
    }
  }
  return 0;
}

/** Rule 4: Best start window and model advice */
export function findBestDeparture(
  corridor: Corridor,
  segments: Segment[],
  hourEvals: CorridorHourEval[],
  dayStartUtcMs: number,
): DepartureRecommendation {
  const orderedSegments = [...segments].sort((a, b) => a.seq - b.seq);
  const n = orderedSegments.length;
  const latestArrivalMin = parseHm(corridor.latestArrival);
  const usualStartMin = parseHm(corridor.usualStart);

  const evaluateStart = (startMin: number): DepartureCandidate => {
    let sum = 0;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      const meetMin = startMin + (corridor.commuteMin * (i + 0.5)) / n;
      const meetMs = dayStartUtcMs + meetMin * 60_000;
      const h = interpolateSegmentHazard(hourEvals, orderedSegments[i].id, meetMs);
      sum += h;
      if (h > peak) peak = h;
    }
    const exposure = n > 0 ? Number((sum / n).toFixed(4)) : 0;
    const arrivalMin = startMin + corridor.commuteMin;
    return {
      startMin,
      startLabel: formatHm(startMin),
      arrivalMin,
      arrivalLabel: formatHm(arrivalMin),
      exposure,
      peakHazard: Number(peak.toFixed(4)),
    };
  };

  const candidates: DepartureCandidate[] = [];
  for (
    let startMin = CONFIG.candidateStartFirstMin;
    startMin <= CONFIG.candidateStartLastMin;
    startMin += CONFIG.candidateStepMin
  ) {
    if (startMin + corridor.commuteMin <= latestArrivalMin) {
      candidates.push(evaluateStart(startMin));
    }
  }

  const usual = evaluateStart(usualStartMin);
  if (candidates.length === 0) {
    return { candidates: [], best: null, usual, modelKind: 'stay-home', exposureReductionPct: 0 };
  }

  let best = candidates[0];
  for (const c of candidates) {
    if (c.exposure < best.exposure - 1e-6) {
      best = c;
    }
  }

  const allHigh = candidates.every((c) => c.exposure > CONFIG.stayHomeHazardThreshold);
  const reduction = usual.exposure > 0 ? (usual.exposure - best.exposure) / usual.exposure : 0;
  const diffMin = best.startMin - usualStartMin;

  let modelKind: AdvisoryKind = 'normal';
  if (allHigh) {
    modelKind = 'stay-home';
  } else if (Math.abs(diffMin) >= CONFIG.shiftMinDiffMinutes && reduction >= CONFIG.shiftMinReductionRatio) {
    modelKind = diffMin < 0 ? 'leave-early' : 'leave-late';
  }

  return {
    candidates,
    best,
    usual,
    modelKind,
    exposureReductionPct: Math.round(reduction * 100),
  };
}

/** Rule 5: Advisory validation and 04:30 lock check */
export function validateAdvisoryDraft(
  draft: { kind: AdvisoryKind; modelKind: AdvisoryKind; reason: string; dayIso: string },
  existingForDay: Advisory[],
  nowMs: number,
): { normalizedReason: string; isRevision: boolean } {
  const trimmed = draft.reason.trim();
  if (draft.kind !== draft.modelKind && trimmed.length < CONFIG.overrideReasonMinChars) {
    throw new RuleError(
      `Overriding the model (${draft.modelKind} → ${draft.kind}) requires a reason of at least ${CONFIG.overrideReasonMinChars} characters.`,
    );
  }
  if (trimmed.length === 0) {
    throw new RuleError('Please enter a short reason for the advisory.');
  }

  const dayDate = new Date(draft.dayIso);
  const lockMs = Date.UTC(
    dayDate.getUTCFullYear(),
    dayDate.getUTCMonth(),
    dayDate.getUTCDate(),
    CONFIG.advisoryLockHour,
    CONFIG.advisoryLockMinute,
  );
  const afterLock = nowMs >= lockMs;
  const isRevision = afterLock && existingForDay.length > 0;
  const normalizedReason =
    isRevision && !trimmed.toLowerCase().includes('revised') ? `Revised after 04:30 lock: ${trimmed}` : trimmed;

  return { normalizedReason, isRevision };
}
