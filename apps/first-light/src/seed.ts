import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import type { Corridor, HourForecast, PrecipType, Schema, Segment } from './model';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const [adminPerson, coordPerson] = ctx.people;
  const admin = adminPerson.sub;
  const coord = coordPerson?.sub ?? admin;
  const rand = mulberry32(10102026);

  const day0Utc = Date.UTC(
    ctx.now.getUTCFullYear(),
    ctx.now.getUTCMonth(),
    ctx.now.getUTCDate(),
    0,
    0,
    0,
  );

  const corridors: Corridor[] = [
    {
      id: 'corridor-1',
      name: 'Alderford Bridge Corridor',
      region: 'North Valley',
      lat: 53.4,
      lon: -1.5,
      stationElevM: 65,
      usualStart: '06:45',
      commuteMin: 40,
      latestArrival: '09:45',
      createdBy: admin,
    },
    {
      id: 'corridor-2',
      name: 'Kestrel Ridge Pass',
      region: 'Uplands',
      lat: 54.1,
      lon: -2.1,
      stationElevM: 120,
      usualStart: '06:30',
      commuteMin: 45,
      latestArrival: '09:30',
      createdBy: coord,
    },
    {
      id: 'corridor-3',
      name: 'Millbrook Cutting Route',
      region: 'East Basin',
      lat: 52.9,
      lon: -0.9,
      stationElevM: 40,
      usualStart: '07:00',
      commuteMin: 35,
      latestArrival: '09:45',
      createdBy: coord,
    },
    {
      id: 'corridor-4',
      name: 'Harbour Causeway',
      region: 'Coast',
      lat: 53.2,
      lon: -3.0,
      stationElevM: 15,
      usualStart: '06:45',
      commuteMin: 30,
      latestArrival: '09:30',
      createdBy: admin,
    },
  ];

  const segments: Segment[] = [
    { id: 'segment-101', corridorId: corridors[0].id, seq: 1, name: 'Alderford Viaduct', kind: 'bridge', exposure: 'exposed', elevationM: 70, createdBy: admin },
    { id: 'segment-102', corridorId: corridors[0].id, seq: 2, name: 'Bramble Cutting', kind: 'shaded-cutting', exposure: 'shaded', elevationM: 88, createdBy: admin },
    { id: 'segment-103', corridorId: corridors[0].id, seq: 3, name: 'Beacon Hill', kind: 'hill', exposure: 'exposed', elevationM: 185, createdBy: admin },
    { id: 'segment-104', corridorId: corridors[0].id, seq: 4, name: 'South Portal', kind: 'tunnel-portal', exposure: 'partial', elevationM: 110, createdBy: admin },
    { id: 'segment-105', corridorId: corridors[0].id, seq: 5, name: 'Station Approach', kind: 'open-road', exposure: 'exposed', elevationM: 65, createdBy: admin },
    { id: 'segment-201', corridorId: corridors[1].id, seq: 1, name: 'Stone Arch Bridge', kind: 'bridge', exposure: 'exposed', elevationM: 125, createdBy: coord },
    { id: 'segment-202', corridorId: corridors[1].id, seq: 2, name: 'Kestrel Climb', kind: 'hill', exposure: 'exposed', elevationM: 290, createdBy: coord },
    { id: 'segment-203', corridorId: corridors[1].id, seq: 3, name: 'Pine Gorge Cutting', kind: 'shaded-cutting', exposure: 'shaded', elevationM: 260, createdBy: coord },
    { id: 'segment-204', corridorId: corridors[1].id, seq: 4, name: 'Ridgeway Flat', kind: 'open-road', exposure: 'exposed', elevationM: 240, createdBy: coord },
    { id: 'segment-205', corridorId: corridors[1].id, seq: 5, name: 'Quarry Portal', kind: 'tunnel-portal', exposure: 'partial', elevationM: 195, createdBy: coord },
    { id: 'segment-206', corridorId: corridors[1].id, seq: 6, name: 'Depot Spur', kind: 'open-road', exposure: 'partial', elevationM: 130, createdBy: coord },
    { id: 'segment-301', corridorId: corridors[2].id, seq: 1, name: 'Millbrook Footbridge', kind: 'bridge', exposure: 'partial', elevationM: 45, createdBy: coord },
    { id: 'segment-302', corridorId: corridors[2].id, seq: 2, name: 'Chalk Cutting', kind: 'shaded-cutting', exposure: 'shaded', elevationM: 75, createdBy: coord },
    { id: 'segment-303', corridorId: corridors[2].id, seq: 3, name: 'Meadow Rise', kind: 'hill', exposure: 'exposed', elevationM: 115, createdBy: coord },
    { id: 'segment-304', corridorId: corridors[2].id, seq: 4, name: 'Canal Straight', kind: 'open-road', exposure: 'exposed', elevationM: 42, createdBy: coord },
    { id: 'segment-305', corridorId: corridors[2].id, seq: 5, name: 'Plant Gate', kind: 'open-road', exposure: 'partial', elevationM: 40, createdBy: coord },
    { id: 'segment-401', corridorId: corridors[3].id, seq: 1, name: 'Tidal Causeway', kind: 'bridge', exposure: 'exposed', elevationM: 18, createdBy: admin },
    { id: 'segment-402', corridorId: corridors[3].id, seq: 2, name: 'Saltmarsh Road', kind: 'open-road', exposure: 'exposed', elevationM: 16, createdBy: admin },
    { id: 'segment-403', corridorId: corridors[3].id, seq: 3, name: 'Headland Bluff', kind: 'hill', exposure: 'exposed', elevationM: 72, createdBy: admin },
    { id: 'segment-404', corridorId: corridors[3].id, seq: 4, name: 'Cliff Underpass', kind: 'tunnel-portal', exposure: 'shaded', elevationM: 35, createdBy: admin },
    { id: 'segment-405', corridorId: corridors[3].id, seq: 5, name: 'Dockyard Entry', kind: 'open-road', exposure: 'partial', elevationM: 15, createdBy: admin },
  ];

  const corridorRepo = store.repo('Corridor');
  const segmentRepo = store.repo('Segment');
  const forecastRepo = store.repo('HourForecast');
  const obsRepo = store.repo('Observation');
  const advRepo = store.repo('Advisory');

  for (const c of corridors) await corridorRepo.create(c);
  for (const s of segments) await segmentRepo.create(s);

  const tempOffsets = [0, -1.2, 0.4, 1.1];
  for (let ci = 0; ci < corridors.length; ci++) {
    const c = corridors[ci];
    const offset = tempOffsets[ci];
    for (let h = 0; h < 48; h++) {
      const hourMs = day0Utc + h * 3_600_000;
      const hod = h % 24;
      const isDay2 = h >= 24;
      const jitter = (rand() - 0.5) * 0.3;

      let airTempC: number;
      let dewPointC: number;
      let precipMmHr = 0;
      let precipType: PrecipType = 'none';
      let windKmh = 4 + Math.round(rand() * 3);
      let cloudPct = 10;

      if (!isDay2) {
        if (hod <= 7) {
          airTempC = 2.0 - 0.25 * Math.sin((hod / 7) * Math.PI) + offset + jitter;
          dewPointC = 0.2 + offset * 0.5;
          cloudPct = 8;
          windKmh = 3;
        } else if (hod === 8) {
          airTempC = 3.2 + offset + jitter;
          dewPointC = 0.4 + offset * 0.5;
          cloudPct = 15;
          windKmh = 5;
        } else if (hod <= 15) {
          airTempC = 5.5 + Math.sin(((hod - 8) / 7) * Math.PI) * 2.5 + offset + jitter;
          dewPointC = 0.8 + offset * 0.4;
          cloudPct = 20;
          windKmh = 8;
        } else {
          airTempC = 3.5 - (hod - 15) * 0.3 + offset + jitter;
          dewPointC = 0.2 + offset * 0.4;
          cloudPct = 35;
          windKmh = 7;
        }
      } else {
        if (hod >= 6 && hod <= 11) {
          airTempC = 0.2 + offset * 0.4 + jitter;
          dewPointC = -0.4 + offset * 0.3;
          precipMmHr = Number((1.4 + rand() * 0.9).toFixed(1));
          precipType = 'snow';
          cloudPct = 92;
          windKmh = 16;
        } else {
          airTempC = 1.6 + offset * 0.5 + jitter;
          dewPointC = -0.8 + offset * 0.4;
          cloudPct = 70;
          windKmh = 11;
        }
      }

      const forecast: HourForecast = {
        id: `forecast-${ci + 1}-${h}`,
        corridorId: c.id,
        hour: new Date(hourMs).toISOString(),
        airTempC: Number(airTempC.toFixed(1)),
        dewPointC: Number(dewPointC.toFixed(1)),
        precipMmHr,
        precipType,
        windKmh: Number(windKmh.toFixed(1)),
        cloudPct,
        createdBy: c.createdBy,
      };
      await forecastRepo.create(forecast);
    }
  }

  await obsRepo.create({
    id: 'obs-01',
    corridorId: corridors[1].id,
    segmentId: 'segment-201',
    at: new Date(day0Utc + 6 * 3_600_000).toISOString(),
    condition: 'icy',
    note: 'Black ice patch on north approach expansion joint; gritter requested.',
    createdBy: coord,
  });

  await advRepo.create({
    id: 'adv-01',
    corridorId: corridors[3].id,
    day: new Date(day0Utc).toISOString(),
    kind: 'leave-late',
    windowStart: new Date(day0Utc + 8 * 3_600_000 + 30 * 60_000).toISOString(),
    windowEnd: new Date(day0Utc + 9 * 3_600_000).toISOString(),
    reason: 'Sea spray froze on the causeway parapet overnight; holding shift until sun clears the headland.',
    modelKind: 'normal',
    issuedBy: admin,
    issuedAt: new Date(day0Utc + 4 * 3_600_000 + 10 * 60_000).toISOString(),
  });
}
