import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type {
  Advisory,
  AdvisoryKind,
  Corridor,
  HourForecast,
  Observation,
  PrecipType,
  RoadCondition,
  Schema,
  Segment,
} from '../model';
import { validateAdvisoryDraft } from './rules';

export interface FirstLightData {
  corridors: Corridor[];
  segments: Segment[];
  forecasts: HourForecast[];
  advisories: Advisory[];
  observations: Observation[];
}

export async function loadFirstLightData(store: DataStore<Schema>): Promise<FirstLightData> {
  const [corridors, segments, forecasts, advisories, observations] = await Promise.all([
    store.repo('Corridor').list(),
    store.repo('Segment').list(),
    store.repo('HourForecast').list(),
    store.repo('Advisory').list(),
    store.repo('Observation').list(),
  ]);
  return { corridors, segments, forecasts, advisories, observations };
}

export async function upsertForecast(
  store: DataStore<Schema>,
  me: Person,
  input: Omit<HourForecast, 'id' | 'createdBy'>,
): Promise<HourForecast> {
  const repo = store.repo('HourForecast');
  const all = await repo.list();
  const existing = all.find(
    (f) => f.corridorId === input.corridorId && Date.parse(f.hour) === Date.parse(input.hour),
  );
  if (existing) {
    if (existing.createdBy !== me.sub && !me.isAdmin) {
      throw new PermissionError('Only the forecast author or duty manager can update this hour.');
    }
    return repo.update(existing.id, {
      airTempC: input.airTempC,
      dewPointC: input.dewPointC,
      precipMmHr: input.precipMmHr,
      precipType: input.precipType,
      windKmh: input.windKmh,
      cloudPct: input.cloudPct,
    });
  }
  return repo.create({
    ...input,
    createdBy: me.sub,
  });
}

export async function importForecastsCsv(
  store: DataStore<Schema>,
  me: Person,
  corridorId: string,
  csvText: string,
): Promise<{ imported: number }> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new RuleError('CSV must include a header row and at least one hourly row.');
  }
  const validPrecip = new Set<PrecipType>(['none', 'rain', 'snow', 'freezing-rain', 'sleet']);
  let imported = 0;
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < 7) {
      throw new RuleError(`Row ${i + 1}: expected 7 columns (hour,airTempC,dewPointC,precipMmHr,precipType,windKmh,cloudPct).`);
    }
    const [hour, airStr, dewStr, precipStr, pType, windStr, cloudStr] = cols;
    const hourMs = Date.parse(hour);
    if (!Number.isFinite(hourMs)) throw new RuleError(`Row ${i + 1}: invalid ISO hour "${hour}".`);
    const precipType = (validPrecip.has(pType as PrecipType) ? pType : 'none') as PrecipType;
    await upsertForecast(store, me, {
      corridorId,
      hour: new Date(hourMs).toISOString(),
      airTempC: Number(airStr),
      dewPointC: Number(dewStr),
      precipMmHr: Number(precipStr),
      precipType,
      windKmh: Number(windStr),
      cloudPct: Math.round(Number(cloudStr)),
    });
    imported++;
  }
  return { imported };
}

export async function recordObservation(
  store: DataStore<Schema>,
  me: Person,
  input: {
    corridorId: string;
    segmentId: string | null;
    condition: RoadCondition;
    note: string;
    atIso?: string;
  },
): Promise<Observation> {
  const note = input.note.trim();
  if (note.length > 200) {
    throw new RuleError('Observation note must be 200 characters or fewer.');
  }
  return store.repo('Observation').create({
    corridorId: input.corridorId,
    segmentId: input.segmentId,
    at: input.atIso ?? new Date().toISOString(),
    condition: input.condition,
    note: note || null,
    createdBy: me.sub,
  });
}

export async function issueAdvisory(
  store: DataStore<Schema>,
  me: Person,
  input: {
    corridorId: string;
    dayIso: string;
    kind: AdvisoryKind;
    modelKind: AdvisoryKind;
    windowStart: string | null;
    windowEnd: string | null;
    reason: string;
    nowMs?: number;
  },
): Promise<Advisory> {
  if (!me.isAdmin) {
    throw new PermissionError('Only a duty manager can issue commute advisories.');
  }
  const repo = store.repo('Advisory');
  const all = await repo.list();
  const dayKey = input.dayIso.slice(0, 10);
  const existingForDay = all.filter(
    (a) => a.corridorId === input.corridorId && a.day.slice(0, 10) === dayKey,
  );
  const nowMs = input.nowMs ?? Date.now();
  const { normalizedReason } = validateAdvisoryDraft(
    { kind: input.kind, modelKind: input.modelKind, reason: input.reason, dayIso: input.dayIso },
    existingForDay,
    nowMs,
  );
  return repo.create({
    corridorId: input.corridorId,
    day: input.dayIso,
    kind: input.kind,
    windowStart: input.windowStart,
    windowEnd: input.windowEnd,
    reason: normalizedReason,
    modelKind: input.modelKind,
    issuedBy: me.sub,
    issuedAt: new Date(nowMs).toISOString(),
  });
}
