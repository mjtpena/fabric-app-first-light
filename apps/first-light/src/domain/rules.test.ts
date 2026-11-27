import { describe, expect, it } from 'vitest';

import { RuleError } from '@x10/shared/data';

import type { Advisory, Corridor, HourForecast, Observation, Segment } from '../model';
import {
  classifyCondition,
  evaluateCorridorHours,
  findBestDeparture,
  hazardFromFriction,
  solarTimes,
  surfaceTempC,
  validateAdvisoryDraft,
} from './rules';

describe('First Light domain rules', () => {
  it('AC1: at night with air 2.5 °C, dew point -0.5 °C, cloud 10%, wind 3 km/h, bridge is frost and open hill is dry', () => {
    const forecast = {
      airTempC: 2.5,
      dewPointC: -0.5,
      precipMmHr: 0,
      precipType: 'none' as const,
      windKmh: 3,
      cloudPct: 10,
    };
    const bridge: Pick<Segment, 'kind' | 'exposure' | 'elevationM'> = {
      kind: 'bridge',
      exposure: 'exposed',
      elevationM: 50,
    };
    const openHill: Pick<Segment, 'kind' | 'exposure' | 'elevationM'> = {
      kind: 'hill',
      exposure: 'exposed',
      elevationM: 50,
    };

    const tBridge = surfaceTempC(forecast, bridge, 50, -15);
    const tHill = surfaceTempC(forecast, openHill, 50, -15);

    expect(tBridge).toBeLessThanOrEqual(-0.5);
    expect(classifyCondition(tBridge, forecast)).toBe('frost');
    expect(tHill).toBeGreaterThan(0);
    expect(classifyCondition(tHill, forecast)).toBe('dry');
  });

  it('AC2: solarTimes for Reykjavik (64.15 N, 21.94 W) on 21 December is within 10 minutes of 11:22 and 15:30 UTC', () => {
    const res = solarTimes(64.15, -21.94, new Date('2026-12-21T12:00:00Z'));
    expect(res.sunriseUtcMin).not.toBeNull();
    expect(res.sunsetUtcMin).not.toBeNull();
    expect(Math.abs((res.sunriseUtcMin ?? 0) - (11 * 60 + 22))).toBeLessThanOrEqual(10);
    expect(Math.abs((res.sunsetUtcMin ?? 0) - (15 * 60 + 30))).toBeLessThanOrEqual(10);
  });

  it('AC3: on a frost morning that clears by 08:30, best start is after frost clears and model advises leave-late', () => {
    const corridor: Corridor = {
      id: 'c1',
      name: 'North River Bridge',
      region: 'Highland',
      lat: 51.5,
      lon: 0,
      stationElevM: 40,
      usualStart: '06:45',
      commuteMin: 40,
      latestArrival: '09:45',
      createdBy: 'demo-admin',
    };
    const segments: Segment[] = [
      { id: 's1', corridorId: 'c1', seq: 1, name: 'River Bridge', kind: 'bridge', exposure: 'exposed', elevationM: 45, createdBy: 'demo-admin' },
      { id: 's2', corridorId: 'c1', seq: 2, name: 'Shaded Cutting', kind: 'shaded-cutting', exposure: 'shaded', elevationM: 60, createdBy: 'demo-admin' },
      { id: 's3', corridorId: 'c1', seq: 3, name: 'Open Valley', kind: 'open-road', exposure: 'exposed', elevationM: 40, createdBy: 'demo-admin' },
    ];
    const dayStart = Date.UTC(2026, 11, 10, 0, 0, 0);
    const forecasts: HourForecast[] = Array.from({ length: 14 }, (_, h) => ({
      id: `f-${h}`,
      corridorId: 'c1',
      hour: new Date(dayStart + h * 3_600_000).toISOString(),
      airTempC: h < 8 ? 1.5 : 5.5,
      dewPointC: 0.5,
      precipMmHr: 0,
      precipType: 'none',
      windKmh: 4,
      cloudPct: 10,
      createdBy: 'demo-admin',
    }));

    const evals = evaluateCorridorHours(corridor, segments, forecasts, []);
    const rec = findBestDeparture(corridor, segments, evals, dayStart);
    expect(rec.best).not.toBeNull();
    expect(rec.best!.startMin).toBeGreaterThanOrEqual(8 * 60);
    expect(rec.modelKind).toBe('leave-late');
  });

  it('AC4: override without 30-char reason is refused; change after 04:30 marks revision', () => {
    expect(() =>
      validateAdvisoryDraft(
        { kind: 'normal', modelKind: 'leave-late', reason: 'Too short', dayIso: '2026-12-10T00:00:00.000Z' },
        [],
        Date.UTC(2026, 11, 10, 4, 0, 0),
      ),
    ).toThrow(RuleError);

    const existing: Advisory = {
      id: 'a1',
      corridorId: 'c1',
      day: '2026-12-10T00:00:00.000Z',
      kind: 'leave-late',
      windowStart: null,
      windowEnd: null,
      reason: 'Following model recommendation.',
      modelKind: 'leave-late',
      issuedBy: 'demo-admin',
      issuedAt: '2026-12-10T04:10:00.000Z',
    };
    const res = validateAdvisoryDraft(
      {
        kind: 'normal',
        modelKind: 'leave-late',
        reason: 'Salt trucks completed bridge treatment at 04:40 and surface is clear.',
        dayIso: '2026-12-10T00:00:00.000Z',
      },
      [existing],
      Date.UTC(2026, 11, 10, 5, 0, 0),
    );
    expect(res.isRevision).toBe(true);
    expect(res.normalizedReason.toLowerCase()).toContain('revised');
  });

  it('AC5: icy observation lifts that segment hazard to >= 0.85 for 3 hours', () => {
    const corridor: Corridor = {
      id: 'c1',
      name: 'Bridge Way',
      region: 'North',
      lat: 51.5,
      lon: 0,
      stationElevM: 40,
      usualStart: '07:00',
      commuteMin: 30,
      latestArrival: '09:30',
      createdBy: 'demo-admin',
    };
    const segments: Segment[] = [
      { id: 's1', corridorId: 'c1', seq: 1, name: 'Bridge', kind: 'bridge', exposure: 'exposed', elevationM: 40, createdBy: 'demo-admin' },
      { id: 's2', corridorId: 'c1', seq: 2, name: 'Plain', kind: 'open-road', exposure: 'exposed', elevationM: 40, createdBy: 'demo-admin' },
    ];
    const base = Date.UTC(2026, 11, 10, 6, 0, 0);
    const forecasts: HourForecast[] = [0, 1, 2, 3].map((offset) => ({
      id: `f-${offset}`,
      corridorId: 'c1',
      hour: new Date(base + offset * 3_600_000).toISOString(),
      airTempC: 6,
      dewPointC: 1,
      precipMmHr: 0,
      precipType: 'none',
      windKmh: 5,
      cloudPct: 20,
      createdBy: 'demo-admin',
    }));
    const obs: Observation = {
      id: 'o1',
      corridorId: 'c1',
      segmentId: 's1',
      at: new Date(base).toISOString(),
      condition: 'icy',
      note: 'Black ice on deck',
      createdBy: 'demo-coord',
    };

    const evals = evaluateCorridorHours(corridor, segments, forecasts, [obs], base + 30 * 60_000);
    expect(evals[0].segments[0].hazard).toBeGreaterThanOrEqual(0.85);
    expect(evals[1].segments[0].hazard).toBeGreaterThanOrEqual(0.85);
    expect(evals[2].segments[0].hazard).toBeGreaterThanOrEqual(0.85);
    expect(evals[3].segments[0].hazard).toBe(0);
    expect(evals[0].segments[1].hazard).toBe(0);
    expect(hazardFromFriction(0.12)).toBe(0.85);
  });
});
