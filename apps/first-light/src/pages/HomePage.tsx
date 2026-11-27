import { useCallback, useMemo, useState } from 'react';

import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  type LensOption,
  type TodayItem,
} from '@x10/shared/ui';

import { SundialStage, type SundialLens } from '../components/SundialStage';
import { evaluateCorridorHours, findBestDeparture, formatHm, solarTimes } from '../domain/rules';
import { loadFirstLightData } from '../domain/store';
import type { Schema } from '../model';

const LENSES: LensOption<SundialLens>[] = [
  { value: 'hazard', label: 'Hazard', swatch: '#f97316' },
  { value: 'surface', label: 'Surface temp', swatch: '#7dd3fc' },
  { value: 'condition', label: 'Condition', swatch: '#bae6fd' },
  { value: 'daylight', label: 'Daylight', swatch: '#f59e0b' },
  { value: 'observations', label: 'Field reports', swatch: '#38bdf8' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<SundialLens>('hazard');
  const [roleView, setRoleView] = useState<'manager' | 'coordinator'>(me.isAdmin ? 'manager' : 'coordinator');
  const [selectedCorridorId, setSelectedCorridorId] = useState<string>('');
  const [selectedHour, setSelectedHour] = useState<number>(7);
  const [focusedSegmentId, setFocusedSegmentId] = useState<string | null>(null);
  const [activeTodayId, setActiveTodayId] = useState<string | null>(null);

  const load = useCallback(() => loadFirstLightData(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const data = state.data;
  const corridors = data?.corridors ?? [];
  const activeCorridor = useMemo(
    () => corridors.find((c) => c.id === selectedCorridorId) ?? corridors[0] ?? null,
    [corridors, selectedCorridorId],
  );

  const evaluations = useMemo(() => {
    const map = new Map<
      string,
      { dayHours: ReturnType<typeof evaluateCorridorHours>; rec: ReturnType<typeof findBestDeparture> }
    >();
    if (!data) return map;
    for (const c of data.corridors) {
      const segs = data.segments.filter((s) => s.corridorId === c.id);
      const fcs = data.forecasts.filter((f) => f.corridorId === c.id);
      const obs = data.observations.filter((o) => o.corridorId === c.id);
      const allEvals = evaluateCorridorHours(c, segs, fcs, obs);
      const dayHours = allEvals.slice(0, 24);
      const dayStartMs = dayHours[0]?.hourMs ?? Date.now();
      const rec = findBestDeparture(c, segs, allEvals, dayStartMs);
      map.set(c.id, { dayHours, rec });
    }
    return map;
  }, [data]);

  const activeEval = activeCorridor ? evaluations.get(activeCorridor.id) : undefined;
  const activeSegments = useMemo(
    () =>
      data && activeCorridor
        ? data.segments.filter((s) => s.corridorId === activeCorridor.id).sort((a, b) => a.seq - b.seq)
        : [],
    [data, activeCorridor],
  );

  const todayItems: TodayItem[] = useMemo(() => {
    if (!data) return [];
    const items: TodayItem[] = [];
    for (const c of data.corridors) {
      const ev = evaluations.get(c.id);
      if (!ev) continue;
      const morningHazard = ev.dayHours.filter(
        (h) => h.hourOfDay >= 6 && h.hourOfDay <= 9 && (h.worstCondition === 'frost' || h.worstCondition === 'ice'),
      );
      if (morningHazard.length > 0 && items.length < 2) {
        items.push({
          id: `frost-${c.id}`,
          title: `${c.name}: ${morningHazard[0].worstCondition} 06:00–09:00`,
          meta: `Model advises ${ev.rec.modelKind}${ev.rec.best ? ` (${ev.rec.best.startLabel})` : ''}`,
          severity: morningHazard.some((h) => h.worstCondition === 'ice') ? 'bad' : 'warn',
        });
      }
    }
    const dayKey = activeEval?.dayHours[0]?.hourIso.slice(0, 10) ?? '';
    const unissued = data.corridors.filter(
      (c) => !data.advisories.some((a) => a.corridorId === c.id && a.day.slice(0, 10) === dayKey),
    );
    if (unissued.length > 0) {
      items.push({
        id: `unissued-${unissued[0].id}`,
        title: `${unissued.length} corridors awaiting advisory`,
        meta: `Next: ${unissued[0].name} (04:30 lock)`,
        severity: 'warn',
      });
    }
    const icyObs = data.observations.filter((o) => o.condition === 'icy');
    if (icyObs.length > 0) {
      const c = data.corridors.find((x) => x.id === icyObs[0].corridorId);
      items.push({
        id: `obs-${icyObs[0].corridorId}`,
        title: `Field ice report on ${c?.name ?? 'corridor'}`,
        meta: icyObs[0].note ?? 'Hazard lifted to >= 85% for 3 hours',
        severity: 'bad',
      });
    }
    if (activeCorridor && activeEval?.dayHours[0]) {
      const solar = solarTimes(activeCorridor.lat, activeCorridor.lon, new Date(activeEval.dayHours[0].hourIso));
      items.push({
        id: `sunrise-${activeCorridor.id}`,
        title: `First light ${formatHm(solar.sunriseUtcMin ?? 480)} vs safe start ${activeEval.rec.best?.startLabel ?? '—'}`,
        meta: `${activeCorridor.name} · usual ${activeCorridor.usualStart}`,
        severity: 'ok',
      });
    }
    return items.slice(0, 5);
  }, [data, evaluations, activeCorridor, activeEval]);

  const handleTodaySelect = useCallback((item: TodayItem) => {
    setActiveTodayId(item.id);
    if (item.id.startsWith('frost-') || item.id.startsWith('unissued-') || item.id.startsWith('sunrise-')) {
      const cid = item.id.replace(/^(frost|unissued|sunrise)-/, '');
      setSelectedCorridorId(cid);
      setSelectedHour(7);
      setFocusedSegmentId(null);
    } else if (item.id.startsWith('obs-')) {
      const cid = item.id.slice(4);
      setSelectedCorridorId(cid);
      setLens('observations');
      setSelectedHour(6);
    }
  }, []);

  const legendItems = [
    { label: 'Dry / safe', color: '#dfa24a' },
    { label: 'Wet', color: '#64748b' },
    { label: 'Frost (T_s <= 0)', color: '#bae6fd' },
    { label: 'Ice (>= 85% hazard)', color: '#38bdf8' },
    { label: 'Recommended window', color: '#f97316' },
  ];

  return (
    <DataState state={state} isEmpty={(d) => d.corridors.length === 0}>
      {() =>
        activeCorridor && activeEval ? (
          <StagePage
            label="First Light Sundial"
            view={view}
            title={activeCorridor.name}
            meta={`${activeCorridor.region} · Model: ${activeEval.rec.modelKind} · Best start ${activeEval.rec.best?.startLabel ?? 'Stay home'}`}
            breadcrumb={[
              { label: 'Corridors', onClick: () => setFocusedSegmentId(null) },
              { label: activeCorridor.name },
            ]}
            topRight={
              <div className="flex items-center gap-2">
                <select
                  aria-label="Corridor"
                  value={activeCorridor.id}
                  onChange={(e) => {
                    setSelectedCorridorId(e.target.value);
                    setFocusedSegmentId(null);
                  }}
                  className="rounded-md border border-border bg-surface/90 px-2.5 py-1.5 text-xs text-fg backdrop-blur"
                >
                  {corridors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ViewToggle value={view} onChange={setView} stageLabel="Sundial" glass={view === 'stage'} />
              </div>
            }
            lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
            legend={<Legend title="Surface key" items={legendItems} collapsible />}
            bottomRight={
              <ViewAsSwitch
                options={[
                  { value: 'manager', label: 'Duty manager' },
                  { value: 'coordinator', label: 'Site coordinator' },
                ]}
                value={roleView}
                onChange={setRoleView}
              />
            }
            side={
              <TodayPanel
                bare
                items={todayItems}
                activeId={activeTodayId}
                onSelect={handleTodaySelect}
              />
            }
            sideCount={todayItems.length}
            stage={
              <div className="h-full w-full md:w-[calc(100%-var(--side-w,0px))]">
                <SundialStage
                  corridor={activeCorridor}
                  segments={activeSegments}
                  dayHours={activeEval.dayHours}
                  recommendation={activeEval.rec}
                  observations={data?.observations ?? []}
                  lens={lens}
                  selectedHour={selectedHour}
                  focusedSegmentId={focusedSegmentId}
                  onSelectHour={setSelectedHour}
                  onSelectSegment={setFocusedSegmentId}
                />
              </div>
            }
            list={
              <div className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {corridors.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCorridorId(c.id)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                          c.id === activeCorridor.id
                            ? 'border-accent-9 bg-accent-3 text-accent-11'
                            : 'border-border bg-surface text-muted hover:text-fg'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs text-muted">
                    Model advice:{' '}
                    <Badge tone={activeEval.rec.modelKind === 'normal' ? 'ok' : 'warn'}>
                      {activeEval.rec.modelKind}
                    </Badge>
                  </div>
                </div>
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Segment</Th>
                        <Th>Hour</Th>
                        <Th>Condition</Th>
                        <Th numeric>T_s (°C)</Th>
                        <Th numeric>Hazard</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {activeEval.dayHours
                        .filter((h) => h.hourOfDay >= 4 && h.hourOfDay <= 11)
                        .flatMap((h) =>
                          h.segments.map((s) => (
                            <Tr key={`${s.segmentId}-${h.hourOfDay}`}>
                              <Td className="font-medium text-fg">{s.segmentName}</Td>
                              <Td numeric>{`${String(h.hourOfDay).padStart(2, '0')}:00`}</Td>
                              <Td>
                                <Badge
                                  tone={
                                    s.condition === 'ice'
                                      ? 'bad'
                                      : s.condition === 'frost' || s.condition === 'snow-covered'
                                        ? 'warn'
                                        : 'ok'
                                  }
                                >
                                  {s.condition}
                                  {s.liftedByObservation ? ' (field)' : ''}
                                </Badge>
                              </Td>
                              <Td numeric>{s.surfaceTempC.toFixed(1)}</Td>
                              <Td numeric>{`${Math.round(s.hazard * 100)}%`}</Td>
                            </Tr>
                          )),
                        )}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            }
          />
        ) : null
      }
    </DataState>
  );
}
