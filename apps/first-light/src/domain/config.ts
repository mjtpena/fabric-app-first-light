import type { SegmentExposure, SegmentKind } from '../model';

export const CONFIG = {
  radMaxC: 2.5,
  solMaxC: 3.0,
  windRefKmh: 20,
  windClampMin: 0.2,
  windClampMax: 1.0,
  lapseRateCPerM: -0.0065,

  exposureScale: {
    exposed: 1.0,
    partial: 0.6,
    shaded: 0.2,
  } as Record<SegmentExposure, number>,

  kindDeltaC: {
    bridge: -1.5,
    'shaded-cutting': -0.5,
    'tunnel-portal': -0.5,
    hill: 0,
    'open-road': 0,
  } as Record<SegmentKind, number>,

  snowPrecipThresholdMmHr: 0.5,
  snowTempThresholdC: 1.0,

  friction: {
    dry: 0.8,
    wet: 0.5,
    frost: 0.25,
    'snow-covered': 0.25,
    ice: 0.12,
  },

  corridorHazardMaxWeight: 0.75,
  corridorHazardMeanWeight: 0.25,

  icyObservationLookbackHours: 2,
  icyObservationLiftHours: 3,
  icyObservationMinHazard: 0.85,

  candidateStartFirstMin: 5 * 60, // 05:00
  candidateStartLastMin: 10 * 60, // 10:00
  candidateStepMin: 15,

  stayHomeHazardThreshold: 0.45,
  shiftMinDiffMinutes: 45,
  shiftMinReductionRatio: 0.3,

  overrideReasonMinChars: 30,
  advisoryLockHour: 4,
  advisoryLockMinute: 30,
} as const;
