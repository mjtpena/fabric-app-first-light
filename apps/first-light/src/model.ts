import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type SegmentKind = 'bridge' | 'hill' | 'shaded-cutting' | 'open-road' | 'tunnel-portal';
export type SegmentExposure = 'exposed' | 'partial' | 'shaded';
export type PrecipType = 'none' | 'rain' | 'snow' | 'freezing-rain' | 'sleet';
export type AdvisoryKind = 'normal' | 'leave-early' | 'leave-late' | 'stay-home';
export type RoadCondition = 'dry' | 'wet' | 'frost' | 'icy' | 'snow-covered';

export const limits = {
  corridorNameMin: 3,
  corridorNameMax: 80,
  regionMax: 40,
  segmentNameMin: 3,
  segmentNameMax: 60,
  reasonMax: 400,
  noteMax: 200,
} as const;

export interface Corridor {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  stationElevM: number;
  usualStart: string;
  commuteMin: number;
  latestArrival: string;
  createdBy: string;
}

export interface Segment {
  id: string;
  corridorId: string;
  seq: number;
  name: string;
  kind: SegmentKind;
  exposure: SegmentExposure;
  elevationM: number;
  createdBy: string;
}

export interface HourForecast {
  id: string;
  corridorId: string;
  hour: string;
  airTempC: number;
  dewPointC: number;
  precipMmHr: number;
  precipType: PrecipType;
  windKmh: number;
  cloudPct: number;
  createdBy: string;
}

export interface Advisory {
  id: string;
  corridorId: string;
  day: string;
  kind: AdvisoryKind;
  windowStart: string | null;
  windowEnd: string | null;
  reason: string;
  modelKind: AdvisoryKind;
  issuedBy: string;
  issuedAt: string;
}

export interface Observation {
  id: string;
  corridorId: string;
  segmentId: string | null;
  at: string;
  condition: RoadCondition;
  note: string | null;
  createdBy: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Corridor: Corridor;
  Segment: Segment;
  HourForecast: HourForecast;
  Advisory: Advisory;
  Observation: Observation;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Corridor: {
    name: 'Corridor',
    fields: {
      id: 'uuid',
      name: 'text',
      region: 'text',
      lat: 'decimal',
      lon: 'decimal',
      stationElevM: 'int',
      usualStart: 'text',
      commuteMin: 'int',
      latestArrival: 'text',
      createdBy: 'text',
    },
  },
  Segment: {
    name: 'Segment',
    fields: {
      id: 'uuid',
      corridorId: 'uuid',
      seq: 'int',
      name: 'text',
      kind: 'text',
      exposure: 'text',
      elevationM: 'int',
      createdBy: 'text',
    },
  },
  HourForecast: {
    name: 'HourForecast',
    fields: {
      id: 'uuid',
      corridorId: 'uuid',
      hour: 'date',
      airTempC: 'decimal',
      dewPointC: 'decimal',
      precipMmHr: 'decimal',
      precipType: 'text',
      windKmh: 'decimal',
      cloudPct: 'int',
      createdBy: 'text',
    },
  },
  Advisory: {
    name: 'Advisory',
    fields: {
      id: 'uuid',
      corridorId: 'uuid',
      day: 'date',
      kind: 'text',
      windowStart: 'date',
      windowEnd: 'date',
      reason: 'text',
      modelKind: 'text',
      issuedBy: 'text',
      issuedAt: 'date',
    },
  },
  Observation: {
    name: 'Observation',
    fields: {
      id: 'uuid',
      corridorId: 'uuid',
      segmentId: 'uuid',
      at: 'date',
      condition: 'text',
      note: 'text',
      createdBy: 'text',
    },
  },
};
